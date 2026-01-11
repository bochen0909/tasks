/**
 * Storage Service - Handles localStorage operations and data persistence
 */
class StorageService {
    constructor() {
        this.STORAGE_KEYS = {
            CATEGORIES: 'taskmanager_categories',
            TASKS: 'taskmanager_tasks',
            APP_STATE: 'taskmanager_app_state',
            COMPLETION_HISTORY: 'taskmanager_completion_history',
            TASK_HISTORY: 'taskmanager_task_history'
        };
        
        this.initializeStorage();
    }

    /**
     * Initialize storage with default values if empty
     */
    initializeStorage() {
        try {
            // Initialize categories if not exists
            if (!localStorage.getItem(this.STORAGE_KEYS.CATEGORIES)) {
                this.saveCategories([]);
            }

            // Initialize tasks if not exists
            if (!localStorage.getItem(this.STORAGE_KEYS.TASKS)) {
                this.saveTasks([]);
            }

            // Initialize app state if not exists
            if (!localStorage.getItem(this.STORAGE_KEYS.APP_STATE)) {
                this.saveAppState({
                    lastResetDate: new Date().toISOString().split('T')[0],
                    isAuthenticated: false,
                    settings: {}
                });
            }

            // Initialize completion history if not exists
            if (!localStorage.getItem(this.STORAGE_KEYS.COMPLETION_HISTORY)) {
                this.saveCompletionHistory({});
            }

            // Initialize task history if not exists
            if (!localStorage.getItem(this.STORAGE_KEYS.TASK_HISTORY)) {
                this.saveTaskHistory([]);
            }
        } catch (error) {
            console.error('Failed to initialize storage:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Save categories to localStorage
     * @param {Array} categories - Array of category objects
     */
    saveCategories(categories) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
        } catch (error) {
            console.error('Failed to save categories:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Load categories from localStorage
     * @returns {Array} - Array of category objects
     */
    loadCategories() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEYS.CATEGORIES);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Failed to load categories:', error);
            this.handleStorageError(error);
            return [];
        }
    }

    /**
     * Save tasks to localStorage
     * @param {Array} tasks - Array of task objects
     */
    saveTasks(tasks) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.TASKS, JSON.stringify(tasks));
        } catch (error) {
            console.error('Failed to save tasks:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Load tasks from localStorage
     * @returns {Array} - Array of task objects
     */
    loadTasks() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEYS.TASKS);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Failed to load tasks:', error);
            this.handleStorageError(error);
            return [];
        }
    }

    /**
     * Save application state to localStorage
     * @param {Object} appState - Application state object
     */
    saveAppState(appState) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.APP_STATE, JSON.stringify(appState));
        } catch (error) {
            console.error('Failed to save app state:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Load application state from localStorage
     * @returns {Object} - Application state object
     */
    getAppState() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEYS.APP_STATE);
            return data ? JSON.parse(data) : {
                lastResetDate: new Date().toISOString().split('T')[0],
                isAuthenticated: false,
                settings: {}
            };
        } catch (error) {
            console.error('Failed to load app state:', error);
            this.handleStorageError(error);
            return {
                lastResetDate: new Date().toISOString().split('T')[0],
                isAuthenticated: false,
                settings: {}
            };
        }
    }

    /**
     * Save completion history to localStorage
     * @param {Object} completionHistory - Completion history object
     */
    saveCompletionHistory(completionHistory) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.COMPLETION_HISTORY, JSON.stringify(completionHistory));
        } catch (error) {
            console.error('Failed to save completion history:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Load completion history from localStorage
     * @returns {Object} - Completion history object
     */
    getCompletionHistory() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEYS.COMPLETION_HISTORY);
            return data ? JSON.parse(data) : {};
        } catch (error) {
            console.error('Failed to load completion history:', error);
            this.handleStorageError(error);
            return {};
        }
    }

    /**
     * Save task history to localStorage
     * @param {Array} taskHistory - Array of task history objects
     */
    saveTaskHistory(taskHistory) {
        try {
            localStorage.setItem(this.STORAGE_KEYS.TASK_HISTORY, JSON.stringify(taskHistory));
        } catch (error) {
            console.error('Failed to save task history:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Load task history from localStorage
     * @returns {Array} - Array of task history objects
     */
    loadTaskHistory() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEYS.TASK_HISTORY);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Failed to load task history:', error);
            this.handleStorageError(error);
            return [];
        }
    }

    /**
     * Clear all stored data
     */
    clearAllData() {
        try {
            localStorage.removeItem(this.STORAGE_KEYS.CATEGORIES);
            localStorage.removeItem(this.STORAGE_KEYS.TASKS);
            localStorage.removeItem(this.STORAGE_KEYS.APP_STATE);
            localStorage.removeItem(this.STORAGE_KEYS.COMPLETION_HISTORY);
            localStorage.removeItem(this.STORAGE_KEYS.TASK_HISTORY);
            this.initializeStorage();
        } catch (error) {
            console.error('Failed to clear data:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Check if localStorage is available
     * @returns {boolean}
     */
    isStorageAvailable() {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Handle storage errors gracefully
     * @param {Error} error - The storage error
     */
    handleStorageError(error) {
        console.error('Storage error:', error);
        
        // Check if storage is full
        if (error.name === 'QuotaExceededError') {
            console.warn('Storage quota exceeded. Consider clearing old data.');
            // Could implement data cleanup logic here
        }
        
        // Check if storage is unavailable
        if (!this.isStorageAvailable()) {
            console.warn('localStorage is not available. Data will not persist.');
            // Could implement fallback storage mechanism here
        }
    }

    /**
     * Force save all current data (useful before app shutdown)
     */
    forceSave() {
        try {
            // Force save all data by re-saving current state
            const categories = this.loadCategories();
            const tasks = this.loadTasks();
            const appState = this.getAppState();
            const completionHistory = this.getCompletionHistory();
            const taskHistory = this.loadTaskHistory();
            
            this.saveCategories(categories);
            this.saveTasks(tasks);
            this.saveAppState(appState);
            this.saveCompletionHistory(completionHistory);
            this.saveTaskHistory(taskHistory);
            
            console.log('Force save completed');
        } catch (error) {
            console.error('Failed to force save:', error);
            this.handleStorageError(error);
        }
    }

    /**
     * Get storage usage information
     * @returns {Object} - Storage usage stats
     */
    getStorageInfo() {
        try {
            const categories = localStorage.getItem(this.STORAGE_KEYS.CATEGORIES) || '';
            const tasks = localStorage.getItem(this.STORAGE_KEYS.TASKS) || '';
            const appState = localStorage.getItem(this.STORAGE_KEYS.APP_STATE) || '';
            const completionHistory = localStorage.getItem(this.STORAGE_KEYS.COMPLETION_HISTORY) || '';
            const taskHistory = localStorage.getItem(this.STORAGE_KEYS.TASK_HISTORY) || '';
            
            return {
                categoriesSize: new Blob([categories]).size,
                tasksSize: new Blob([tasks]).size,
                appStateSize: new Blob([appState]).size,
                completionHistorySize: new Blob([completionHistory]).size,
                taskHistorySize: new Blob([taskHistory]).size,
                totalSize: new Blob([categories + tasks + appState + completionHistory + taskHistory]).size,
                isAvailable: this.isStorageAvailable()
            };
        } catch (error) {
            console.error('Failed to get storage info:', error);
            return {
                categoriesSize: 0,
                tasksSize: 0,
                appStateSize: 0,
                completionHistorySize: 0,
                taskHistorySize: 0,
                totalSize: 0,
                isAvailable: false
            };
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = StorageService;
}