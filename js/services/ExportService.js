/**
 * Export Service - Handles data export functionality
 * Collects all application data and generates downloadable JSON files
 */
class ExportService {
    constructor(storageService) {
        this.storageService = storageService;
        this.APPLICATION_VERSION = '1.0';
        this.EXPORT_FORMAT_VERSION = '1.0';
    }

    /**
     * Export all application data to a JSON file
     * @returns {Object} Export data object
     */
    exportAllData() {
        try {
            const exportData = this.collectAllData();
            return exportData;
        } catch (error) {
            console.error('Failed to export data:', error);
            throw new Error(`Export failed: ${error.message}`);
        }
    }

    /**
     * Collect all application data from storage
     * @returns {Object} Complete application data
     */
    collectAllData() {
        const categories = this.storageService.loadCategories();
        const tasks = this.storageService.loadTasks();
        const taskHistory = this.storageService.loadTaskHistory();
        const appState = this.storageService.getAppState();
        const completionHistory = this.storageService.getCompletionHistory();

        // Create export data structure
        const exportData = {
            metadata: this.generateMetadata(categories, tasks, taskHistory),
            data: {
                categories: categories,
                tasks: tasks,
                taskHistory: taskHistory,
                settings: {
                    lastResetDate: appState.lastResetDate,
                    theme: appState.settings?.theme || 'light'
                    // Note: passwordHash is excluded for security
                },
                completionHistory: completionHistory
            }
        };

        // Add data integrity hash
        exportData.metadata.dataIntegrityHash = this.generateIntegrityHash(exportData.data);

        return exportData;
    }

    /**
     * Generate metadata for export file
     * @param {Array} categories - Categories array
     * @param {Array} tasks - Tasks array
     * @param {Array} taskHistory - Task history array
     * @returns {Object} Metadata object
     */
    generateMetadata(categories, tasks, taskHistory) {
        return {
            version: this.EXPORT_FORMAT_VERSION,
            exportDate: new Date().toISOString(),
            applicationVersion: this.APPLICATION_VERSION,
            counts: {
                categories: categories.length,
                tasks: tasks.length,
                historyEntries: taskHistory.length
            }
        };
    }

    /**
     * Generate data integrity hash for corruption detection
     * @param {Object} data - Data object to hash
     * @returns {string} Integrity hash
     */
    generateIntegrityHash(data) {
        // Simple hash implementation for data integrity checking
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
     * Generate export file and trigger download
     * @param {Object} exportData - Data to export
     * @returns {string} Generated filename
     */
    generateExportFile(exportData) {
        try {
            const jsonString = JSON.stringify(exportData, null, 2);
            const filename = this.generateFilename();
            
            this.downloadFile(jsonString, filename);
            
            return filename;
        } catch (error) {
            console.error('Failed to generate export file:', error);
            throw new Error(`File generation failed: ${error.message}`);
        }
    }

    /**
     * Generate consistent filename with timestamp
     * @returns {string} Generated filename
     */
    generateFilename() {
        const now = new Date();
        const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5); // Remove milliseconds and Z
        return `taskmanager-backup-${timestamp}.json`;
    }

    /**
     * Download file using browser APIs
     * @param {string} content - File content
     * @param {string} filename - File name
     */
    downloadFile(content, filename) {
        try {
            // Check if content is valid
            if (!content || typeof content !== 'string') {
                throw new Error('Invalid file content provided');
            }

            // Check if filename is valid
            if (!filename || typeof filename !== 'string') {
                throw new Error('Invalid filename provided');
            }

            // Check content size (rough limit of 100MB for browser download)
            const contentSize = new Blob([content]).size;
            const maxSize = 100 * 1024 * 1024; // 100MB
            if (contentSize > maxSize) {
                throw new Error(`File too large (${(contentSize / (1024 * 1024)).toFixed(1)}MB). Maximum size is ${maxSize / (1024 * 1024)}MB.`);
            }

            const blob = new Blob([content], { type: 'application/json' });
            
            // Check if blob was created successfully
            if (!blob || blob.size === 0) {
                throw new Error('Failed to create download blob');
            }

            const url = URL.createObjectURL(blob);
            
            // Check if URL was created successfully
            if (!url) {
                throw new Error('Failed to create download URL');
            }
            
            const link = document.createElement('a');
            if (!link) {
                URL.revokeObjectURL(url);
                throw new Error('Failed to create download link element');
            }

            link.href = url;
            link.download = filename;
            link.style.display = 'none';
            
            document.body.appendChild(link);
            
            // Trigger download with error handling
            try {
                link.click();
            } catch (clickError) {
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                throw new Error('Failed to trigger download: ' + clickError.message);
            }
            
            // Clean up
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
        } catch (error) {
            console.error('Failed to download file:', error);
            throw new Error(`Download failed: ${error.message}`);
        }
    }

    /**
     * Get export statistics
     * @returns {Object} Export statistics
     */
    getExportStats() {
        try {
            const categories = this.storageService.loadCategories();
            const tasks = this.storageService.loadTasks();
            const taskHistory = this.storageService.loadTaskHistory();
            
            return {
                categoriesCount: categories.length,
                tasksCount: tasks.length,
                historyEntriesCount: taskHistory.length,
                estimatedFileSize: this.estimateExportSize()
            };
        } catch (error) {
            console.error('Failed to get export stats:', error);
            return {
                categoriesCount: 0,
                tasksCount: 0,
                historyEntriesCount: 0,
                estimatedFileSize: 0
            };
        }
    }

    /**
     * Estimate export file size in bytes
     * @returns {number} Estimated size in bytes
     */
    estimateExportSize() {
        try {
            const exportData = this.collectAllData();
            const jsonString = JSON.stringify(exportData);
            return new Blob([jsonString]).size;
        } catch (error) {
            console.error('Failed to estimate export size:', error);
            return 0;
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExportService;
}