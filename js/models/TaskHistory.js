/**
 * TaskHistory Model - Manages task completion history with CRUD operations
 */
class TaskHistory {
    constructor(taskId, categoryId, taskDescription, categoryName, action, timestamp = null, id = null) {
        this.id = id || this.generateId();
        this.taskId = taskId;
        this.categoryId = categoryId;
        this.taskDescription = taskDescription;
        this.categoryName = categoryName;
        this.action = action; // 'completed' or 'uncompleted'
        this.timestamp = timestamp || new Date().toISOString();
        
        // Initialize storage service
        this.storageService = new StorageService();
        
        this.validate();
    }

    /**
     * Generate a unique ID for the history entry
     * @returns {string} - UUID-like string
     */
    generateId() {
        return 'history_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Validate history entry data
     * @throws {Error} - If validation fails
     */
    validate() {
        if (!this.taskId || typeof this.taskId !== 'string') {
            throw new Error('TaskHistory must have a valid task ID');
        }
        
        if (!this.categoryId || typeof this.categoryId !== 'string') {
            throw new Error('TaskHistory must have a valid category ID');
        }
        
        if (!this.taskDescription || typeof this.taskDescription !== 'string' || this.taskDescription.trim() === '') {
            throw new Error('TaskHistory must have a non-empty task description');
        }
        
        if (!this.categoryName || typeof this.categoryName !== 'string' || this.categoryName.trim() === '') {
            throw new Error('TaskHistory must have a non-empty category name');
        }
        
        if (!['completed', 'uncompleted'].includes(this.action)) {
            throw new Error('TaskHistory action must be either "completed" or "uncompleted"');
        }
        
        if (!this.timestamp || isNaN(new Date(this.timestamp).getTime())) {
            throw new Error('TaskHistory must have a valid timestamp');
        }
        
        this.taskDescription = this.taskDescription.trim();
        this.categoryName = this.categoryName.trim();
    }

    /**
     * Save this history entry to storage
     * @returns {TaskHistory} - This history instance
     */
    save() {
        const history = this.storageService.loadTaskHistory();

        // Find existing entry or add new one
        const existingIndex = history.findIndex(entry => entry.id === this.id);
        const historyData = {
            id: this.id,
            taskId: this.taskId,
            categoryId: this.categoryId,
            taskDescription: this.taskDescription,
            categoryName: this.categoryName,
            action: this.action,
            timestamp: this.timestamp
        };

        if (existingIndex >= 0) {
            history[existingIndex] = historyData;
        } else {
            history.push(historyData);
        }

        this.storageService.saveTaskHistory(history);
        return this;
    }

    /**
     * Delete this history entry
     * @returns {boolean} - True if deleted successfully
     */
    delete() {
        const history = this.storageService.loadTaskHistory();
        const filteredHistory = history.filter(entry => entry.id !== this.id);
        
        this.storageService.saveTaskHistory(filteredHistory);
        return true;
    }

    /**
     * Convert history entry to plain object
     * @returns {Object} - Plain object representation
     */
    toObject() {
        return {
            id: this.id,
            taskId: this.taskId,
            categoryId: this.categoryId,
            taskDescription: this.taskDescription,
            categoryName: this.categoryName,
            action: this.action,
            timestamp: this.timestamp
        };
    }

    /**
     * Create a new history entry
     * @param {string} taskId - Task ID
     * @param {string} categoryId - Category ID
     * @param {string} taskDescription - Task description
     * @param {string} categoryName - Category name
     * @param {string} action - Action ('completed' or 'uncompleted')
     * @param {string} timestamp - Optional timestamp
     * @returns {TaskHistory} - New history instance
     */
    static create(taskId, categoryId, taskDescription, categoryName, action, timestamp = null) {
        const history = new TaskHistory(taskId, categoryId, taskDescription, categoryName, action, timestamp);
        return history.save();
    }

    /**
     * Find history entry by ID
     * @param {string} id - History entry ID
     * @returns {TaskHistory|null} - History instance or null if not found
     */
    static findById(id) {
        const storageService = new StorageService();
        const history = storageService.loadTaskHistory();
        const historyData = history.find(entry => entry.id === id);
        
        if (!historyData) {
            return null;
        }

        return new TaskHistory(
            historyData.taskId,
            historyData.categoryId,
            historyData.taskDescription,
            historyData.categoryName,
            historyData.action,
            historyData.timestamp,
            historyData.id
        );
    }

    /**
     * Get all history entries
     * @returns {Array<TaskHistory>} - Array of history instances
     */
    static getAll() {
        const storageService = new StorageService();
        const history = storageService.loadTaskHistory();
        
        return history.map(historyData => {
            return new TaskHistory(
                historyData.taskId,
                historyData.categoryId,
                historyData.taskDescription,
                historyData.categoryName,
                historyData.action,
                historyData.timestamp,
                historyData.id
            );
        }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); // Sort by timestamp descending
    }

    /**
     * Get history entries by date range
     * @param {string} startDate - Start date (ISO string)
     * @param {string} endDate - End date (ISO string)
     * @returns {Array<TaskHistory>} - Array of history instances
     */
    static getByDateRange(startDate, endDate) {
        const allHistory = TaskHistory.getAll();
        const start = new Date(startDate);
        const end = new Date(endDate);
        
        return allHistory.filter(entry => {
            const entryDate = new Date(entry.timestamp);
            return entryDate >= start && entryDate <= end;
        });
    }

    /**
     * Get history entries by category
     * @param {string} categoryId - Category ID
     * @returns {Array<TaskHistory>} - Array of history instances
     */
    static getByCategory(categoryId) {
        const allHistory = TaskHistory.getAll();
        return allHistory.filter(entry => entry.categoryId === categoryId);
    }

    /**
     * Get history entries by task
     * @param {string} taskId - Task ID
     * @returns {Array<TaskHistory>} - Array of history instances
     */
    static getByTask(taskId) {
        const allHistory = TaskHistory.getAll();
        return allHistory.filter(entry => entry.taskId === taskId);
    }

    /**
     * Get history entries by action
     * @param {string} action - Action ('completed' or 'uncompleted')
     * @returns {Array<TaskHistory>} - Array of history instances
     */
    static getByAction(action) {
        const allHistory = TaskHistory.getAll();
        return allHistory.filter(entry => entry.action === action);
    }

    /**
     * Delete history entry by ID
     * @param {string} id - History entry ID
     * @returns {boolean} - True if deleted successfully
     */
    static deleteById(id) {
        const history = TaskHistory.findById(id);
        if (!history) {
            return false;
        }
        return history.delete();
    }

    /**
     * Clear all history entries
     * @returns {boolean} - True if cleared successfully
     */
    static clearAll() {
        const storageService = new StorageService();
        storageService.saveTaskHistory([]);
        return true;
    }

    /**
     * Get completion patterns for daily tasks
     * @param {string} taskId - Optional task ID to filter by
     * @param {number} days - Number of days to look back (default 30)
     * @returns {Object} - Completion pattern data
     */
    static getDailyTaskPatterns(taskId = null, days = 30) {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
        
        let history = TaskHistory.getByDateRange(startDate.toISOString(), endDate.toISOString());
        
        if (taskId) {
            history = history.filter(entry => entry.taskId === taskId);
        }
        
        // Group by date and task
        const patterns = {};
        
        history.forEach(entry => {
            const date = entry.timestamp.split('T')[0]; // Get date part only
            
            if (!patterns[entry.taskId]) {
                patterns[entry.taskId] = {
                    taskDescription: entry.taskDescription,
                    categoryName: entry.categoryName,
                    dates: {}
                };
            }
            
            if (!patterns[entry.taskId].dates[date]) {
                patterns[entry.taskId].dates[date] = [];
            }
            
            patterns[entry.taskId].dates[date].push({
                action: entry.action,
                timestamp: entry.timestamp
            });
        });
        
        return patterns;
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskHistory;
}