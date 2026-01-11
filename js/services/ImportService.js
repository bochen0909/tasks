/**
 * Import Service - Handles data import functionality
 * Reads files, validates data, and restores application state
 */
class ImportService {
    constructor(storageService, dataValidationService) {
        this.storageService = storageService;
        this.dataValidationService = dataValidationService;
    }

    /**
     * Import data from a file
     * @param {File} file - File object to import
     * @param {string} strategy - Import strategy ('replace' or 'merge')
     * @returns {Promise<Object>} Import result
     */
    async importData(file, strategy = 'replace') {
        try {
            // Read and parse file
            const fileContent = await this.readFile(file);
            const importData = this.parseJSON(fileContent);

            // Validate import data
            const validation = this.dataValidationService.validateImportFile(importData);
            if (!validation.success) {
                return {
                    success: false,
                    errors: validation.errors,
                    message: 'Import validation failed'
                };
            }

            // Perform import based on strategy
            let result;
            if (strategy === 'replace') {
                result = await this.replaceData(importData.data);
            } else if (strategy === 'merge') {
                result = await this.mergeData(importData.data);
            } else {
                return {
                    success: false,
                    errors: [`Invalid import strategy: ${strategy}`],
                    message: 'Invalid import strategy'
                };
            }

            return {
                success: true,
                errors: [],
                message: `Data ${strategy}d successfully`,
                stats: {
                    categoriesImported: importData.data.categories?.length || 0,
                    tasksImported: importData.data.tasks?.length || 0,
                    historyEntriesImported: importData.data.taskHistory?.length || 0
                }
            };

        } catch (error) {
            console.error('Import failed:', error);
            return {
                success: false,
                errors: [error.message],
                message: 'Import operation failed'
            };
        }
    }

    /**
     * Read file content as text
     * @param {File} file - File to read
     * @returns {Promise<string>} File content
     */
    readFile(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                reject(new Error('No file provided'));
                return;
            }

            // Validate file type more thoroughly
            const validTypes = ['application/json', 'text/json', 'text/plain'];
            const validExtensions = ['.json'];
            
            const hasValidType = validTypes.includes(file.type);
            const hasValidExtension = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
            
            if (!hasValidType && !hasValidExtension) {
                reject(new Error('Invalid file type. Please select a JSON file (.json extension required).'));
                return;
            }

            // Check file size (50MB limit)
            const maxSize = 50 * 1024 * 1024; // 50MB
            if (file.size > maxSize) {
                reject(new Error(`File too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Maximum size is ${maxSize / (1024 * 1024)}MB.`));
                return;
            }

            // Check for empty file
            if (file.size === 0) {
                reject(new Error('File is empty. Please select a valid backup file.'));
                return;
            }

            const reader = new FileReader();
            
            // Set up timeout for large files
            const timeout = setTimeout(() => {
                reader.abort();
                reject(new Error('File reading timed out. The file may be too large or corrupted.'));
            }, 30000); // 30 second timeout
            
            reader.onload = (event) => {
                clearTimeout(timeout);
                
                if (!event.target || !event.target.result) {
                    reject(new Error('Failed to read file content'));
                    return;
                }
                
                const content = event.target.result;
                
                // Basic content validation
                if (typeof content !== 'string' || content.trim().length === 0) {
                    reject(new Error('File content is empty or invalid'));
                    return;
                }
                
                // Check if content looks like JSON
                const trimmedContent = content.trim();
                if (!trimmedContent.startsWith('{') && !trimmedContent.startsWith('[')) {
                    reject(new Error('File does not appear to contain valid JSON data'));
                    return;
                }
                
                resolve(content);
            };
            
            reader.onerror = () => {
                clearTimeout(timeout);
                const error = reader.error;
                if (error) {
                    if (error.name === 'NotReadableError') {
                        reject(new Error('File is not readable. It may be corrupted or in use by another application.'));
                    } else if (error.name === 'SecurityError') {
                        reject(new Error('Security error reading file. Please check file permissions.'));
                    } else {
                        reject(new Error(`Failed to read file: ${error.message || error.name}`));
                    }
                } else {
                    reject(new Error('Unknown error occurred while reading file'));
                }
            };
            
            reader.onabort = () => {
                clearTimeout(timeout);
                reject(new Error('File reading was aborted'));
            };
            
            try {
                reader.readAsText(file);
            } catch (error) {
                clearTimeout(timeout);
                reject(new Error(`Failed to start file reading: ${error.message}`));
            }
        });
    }

    /**
     * Parse JSON content with error handling
     * @param {string} content - JSON string content
     * @returns {Object} Parsed JSON object
     */
    parseJSON(content) {
        try {
            if (!content || typeof content !== 'string') {
                throw new Error('No content provided for parsing');
            }

            const trimmedContent = content.trim();
            if (trimmedContent.length === 0) {
                throw new Error('Content is empty');
            }

            // Check for common JSON issues
            if (!trimmedContent.startsWith('{') && !trimmedContent.startsWith('[')) {
                throw new Error('Content does not appear to be valid JSON (must start with { or [)');
            }

            if (!trimmedContent.endsWith('}') && !trimmedContent.endsWith(']')) {
                throw new Error('Content appears to be truncated (does not end with } or ])');
            }

            const parsed = JSON.parse(trimmedContent);
            
            // Validate that we got an object
            if (!parsed || typeof parsed !== 'object') {
                throw new Error('Parsed content is not a valid object');
            }

            return parsed;
        } catch (error) {
            if (error instanceof SyntaxError) {
                // Provide more helpful JSON syntax error messages
                let message = 'Invalid JSON format';
                if (error.message.includes('position')) {
                    const match = error.message.match(/position (\d+)/);
                    if (match) {
                        const position = parseInt(match[1]);
                        const lines = content.substring(0, position).split('\n');
                        message += ` at line ${lines.length}, column ${lines[lines.length - 1].length + 1}`;
                    }
                }
                message += '. Please check the file format and try again.';
                throw new Error(message);
            } else {
                throw new Error(`JSON parsing failed: ${error.message}`);
            }
        }
    }

    /**
     * Replace all existing data with imported data
     * @param {Object} importData - Validated import data
     * @returns {Promise<Object>} Operation result
     */
    async replaceData(importData) {
        try {
            // Backup current password hash and authentication state before replacement
            const currentAppState = this.storageService.getAppState();
            const passwordHash = currentAppState.passwordHash;
            const isAuthenticated = currentAppState.isAuthenticated;

            // Create complete backup of current data for rollback capability
            const backup = this.createDataBackup();

            try {
                // Replace all data sections atomically
                this.storageService.saveCategories(importData.categories || []);
                this.storageService.saveTasks(importData.tasks || []);
                this.storageService.saveTaskHistory(importData.taskHistory || []);
                this.storageService.saveCompletionHistory(importData.completionHistory || {});

                // Update app state while preserving critical authentication data
                const newAppState = {
                    lastResetDate: importData.settings?.lastResetDate || new Date().toISOString().split('T')[0],
                    isAuthenticated: isAuthenticated, // Preserve authentication state
                    passwordHash: passwordHash, // Preserve current password hash (Requirement 4.6)
                    settings: {
                        theme: importData.settings?.theme || 'light',
                        ...currentAppState.settings // Preserve other existing settings
                    }
                };
                this.storageService.saveAppState(newAppState);

                return {
                    success: true,
                    message: 'Data replaced successfully',
                    backup: backup,
                    stats: {
                        categoriesReplaced: importData.categories?.length || 0,
                        tasksReplaced: importData.tasks?.length || 0,
                        historyEntriesReplaced: importData.taskHistory?.length || 0
                    }
                };

            } catch (error) {
                // Transaction-like rollback on any failure (Requirement 3.6)
                console.warn('Replace operation failed, rolling back to previous state');
                this.restoreDataBackup(backup);
                throw new Error(`Replace operation failed and was rolled back: ${error.message}`);
            }

        } catch (error) {
            console.error('Replace data failed:', error);
            throw error;
        }
    }

    /**
     * Merge imported data with existing data
     * @param {Object} importData - Validated import data
     * @returns {Promise<Object>} Operation result
     */
    async mergeData(importData) {
        try {
            // Load existing data
            const existingCategories = this.storageService.loadCategories();
            const existingTasks = this.storageService.loadTasks();
            const existingTaskHistory = this.storageService.loadTaskHistory();
            const existingCompletionHistory = this.storageService.getCompletionHistory();

            // Create backup for rollback capability
            const backup = this.createDataBackup();

            try {
                // Merge categories (preserve existing, add new) - Requirement 4.3
                const mergedCategories = this.mergeCategories(existingCategories, importData.categories || []);

                // Merge tasks (add new, avoid duplicates) - Requirement 4.4
                const mergedTasks = this.mergeTasks(existingTasks, importData.tasks || []);

                // Merge task history (chronological merge)
                const mergedTaskHistory = this.mergeTaskHistory(existingTaskHistory, importData.taskHistory || []);

                // Merge completion history
                const mergedCompletionHistory = this.mergeCompletionHistory(existingCompletionHistory, importData.completionHistory || {});

                // Save merged data atomically
                this.storageService.saveCategories(mergedCategories);
                this.storageService.saveTasks(mergedTasks);
                this.storageService.saveTaskHistory(mergedTaskHistory);
                this.storageService.saveCompletionHistory(mergedCompletionHistory);

                // Update settings (preserve existing, merge new)
                const currentAppState = this.storageService.getAppState();
                const mergedAppState = {
                    ...currentAppState,
                    settings: {
                        ...currentAppState.settings,
                        theme: importData.settings?.theme || currentAppState.settings?.theme || 'light'
                    }
                };
                this.storageService.saveAppState(mergedAppState);

                return {
                    success: true,
                    message: 'Data merged successfully',
                    backup: backup,
                    stats: {
                        categoriesAdded: mergedCategories.length - existingCategories.length,
                        tasksAdded: mergedTasks.length - existingTasks.length,
                        historyEntriesAdded: mergedTaskHistory.length - existingTaskHistory.length,
                        totalCategories: mergedCategories.length,
                        totalTasks: mergedTasks.length,
                        totalHistoryEntries: mergedTaskHistory.length
                    }
                };

            } catch (error) {
                // Rollback on any failure
                console.warn('Merge operation failed, rolling back to previous state');
                this.restoreDataBackup(backup);
                throw new Error(`Merge operation failed and was rolled back: ${error.message}`);
            }

        } catch (error) {
            console.error('Merge data failed:', error);
            throw error;
        }
    }

    /**
     * Merge categories, preserving existing ones (Requirement 4.3)
     * @param {Array} existing - Existing categories
     * @param {Array} imported - Imported categories
     * @returns {Array} Merged categories
     */
    mergeCategories(existing, imported) {
        const existingNames = new Set(existing.map(cat => cat.name.toLowerCase()));
        const merged = [...existing]; // Preserve all existing categories

        for (const importedCategory of imported) {
            // Only add if category name doesn't already exist (case-insensitive)
            if (!existingNames.has(importedCategory.name.toLowerCase())) {
                merged.push(importedCategory);
                existingNames.add(importedCategory.name.toLowerCase());
            }
            // If duplicate exists, preserve existing category (no conflict resolution needed)
        }

        return merged;
    }

    /**
     * Merge tasks, avoiding duplicates (Requirement 4.4)
     * @param {Array} existing - Existing tasks
     * @param {Array} imported - Imported tasks
     * @returns {Array} Merged tasks
     */
    mergeTasks(existing, imported) {
        const existingTaskKeys = new Set();
        existing.forEach(task => {
            // Create unique key based on description and category (case-insensitive)
            const key = `${task.description.toLowerCase().trim()}-${task.categoryId}`;
            existingTaskKeys.add(key);
        });

        const merged = [...existing]; // Preserve all existing tasks

        for (const importedTask of imported) {
            // Create same unique key for imported task
            const key = `${importedTask.description.toLowerCase().trim()}-${importedTask.categoryId}`;
            
            // Only add if this exact task doesn't already exist
            if (!existingTaskKeys.has(key)) {
                merged.push(importedTask);
                existingTaskKeys.add(key);
            }
            // If duplicate exists, preserve existing task (deduplication)
        }

        return merged;
    }

    /**
     * Merge task history chronologically
     * @param {Array} existing - Existing task history
     * @param {Array} imported - Imported task history
     * @returns {Array} Merged task history
     */
    mergeTaskHistory(existing, imported) {
        const existingIds = new Set(existing.map(item => item.id));
        const merged = [...existing];

        // Add new history items
        for (const importedItem of imported) {
            if (!existingIds.has(importedItem.id)) {
                merged.push(importedItem);
            }
        }

        // Sort chronologically by timestamp
        merged.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        return merged;
    }

    /**
     * Merge completion history
     * @param {Object} existing - Existing completion history
     * @param {Object} imported - Imported completion history
     * @returns {Object} Merged completion history
     */
    mergeCompletionHistory(existing, imported) {
        return {
            ...existing,
            ...imported
        };
    }

    /**
     * Create backup of current data for rollback
     * @returns {Object} Data backup
     */
    createDataBackup() {
        return {
            categories: this.storageService.loadCategories(),
            tasks: this.storageService.loadTasks(),
            taskHistory: this.storageService.loadTaskHistory(),
            completionHistory: this.storageService.getCompletionHistory(),
            appState: this.storageService.getAppState()
        };
    }

    /**
     * Restore data from backup
     * @param {Object} backup - Data backup to restore
     */
    restoreDataBackup(backup) {
        try {
            this.storageService.saveCategories(backup.categories);
            this.storageService.saveTasks(backup.tasks);
            this.storageService.saveTaskHistory(backup.taskHistory);
            this.storageService.saveCompletionHistory(backup.completionHistory);
            this.storageService.saveAppState(backup.appState);
        } catch (error) {
            console.error('Failed to restore backup:', error);
            throw new Error(`Backup restoration failed: ${error.message}`);
        }
    }

    /**
     * Validate import file without importing
     * @param {File} file - File to validate
     * @returns {Promise<Object>} Validation result
     */
    async validateImportFile(file) {
        try {
            const fileContent = await this.readFile(file);
            const importData = this.parseJSON(fileContent);
            
            return this.dataValidationService.getValidationSummary(importData);
        } catch (error) {
            return {
                isValid: false,
                errorCount: 1,
                errors: [error.message],
                dataStats: null
            };
        }
    }

    /**
     * Get import preview without actually importing
     * @param {File} file - File to preview
     * @returns {Promise<Object>} Import preview
     */
    async getImportPreview(file) {
        try {
            const validation = await this.validateImportFile(file);
            
            if (!validation.isValid) {
                return {
                    success: false,
                    errors: validation.errors,
                    preview: null
                };
            }

            const fileContent = await this.readFile(file);
            const importData = this.parseJSON(fileContent);

            return {
                success: true,
                errors: [],
                preview: {
                    metadata: importData.metadata,
                    stats: validation.dataStats,
                    categories: importData.data.categories?.map(cat => ({ id: cat.id, name: cat.name })) || [],
                    taskCount: importData.data.tasks?.length || 0,
                    historyCount: importData.data.taskHistory?.length || 0
                }
            };

        } catch (error) {
            return {
                success: false,
                errors: [error.message],
                preview: null
            };
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ImportService;
}