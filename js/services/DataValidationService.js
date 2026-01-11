/**
 * Data Validation Service - Handles import file validation
 * Validates JSON structure, data types, and referential integrity
 */
class DataValidationService {
    constructor() {
        this.SUPPORTED_VERSIONS = ['1.0'];
        this.REQUIRED_FIELDS = {
            metadata: ['version', 'exportDate', 'applicationVersion', 'counts', 'dataIntegrityHash'],
            data: ['categories', 'tasks', 'taskHistory', 'settings'],
            category: ['id', 'name', 'createdAt'],
            task: ['id', 'categoryId', 'description', 'type', 'completed', 'createdAt'],
            taskHistory: ['id', 'taskId', 'categoryId', 'taskDescription', 'categoryName', 'action', 'timestamp'],
            settings: ['lastResetDate']
        };
    }

    /**
     * Validate import file structure and content
     * @param {Object} importData - Parsed import data
     * @returns {Object} Validation result with success flag and errors
     */
    validateImportFile(importData) {
        const errors = [];

        try {
            // Validate basic structure
            if (!this.validateBasicStructure(importData, errors)) {
                return { success: false, errors };
            }

            // Validate metadata
            if (!this.validateMetadata(importData.metadata, errors)) {
                return { success: false, errors };
            }

            // Validate data section
            if (!this.validateDataSection(importData.data, errors)) {
                return { success: false, errors };
            }

            // Validate data types
            if (!this.validateDataTypes(importData.data, errors)) {
                return { success: false, errors };
            }

            // Validate referential integrity
            if (!this.validateReferentialIntegrity(importData.data, errors)) {
                return { success: false, errors };
            }

            // Validate duplicate IDs
            if (!this.validateUniqueIds(importData.data, errors)) {
                return { success: false, errors };
            }

            // Validate data integrity hash
            if (!this.validateDataIntegrity(importData, errors)) {
                return { success: false, errors };
            }

            return { success: true, errors: [] };

        } catch (error) {
            errors.push(`Validation error: ${error.message}`);
            return { success: false, errors };
        }
    }

    /**
     * Validate basic file structure
     * @param {Object} importData - Import data
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateBasicStructure(importData, errors) {
        if (!importData || typeof importData !== 'object') {
            errors.push('Import file must contain a valid JSON object');
            return false;
        }

        if (!importData.metadata) {
            errors.push('Import file missing required "metadata" section');
            return false;
        }

        if (!importData.data) {
            errors.push('Import file missing required "data" section');
            return false;
        }

        return true;
    }

    /**
     * Validate metadata section
     * @param {Object} metadata - Metadata object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateMetadata(metadata, errors) {
        let isValid = true;

        // Check required fields
        for (const field of this.REQUIRED_FIELDS.metadata) {
            if (!(field in metadata)) {
                errors.push(`Metadata missing required field: ${field}`);
                isValid = false;
            }
        }

        // Validate version compatibility
        if (metadata.version && !this.SUPPORTED_VERSIONS.includes(metadata.version)) {
            errors.push(`Unsupported export format version: ${metadata.version}. Supported versions: ${this.SUPPORTED_VERSIONS.join(', ')}`);
            isValid = false;
        }

        // Validate export date format
        if (metadata.exportDate && !this.isValidISODate(metadata.exportDate)) {
            errors.push('Invalid export date format. Expected ISO 8601 format.');
            isValid = false;
        }

        // Validate counts object
        if (metadata.counts) {
            if (typeof metadata.counts !== 'object') {
                errors.push('Metadata counts must be an object');
                isValid = false;
            } else {
                const requiredCounts = ['categories', 'tasks', 'historyEntries'];
                for (const count of requiredCounts) {
                    if (typeof metadata.counts[count] !== 'number' || metadata.counts[count] < 0) {
                        errors.push(`Invalid count for ${count}: must be a non-negative number`);
                        isValid = false;
                    }
                }
            }
        }

        return isValid;
    }

    /**
     * Validate data section structure
     * @param {Object} data - Data object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateDataSection(data, errors) {
        let isValid = true;

        // Check required data sections
        for (const section of this.REQUIRED_FIELDS.data) {
            if (!(section in data)) {
                errors.push(`Data section missing required field: ${section}`);
                isValid = false;
            }
        }

        // Validate arrays
        const arraySections = ['categories', 'tasks', 'taskHistory'];
        for (const section of arraySections) {
            if (data[section] && !Array.isArray(data[section])) {
                errors.push(`Data section "${section}" must be an array`);
                isValid = false;
            }
        }

        // Validate settings object
        if (data.settings && typeof data.settings !== 'object') {
            errors.push('Data section "settings" must be an object');
            isValid = false;
        }

        return isValid;
    }

    /**
     * Validate data types for all data items
     * @param {Object} data - Data object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateDataTypes(data, errors) {
        let isValid = true;

        // Validate categories
        if (data.categories) {
            for (let i = 0; i < data.categories.length; i++) {
                if (!this.validateCategoryDataTypes(data.categories[i], i, errors)) {
                    isValid = false;
                }
            }
        }

        // Validate tasks
        if (data.tasks) {
            for (let i = 0; i < data.tasks.length; i++) {
                if (!this.validateTaskDataTypes(data.tasks[i], i, errors)) {
                    isValid = false;
                }
            }
        }

        // Validate task history
        if (data.taskHistory) {
            for (let i = 0; i < data.taskHistory.length; i++) {
                if (!this.validateTaskHistoryDataTypes(data.taskHistory[i], i, errors)) {
                    isValid = false;
                }
            }
        }

        // Validate settings
        if (data.settings) {
            if (!this.validateSettingsDataTypes(data.settings, errors)) {
                isValid = false;
            }
        }

        return isValid;
    }

    /**
     * Validate category data types
     * @param {Object} category - Category object
     * @param {number} index - Array index
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateCategoryDataTypes(category, index, errors) {
        let isValid = true;

        // Check required fields
        for (const field of this.REQUIRED_FIELDS.category) {
            if (!(field in category)) {
                errors.push(`Category ${index} missing required field: ${field}`);
                isValid = false;
            }
        }

        // Validate field types
        if (category.id && typeof category.id !== 'string') {
            errors.push(`Category ${index} id must be a string`);
            isValid = false;
        }

        if (category.name && typeof category.name !== 'string') {
            errors.push(`Category ${index} name must be a string`);
            isValid = false;
        }

        if (category.createdAt && !this.isValidISODate(category.createdAt)) {
            errors.push(`Category ${index} createdAt must be a valid ISO date`);
            isValid = false;
        }

        return isValid;
    }

    /**
     * Validate task data types
     * @param {Object} task - Task object
     * @param {number} index - Array index
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateTaskDataTypes(task, index, errors) {
        let isValid = true;

        // Check required fields
        for (const field of this.REQUIRED_FIELDS.task) {
            if (!(field in task)) {
                errors.push(`Task ${index} missing required field: ${field}`);
                isValid = false;
            }
        }

        // Validate field types
        if (task.id && typeof task.id !== 'string') {
            errors.push(`Task ${index} id must be a string`);
            isValid = false;
        }

        if (task.categoryId && typeof task.categoryId !== 'string') {
            errors.push(`Task ${index} categoryId must be a string`);
            isValid = false;
        }

        if (task.description && typeof task.description !== 'string') {
            errors.push(`Task ${index} description must be a string`);
            isValid = false;
        }

        if (task.type && !['daily', 'temporary'].includes(task.type)) {
            errors.push(`Task ${index} type must be 'daily' or 'temporary'`);
            isValid = false;
        }

        if (task.completed !== undefined && typeof task.completed !== 'boolean') {
            errors.push(`Task ${index} completed must be a boolean`);
            isValid = false;
        }

        if (task.createdAt && !this.isValidISODate(task.createdAt)) {
            errors.push(`Task ${index} createdAt must be a valid ISO date`);
            isValid = false;
        }

        if (task.completedAt && task.completedAt !== null && !this.isValidISODate(task.completedAt)) {
            errors.push(`Task ${index} completedAt must be a valid ISO date or null`);
            isValid = false;
        }

        return isValid;
    }

    /**
     * Validate task history data types
     * @param {Object} historyItem - Task history item
     * @param {number} index - Array index
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateTaskHistoryDataTypes(historyItem, index, errors) {
        let isValid = true;

        // Check required fields
        for (const field of this.REQUIRED_FIELDS.taskHistory) {
            if (!(field in historyItem)) {
                errors.push(`Task history ${index} missing required field: ${field}`);
                isValid = false;
            }
        }

        // Validate field types
        if (historyItem.id && typeof historyItem.id !== 'string') {
            errors.push(`Task history ${index} id must be a string`);
            isValid = false;
        }

        if (historyItem.taskId && typeof historyItem.taskId !== 'string') {
            errors.push(`Task history ${index} taskId must be a string`);
            isValid = false;
        }

        if (historyItem.categoryId && typeof historyItem.categoryId !== 'string') {
            errors.push(`Task history ${index} categoryId must be a string`);
            isValid = false;
        }

        if (historyItem.action && !['completed', 'uncompleted'].includes(historyItem.action)) {
            errors.push(`Task history ${index} action must be 'completed' or 'uncompleted'`);
            isValid = false;
        }

        if (historyItem.timestamp && !this.isValidISODate(historyItem.timestamp)) {
            errors.push(`Task history ${index} timestamp must be a valid ISO date`);
            isValid = false;
        }

        return isValid;
    }

    /**
     * Validate settings data types
     * @param {Object} settings - Settings object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateSettingsDataTypes(settings, errors) {
        let isValid = true;

        // Check required fields
        for (const field of this.REQUIRED_FIELDS.settings) {
            if (!(field in settings)) {
                errors.push(`Settings missing required field: ${field}`);
                isValid = false;
            }
        }

        // Validate field types
        if (settings.lastResetDate && typeof settings.lastResetDate !== 'string') {
            errors.push('Settings lastResetDate must be a string');
            isValid = false;
        }

        if (settings.theme && !['light', 'dark'].includes(settings.theme)) {
            errors.push('Settings theme must be "light" or "dark"');
            isValid = false;
        }

        return isValid;
    }

    /**
     * Validate referential integrity between data items
     * @param {Object} data - Data object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateReferentialIntegrity(data, errors) {
        let isValid = true;

        // Create category ID set for reference checking
        const categoryIds = new Set();
        if (data.categories) {
            data.categories.forEach(category => {
                if (category.id) {
                    categoryIds.add(category.id);
                }
            });
        }

        // Create task ID set for reference checking
        const taskIds = new Set();
        if (data.tasks) {
            data.tasks.forEach(task => {
                if (task.id) {
                    taskIds.add(task.id);
                }
            });
        }

        // Validate task-to-category references
        if (data.tasks) {
            data.tasks.forEach((task, index) => {
                if (task.categoryId && !categoryIds.has(task.categoryId)) {
                    errors.push(`Task ${index} references non-existent category: ${task.categoryId}`);
                    isValid = false;
                }
            });
        }

        // Validate task history references
        if (data.taskHistory) {
            data.taskHistory.forEach((historyItem, index) => {
                if (historyItem.categoryId && !categoryIds.has(historyItem.categoryId)) {
                    errors.push(`Task history ${index} references non-existent category: ${historyItem.categoryId}`);
                    isValid = false;
                }
                // Note: taskId in history might reference deleted tasks, so we don't validate it strictly
            });
        }

        return isValid;
    }

    /**
     * Validate that all IDs within the import file are unique
     * @param {Object} data - Data object
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateUniqueIds(data, errors) {
        let isValid = true;

        // Check for duplicate category IDs
        if (data.categories) {
            const categoryIds = new Set();
            const duplicateCategoryIds = new Set();
            
            data.categories.forEach((category, index) => {
                if (category.id) {
                    if (categoryIds.has(category.id)) {
                        duplicateCategoryIds.add(category.id);
                        errors.push(`Duplicate category ID found: ${category.id} (at index ${index})`);
                        isValid = false;
                    } else {
                        categoryIds.add(category.id);
                    }
                }
            });
        }

        // Check for duplicate task IDs
        if (data.tasks) {
            const taskIds = new Set();
            const duplicateTaskIds = new Set();
            
            data.tasks.forEach((task, index) => {
                if (task.id) {
                    if (taskIds.has(task.id)) {
                        duplicateTaskIds.add(task.id);
                        errors.push(`Duplicate task ID found: ${task.id} (at index ${index})`);
                        isValid = false;
                    } else {
                        taskIds.add(task.id);
                    }
                }
            });
        }

        // Check for duplicate task history IDs
        if (data.taskHistory) {
            const historyIds = new Set();
            const duplicateHistoryIds = new Set();
            
            data.taskHistory.forEach((historyItem, index) => {
                if (historyItem.id) {
                    if (historyIds.has(historyItem.id)) {
                        duplicateHistoryIds.add(historyItem.id);
                        errors.push(`Duplicate task history ID found: ${historyItem.id} (at index ${index})`);
                        isValid = false;
                    } else {
                        historyIds.add(historyItem.id);
                    }
                }
            });
        }

        return isValid;
    }

    /**
     * Validate data integrity hash
     * @param {Object} importData - Complete import data
     * @param {Array} errors - Errors array
     * @returns {boolean} Validation success
     */
    validateDataIntegrity(importData, errors) {
        try {
            const expectedHash = this.generateIntegrityHash(importData.data);
            const actualHash = importData.metadata.dataIntegrityHash;

            if (expectedHash !== actualHash) {
                errors.push('Data integrity check failed. File may be corrupted or modified.');
                return false;
            }

            return true;
        } catch (error) {
            errors.push(`Data integrity validation error: ${error.message}`);
            return false;
        }
    }

    /**
     * Generate data integrity hash (same algorithm as ExportService)
     * @param {Object} data - Data object to hash
     * @returns {string} Integrity hash
     */
    generateIntegrityHash(data) {
        const dataString = JSON.stringify(data);
        let hash = 0;
        for (let i = 0; i < dataString.length; i++) {
            const char = dataString.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return hash.toString(16);
    }

    /**
     * Check if a string is a valid ISO 8601 date
     * @param {string} dateString - Date string to validate
     * @returns {boolean} True if valid ISO date
     */
    isValidISODate(dateString) {
        if (typeof dateString !== 'string') {
            return false;
        }

        const date = new Date(dateString);
        return date instanceof Date && !isNaN(date.getTime()) && date.toISOString() === dateString;
    }

    /**
     * Get validation summary for import data
     * @param {Object} importData - Import data to analyze
     * @returns {Object} Validation summary
     */
    getValidationSummary(importData) {
        try {
            const validation = this.validateImportFile(importData);
            
            return {
                isValid: validation.success,
                errorCount: validation.errors.length,
                errors: validation.errors,
                dataStats: {
                    categoriesCount: importData.data?.categories?.length || 0,
                    tasksCount: importData.data?.tasks?.length || 0,
                    historyEntriesCount: importData.data?.taskHistory?.length || 0,
                    exportDate: importData.metadata?.exportDate || 'Unknown',
                    version: importData.metadata?.version || 'Unknown'
                }
            };
        } catch (error) {
            return {
                isValid: false,
                errorCount: 1,
                errors: [`Validation summary error: ${error.message}`],
                dataStats: null
            };
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataValidationService;
}