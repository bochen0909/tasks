/**
 * Export/Import Controller - Coordinates export/import operations
 * Handles user interactions, service coordination, and error management
 */
class ExportImportController {
    constructor(storageService) {
        this.storageService = storageService;
        
        // Initialize services
        this.exportService = new ExportService(storageService);
        this.dataValidationService = new DataValidationService();
        this.importService = new ImportService(storageService, this.dataValidationService);
        
        // Initialize view
        this.view = new ExportImportView();
        
        // Current import file and preview data
        this.currentImportFile = null;
        this.currentImportPreview = null;
        
        // Bind view event handlers
        this.bindViewEvents();
    }

    /**
     * Bind view event handlers to controller methods
     */
    bindViewEvents() {
        // Set up view callbacks
        this.view.onExportData = () => this.handleExportData();
        this.view.onFileSelected = (file) => this.handleFileSelected(file);
        this.view.onImportConfirmed = (strategy) => this.handleImportConfirmed(strategy);
        this.view.onImportCancelled = () => this.handleImportCancelled();
    }

    /**
     * Handle export data request
     */
    async handleExportData() {
        try {
            // Check authentication
            if (!this.isUserAuthenticated()) {
                this.handleError(new Error('Authentication required'), 'export');
                return;
            }

            // Check storage availability
            if (!this.checkStorageAvailability()) {
                this.handleError(new Error('Storage not available'), 'export');
                return;
            }

            // Show progress
            this.view.showProgress('Collecting data...', 10);
            this.view.disableControls();

            // Get export statistics first with error handling
            let stats;
            try {
                stats = this.exportService.getExportStats();
                if (!stats || stats.categoriesCount < 0) {
                    throw new Error('Invalid export statistics');
                }
            } catch (error) {
                this.handleError(new Error('Failed to calculate export statistics: ' + error.message), 'export');
                return;
            }
            
            // Update progress
            this.view.showProgress('Generating export file...', 50);

            // Export all data with comprehensive error handling
            let exportData;
            try {
                exportData = this.exportService.exportAllData();
                if (!exportData || !exportData.metadata || !exportData.data) {
                    throw new Error('Export data is incomplete or corrupted');
                }
            } catch (error) {
                this.handleError(new Error('Failed to collect export data: ' + error.message), 'export');
                return;
            }
            
            // Update progress
            this.view.showProgress('Preparing download...', 80);

            // Generate and download file with file handling error recovery
            let filename;
            try {
                filename = this.exportService.generateExportFile(exportData);
                if (!filename) {
                    throw new Error('Failed to generate export filename');
                }
            } catch (error) {
                // Handle specific file generation errors
                if (error.message.includes('quota') || error.message.includes('storage')) {
                    this.handleStorageQuotaError('export');
                    return;
                } else if (error.message.includes('permission') || error.message.includes('access')) {
                    this.handleError(new Error('File access denied. Please check browser permissions.'), 'export');
                    return;
                } else {
                    this.handleError(new Error('Failed to generate export file: ' + error.message), 'export');
                    return;
                }
            }
            
            // Complete progress
            this.view.showProgress('Export complete!', 100);
            
            // Hide progress after short delay and show success
            setTimeout(() => {
                this.view.hideProgress();
                this.view.showExportSuccess(filename, stats);
                this.view.enableControls();
            }, 1000);

        } catch (error) {
            console.error('Export failed:', error);
            this.handleError(error, 'export');
        }
    }

    /**
     * Handle file selection for import
     * @param {File} file - Selected file
     */
    async handleFileSelected(file) {
        try {
            // Check authentication
            if (!this.isUserAuthenticated()) {
                this.handleError(new Error('Authentication required'), 'import');
                this.view.clearFileInput();
                return;
            }

            // Check storage availability
            if (!this.checkStorageAvailability()) {
                this.handleError(new Error('Storage not available'), 'import');
                this.view.clearFileInput();
                return;
            }

            // Validate file object
            if (!file) {
                this.handleError(new Error('No file selected'), 'import');
                this.view.clearFileInput();
                return;
            }

            // Check file size limits
            const maxFileSize = 50 * 1024 * 1024; // 50MB limit
            if (file.size > maxFileSize) {
                this.handleError(new Error('File too large. Maximum size is 50MB.'), 'import');
                this.view.clearFileInput();
                return;
            }

            // Show progress
            this.view.showProgress('Validating file...', 20);
            this.view.disableControls();

            // Store current file
            this.currentImportFile = file;

            // Get import preview with comprehensive error handling
            let preview;
            try {
                this.view.showProgress('Analyzing import data...', 50);
                preview = await this.importService.getImportPreview(file);
            } catch (error) {
                // Handle specific file reading errors
                if (error.message.includes('quota') || error.message.includes('storage')) {
                    this.handleStorageQuotaError('import');
                    return;
                } else if (error.message.includes('permission') || error.message.includes('access')) {
                    this.handleError(new Error('File access denied. Please check file permissions.'), 'import');
                    return;
                } else if (error.message.includes('network') || error.message.includes('timeout')) {
                    this.handleError(new Error('Network error while reading file. Please try again.'), 'import');
                    return;
                } else {
                    this.handleError(new Error('Failed to read import file: ' + error.message), 'import');
                    return;
                }
            }

            this.view.hideProgress();
            this.view.enableControls();

            if (!preview || !preview.success) {
                // Show validation errors with detailed information
                const errors = preview?.errors || ['Unknown validation error'];
                this.view.showError('Import file validation failed', errors);
                this.currentImportFile = null;
                this.view.clearFileInput();
                return;
            }

            // Store preview data
            this.currentImportPreview = preview;

            // Show confirmation dialog with preview
            this.view.showImportConfirmation(preview);

        } catch (error) {
            console.error('File validation failed:', error);
            this.handleError(error, 'file validation');
            this.currentImportFile = null;
            this.view.clearFileInput();
        }
    }

    /**
     * Handle import confirmation
     * @param {string} strategy - Import strategy ('replace' or 'merge')
     */
    async handleImportConfirmed(strategy) {
        if (!this.currentImportFile) {
            this.handleError(new Error('No file selected for import'), 'import');
            return;
        }

        try {
            // Check authentication again
            if (!this.isUserAuthenticated()) {
                this.handleError(new Error('Authentication required'), 'import');
                this.handleImportCancelled();
                return;
            }

            // Check storage availability
            if (!this.checkStorageAvailability()) {
                this.handleError(new Error('Storage not available'), 'import');
                this.handleImportCancelled();
                return;
            }

            // Validate strategy
            if (!['replace', 'merge'].includes(strategy)) {
                this.handleError(new Error('Invalid import strategy: ' + strategy), 'import');
                this.handleImportCancelled();
                return;
            }

            // Show progress
            this.view.showProgress('Importing data...', 10);
            this.view.disableControls();

            // Additional confirmation for replace strategy
            if (strategy === 'replace') {
                const confirmed = await this.confirmDestructiveOperation();
                if (!confirmed) {
                    this.view.hideProgress();
                    this.view.enableControls();
                    this.handleImportCancelled();
                    return;
                }
            }

            // Update progress
            this.view.showProgress('Processing import...', 30);

            // Perform import with comprehensive error handling
            let result;
            try {
                result = await this.importService.importData(this.currentImportFile, strategy);
            } catch (error) {
                // Handle specific import errors
                if (error.message.includes('quota') || error.message.includes('storage')) {
                    this.handleStorageQuotaError('import');
                    return;
                } else if (error.message.includes('permission') || error.message.includes('access')) {
                    this.handleError(new Error('Storage access denied. Please check browser permissions.'), 'import');
                    return;
                } else if (error.message.includes('validation')) {
                    this.handleError(new Error('Import data validation failed: ' + error.message), 'import');
                    return;
                } else if (error.message.includes('rollback')) {
                    this.handleError(new Error('Import failed and was safely rolled back: ' + error.message), 'import');
                    return;
                } else {
                    this.handleError(new Error('Import operation failed: ' + error.message), 'import');
                    return;
                }
            }

            if (!result || !result.success) {
                // Import failed with detailed error reporting
                const errors = result?.errors || ['Unknown import error'];
                this.view.hideProgress();
                this.view.enableControls();
                this.view.showError('Import failed', errors);
                this.handleImportCancelled();
                return;
            }

            // Import successful
            this.view.showProgress('Import complete!', 100);

            // Clean up
            this.currentImportFile = null;
            this.currentImportPreview = null;
            this.view.clearFileInput();

            // Hide progress and show success
            setTimeout(() => {
                this.view.hideProgress();
                this.view.showImportSuccess(result);
                this.view.enableControls();
                
                // Trigger application refresh
                this.triggerApplicationRefresh();
            }, 1000);

        } catch (error) {
            console.error('Import failed:', error);
            this.handleError(error, 'import');
            this.handleImportCancelled();
        }
    }

    /**
     * Handle import cancellation
     */
    handleImportCancelled() {
        this.currentImportFile = null;
        this.currentImportPreview = null;
        this.view.clearFileInput();
        this.view.hideProgress();
        this.view.enableControls();
    }

    /**
     * Confirm destructive operation (replace import)
     * @returns {Promise<boolean>} - User confirmation
     */
    async confirmDestructiveOperation() {
        return new Promise((resolve) => {
            const confirmed = confirm(
                'WARNING: This will completely replace all your existing data!\n\n' +
                'This action cannot be undone. Your current tasks, categories, and history will be permanently lost.\n\n' +
                'Are you absolutely sure you want to continue?'
            );
            resolve(confirmed);
        });
    }

    /**
     * Check if user is authenticated
     * @returns {boolean} - Authentication status
     */
    isUserAuthenticated() {
        try {
            const appState = this.storageService.getAppState();
            return appState && appState.isAuthenticated === true;
        } catch (error) {
            console.error('Error checking authentication:', error);
            return false;
        }
    }

    /**
     * Trigger application refresh after successful import
     */
    triggerApplicationRefresh() {
        try {
            // Dispatch custom event to notify the application of data changes
            const event = new CustomEvent('data:imported', {
                detail: {
                    timestamp: new Date().toISOString(),
                    source: 'export-import-controller'
                }
            });
            document.dispatchEvent(event);
            
            // Also trigger a general refresh event
            const refreshEvent = new CustomEvent('app:refresh', {
                detail: {
                    reason: 'data-import',
                    timestamp: new Date().toISOString()
                }
            });
            document.dispatchEvent(refreshEvent);
            
        } catch (error) {
            console.error('Error triggering application refresh:', error);
        }
    }

    /**
     * Show the export/import view
     */
    show() {
        this.view.show();
    }

    /**
     * Hide the export/import view
     */
    hide() {
        this.view.hide();
        this.handleImportCancelled(); // Clean up any pending operations
    }

    /**
     * Get export statistics
     * @returns {Object} - Export statistics
     */
    getExportStats() {
        try {
            return this.exportService.getExportStats();
        } catch (error) {
            console.error('Error getting export stats:', error);
            return {
                categoriesCount: 0,
                tasksCount: 0,
                historyEntriesCount: 0,
                estimatedFileSize: 0
            };
        }
    }

    /**
     * Validate import file without importing
     * @param {File} file - File to validate
     * @returns {Promise<Object>} - Validation result
     */
    async validateImportFile(file) {
        try {
            return await this.importService.validateImportFile(file);
        } catch (error) {
            console.error('Error validating import file:', error);
            return {
                isValid: false,
                errorCount: 1,
                errors: [error.message],
                dataStats: null
            };
        }
    }

    /**
     * Handle application errors related to export/import
     * @param {Error} error - Error object
     * @param {string} operation - Operation that failed
     */
    handleError(error, operation = 'operation') {
        console.error(`Export/Import ${operation} error:`, error);
        
        // Determine user-friendly error message
        let userMessage = `${operation.charAt(0).toUpperCase() + operation.slice(1)} failed`;
        
        if (error.message.includes('authentication') || error.message.includes('login')) {
            userMessage = 'You must be logged in to perform this operation.';
        } else if (error.message.includes('storage') || error.message.includes('quota')) {
            userMessage = 'Storage error. Please check available space and try again.';
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
            userMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('validation') || error.message.includes('invalid')) {
            userMessage = 'Invalid data format. Please check your file and try again.';
        } else if (error.message.includes('permission') || error.message.includes('access')) {
            userMessage = 'Access denied. Please check your browser permissions and try again.';
        } else if (error.message.includes('size') || error.message.includes('large')) {
            userMessage = 'File too large. Please use a smaller file.';
        } else if (error.message.includes('corrupted') || error.message.includes('integrity')) {
            userMessage = 'File appears to be corrupted. Please use a valid backup file.';
        } else if (error.message) {
            userMessage += ': ' + error.message;
        }
        
        // Show error to user
        this.view.showError(userMessage);
        
        // Clean up any pending operations
        this.view.hideProgress();
        this.view.enableControls();
        
        if (operation === 'import' || operation === 'file validation') {
            this.handleImportCancelled();
        }
    }

    /**
     * Handle storage quota exceeded errors
     * @param {string} operation - Operation that failed due to quota
     */
    handleStorageQuotaError(operation) {
        console.error(`Storage quota exceeded during ${operation}`);
        
        const message = `Storage quota exceeded during ${operation}. ` +
                       'Please free up space by:\n' +
                       '• Clearing browser data for this site\n' +
                       '• Deleting unnecessary tasks or categories\n' +
                       '• Using a smaller import file\n' +
                       '• Trying the operation in a private/incognito window';
        
        this.view.showError(message);
        this.view.hideProgress();
        this.view.enableControls();
        
        if (operation === 'import') {
            this.handleImportCancelled();
        }
    }

    /**
     * Check if storage is available and has sufficient space
     * @returns {boolean} - Storage availability status
     */
    checkStorageAvailability() {
        try {
            // Check if localStorage is available
            if (!this.storageService.isStorageAvailable()) {
                return false;
            }

            // Estimate storage usage (rough calculation)
            const testKey = '__storage_test__';
            const testData = 'x'.repeat(1024); // 1KB test data
            
            try {
                localStorage.setItem(testKey, testData);
                localStorage.removeItem(testKey);
                return true;
            } catch (error) {
                console.warn('Storage availability test failed:', error);
                return false;
            }
        } catch (error) {
            console.error('Error checking storage availability:', error);
            return false;
        }
    }

    /**
     * Get storage usage information for debugging
     * @returns {Object} - Storage usage stats
     */
    getStorageUsage() {
        try {
            let totalSize = 0;
            let itemCount = 0;
            
            for (let key in localStorage) {
                if (localStorage.hasOwnProperty(key)) {
                    totalSize += localStorage[key].length + key.length;
                    itemCount++;
                }
            }
            
            return {
                totalSize: totalSize,
                itemCount: itemCount,
                estimatedMB: (totalSize / (1024 * 1024)).toFixed(2),
                isAvailable: this.checkStorageAvailability()
            };
        } catch (error) {
            console.error('Error calculating storage usage:', error);
            return {
                totalSize: 0,
                itemCount: 0,
                estimatedMB: '0.00',
                isAvailable: false,
                error: error.message
            };
        }
    }

    /**
     * Get controller status for debugging
     * @returns {Object} - Controller status
     */
    getStatus() {
        return {
            isAuthenticated: this.isUserAuthenticated(),
            hasCurrentImportFile: !!this.currentImportFile,
            hasCurrentImportPreview: !!this.currentImportPreview,
            exportStats: this.getExportStats(),
            storageUsage: this.getStorageUsage(),
            services: {
                exportService: !!this.exportService,
                importService: !!this.importService,
                dataValidationService: !!this.dataValidationService,
                storageService: !!this.storageService
            }
        };
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExportImportController;
}