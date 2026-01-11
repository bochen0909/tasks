/**
 * History Controller - Manages history operations and coordinates between model and view
 */
class HistoryController {
    constructor() {
        this.view = new HistoryView();
        this.bindViewEvents();
        this.currentFilters = {};
    }

    /**
     * Bind view event handlers
     */
    bindViewEvents() {
        this.view.onApplyFilters = (filters) => this.applyFilters(filters);
        this.view.onClearFilters = () => this.clearFilters();
        this.view.onBackToTasks = () => this.backToTasks();
    }

    /**
     * Show the history view and load history data
     */
    show() {
        try {
            this.view.show();
            this.loadHistory();
            this.view.clearError();
        } catch (error) {
            console.error('Error showing history:', error);
            this.view.showError('Failed to load history view');
        }
    }

    /**
     * Hide the history view
     */
    hide() {
        this.view.hide();
    }

    /**
     * Load and display history data
     */
    loadHistory() {
        try {
            const categories = Category.getAll();
            let historyEntries = TaskHistory.getAll();
            
            // Apply current filters if any
            historyEntries = this.filterHistoryEntries(historyEntries, this.currentFilters);
            
            this.view.render(historyEntries, categories);
            
            // Load daily task patterns if no specific filters are applied
            if (Object.keys(this.currentFilters).length === 0 || 
                (!this.currentFilters.startDate && !this.currentFilters.endDate)) {
                this.loadDailyTaskPatterns();
            }
            
            this.view.clearError();
        } catch (error) {
            console.error('Error loading history:', error);
            this.view.showError('Failed to load history data');
        }
    }

    /**
     * Load and display daily task patterns
     * @param {number} days - Number of days to look back (default 30)
     */
    loadDailyTaskPatterns(days = 30) {
        try {
            const patterns = TaskHistory.getDailyTaskPatterns(null, days);
            this.view.showDailyTaskPatterns(patterns);
        } catch (error) {
            console.error('Error loading daily task patterns:', error);
            // Don't show error for patterns as it's supplementary information
        }
    }

    /**
     * Apply filters to history data
     * @param {Object} filters - Filter criteria
     */
    applyFilters(filters) {
        try {
            // Validate date range
            if (filters.startDate && filters.endDate) {
                const startDate = new Date(filters.startDate);
                const endDate = new Date(filters.endDate);
                
                if (startDate > endDate) {
                    this.view.showError('Start date must be before end date');
                    return;
                }
            }
            
            // Validate category exists if specified
            if (filters.categoryId) {
                const category = Category.findById(filters.categoryId);
                if (!category) {
                    this.view.showError('Selected category not found');
                    return;
                }
            }
            
            this.currentFilters = { ...filters };
            this.loadHistory();
        } catch (error) {
            console.error('Error applying filters:', error);
            this.view.showError('Failed to apply filters');
        }
    }

    /**
     * Clear all filters
     */
    clearFilters() {
        try {
            this.currentFilters = {};
            this.loadHistory();
        } catch (error) {
            console.error('Error clearing filters:', error);
            this.view.showError('Failed to clear filters');
        }
    }

    /**
     * Filter history entries based on criteria
     * @param {Array<TaskHistory>} entries - History entries to filter
     * @param {Object} filters - Filter criteria
     * @returns {Array<TaskHistory>} - Filtered entries
     */
    filterHistoryEntries(entries, filters) {
        let filteredEntries = [...entries];
        
        // Filter by date range
        if (filters.startDate || filters.endDate) {
            filteredEntries = filteredEntries.filter(entry => {
                const entryDate = new Date(entry.timestamp);
                
                if (filters.startDate) {
                    const startDate = new Date(filters.startDate);
                    startDate.setHours(0, 0, 0, 0);
                    if (entryDate < startDate) {
                        return false;
                    }
                }
                
                if (filters.endDate) {
                    const endDate = new Date(filters.endDate);
                    endDate.setHours(23, 59, 59, 999);
                    if (entryDate > endDate) {
                        return false;
                    }
                }
                
                return true;
            });
        }
        
        // Filter by category
        if (filters.categoryId) {
            filteredEntries = filteredEntries.filter(entry => 
                entry.categoryId === filters.categoryId
            );
        }
        
        // Filter by action
        if (filters.action) {
            filteredEntries = filteredEntries.filter(entry => 
                entry.action === filters.action
            );
        }
        
        return filteredEntries;
    }

    /**
     * Get history entries by date range
     * @param {string} startDate - Start date (ISO string)
     * @param {string} endDate - End date (ISO string)
     * @returns {Array<TaskHistory>} - Filtered history entries
     */
    getHistoryByDateRange(startDate, endDate) {
        try {
            return TaskHistory.getByDateRange(startDate, endDate);
        } catch (error) {
            console.error('Error getting history by date range:', error);
            return [];
        }
    }

    /**
     * Get history entries by category
     * @param {string} categoryId - Category ID
     * @returns {Array<TaskHistory>} - Filtered history entries
     */
    getHistoryByCategory(categoryId) {
        try {
            return TaskHistory.getByCategory(categoryId);
        } catch (error) {
            console.error('Error getting history by category:', error);
            return [];
        }
    }

    /**
     * Get history entries by task
     * @param {string} taskId - Task ID
     * @returns {Array<TaskHistory>} - Filtered history entries
     */
    getHistoryByTask(taskId) {
        try {
            return TaskHistory.getByTask(taskId);
        } catch (error) {
            console.error('Error getting history by task:', error);
            return [];
        }
    }

    /**
     * Get all history entries
     * @returns {Array<TaskHistory>} - All history entries
     */
    getAllHistory() {
        try {
            return TaskHistory.getAll();
        } catch (error) {
            console.error('Error getting all history:', error);
            return [];
        }
    }

    /**
     * Get completion statistics from history
     * @param {string} categoryId - Optional category ID to filter by
     * @param {number} days - Number of days to look back (default 30)
     * @returns {Object} - Statistics object
     */
    getCompletionStatistics(categoryId = null, days = 30) {
        try {
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);
            
            let history = TaskHistory.getByDateRange(startDate.toISOString(), endDate.toISOString());
            
            if (categoryId) {
                history = history.filter(entry => entry.categoryId === categoryId);
            }
            
            const completedCount = history.filter(entry => entry.action === 'completed').length;
            const uncompletedCount = history.filter(entry => entry.action === 'uncompleted').length;
            
            return {
                totalActions: history.length,
                completed: completedCount,
                uncompleted: uncompletedCount,
                completionRate: history.length > 0 ? (completedCount / history.length) * 100 : 0,
                period: days
            };
        } catch (error) {
            console.error('Error getting completion statistics:', error);
            return {
                totalActions: 0,
                completed: 0,
                uncompleted: 0,
                completionRate: 0,
                period: days
            };
        }
    }

    /**
     * Export history data
     * @param {Object} filters - Optional filters to apply
     * @returns {Array<Object>} - History data for export
     */
    exportHistory(filters = {}) {
        try {
            let entries = TaskHistory.getAll();
            
            if (Object.keys(filters).length > 0) {
                entries = this.filterHistoryEntries(entries, filters);
            }
            
            return entries.map(entry => ({
                timestamp: entry.timestamp,
                taskDescription: entry.taskDescription,
                categoryName: entry.categoryName,
                action: entry.action,
                date: entry.timestamp.split('T')[0],
                time: new Date(entry.timestamp).toLocaleTimeString()
            }));
        } catch (error) {
            console.error('Error exporting history:', error);
            return [];
        }
    }

    /**
     * Clear all history data
     * @returns {boolean} - True if successful
     */
    clearAllHistory() {
        try {
            const confirmed = confirm('Are you sure you want to clear all history data? This action cannot be undone.');
            
            if (confirmed) {
                TaskHistory.clearAll();
                this.loadHistory();
                return true;
            }
            
            return false;
        } catch (error) {
            console.error('Error clearing history:', error);
            this.view.showError('Failed to clear history data');
            return false;
        }
    }

    /**
     * Navigate back to tasks view
     */
    backToTasks() {
        this.hide();
        
        // Trigger navigation callback if set
        if (this.onNavigateToTasks) {
            this.onNavigateToTasks();
        }
    }

    /**
     * Refresh the history display
     */
    refresh() {
        this.loadHistory();
    }

    /**
     * Set callback for navigation to tasks
     * @param {Function} callback - Callback function
     */
    setNavigationCallback(callback) {
        this.onNavigateToTasks = callback;
    }

    /**
     * Get current filter state
     * @returns {Object} - Current filters
     */
    getCurrentFilters() {
        return { ...this.currentFilters };
    }

    /**
     * Set filters programmatically
     * @param {Object} filters - Filter criteria
     */
    setFilters(filters) {
        this.currentFilters = { ...filters };
        this.loadHistory();
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HistoryController;
}