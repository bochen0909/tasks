/**
 * Task Model - Manages tasks with CRUD operations and status management
 */
class Task {
    constructor(description, categoryId, type = 'temporary', id = null) {
        this.id = id || this.generateId();
        this.categoryId = categoryId;
        this.description = description;
        this.type = type; // 'daily' or 'temporary'
        this.completed = false;
        this.createdAt = new Date().toISOString();
        this.completedAt = null;
        
        // Initialize storage service
        this.storageService = new StorageService();
        
        this.validate();
    }

    /**
     * Generate a unique ID for the task
     * @returns {string} - UUID-like string
     */
    generateId() {
        return 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Validate task data
     * @throws {Error} - If validation fails
     */
    validate() {
        if (!this.description || typeof this.description !== 'string' || this.description.trim() === '') {
            throw new Error('Task description must be a non-empty string');
        }
        
        if (!this.categoryId || typeof this.categoryId !== 'string') {
            throw new Error('Task must have a valid category ID');
        }
        
        if (!['daily', 'temporary'].includes(this.type)) {
            throw new Error('Task type must be either "daily" or "temporary"');
        }
        
        this.description = this.description.trim();
    }

    /**
     * Save this task to storage
     * @returns {Task} - This task instance
     */
    save() {
        const tasks = this.storageService.loadTasks();

        // Find existing task or add new one
        const existingIndex = tasks.findIndex(task => task.id === this.id);
        const taskData = {
            id: this.id,
            categoryId: this.categoryId,
            description: this.description,
            type: this.type,
            completed: this.completed,
            createdAt: this.createdAt,
            completedAt: this.completedAt
        };

        if (existingIndex >= 0) {
            tasks[existingIndex] = taskData;
        } else {
            tasks.push(taskData);
        }

        this.storageService.saveTasks(tasks);
        return this;
    }

    /**
     * Delete this task
     * @returns {boolean} - True if deleted successfully
     */
    delete() {
        const tasks = this.storageService.loadTasks();
        const filteredTasks = tasks.filter(task => task.id !== this.id);
        
        this.storageService.saveTasks(filteredTasks);
        return true;
    }

    /**
     * Toggle task completion status
     * @returns {Task} - This task instance
     */
    toggle() {
        const wasCompleted = this.completed;
        this.completed = !this.completed;
        this.completedAt = this.completed ? new Date().toISOString() : null;
        
        // Record history entry
        this.recordHistoryEntry(this.completed ? 'completed' : 'uncompleted');
        
        return this.save();
    }

    /**
     * Mark task as completed
     * @returns {Task} - This task instance
     */
    complete() {
        if (!this.completed) {
            this.completed = true;
            this.completedAt = new Date().toISOString();
            
            // Record history entry
            this.recordHistoryEntry('completed');
            
            this.save();
        }
        return this;
    }

    /**
     * Mark task as incomplete
     * @returns {Task} - This task instance
     */
    incomplete() {
        if (this.completed) {
            this.completed = false;
            this.completedAt = null;
            
            // Record history entry
            this.recordHistoryEntry('uncompleted');
            
            this.save();
        }
        return this;
    }

    /**
     * Record a history entry for this task
     * @param {string} action - The action ('completed' or 'uncompleted')
     * @private
     */
    recordHistoryEntry(action) {
        try {
            // Get category information
            const category = this.getCategory();
            const categoryName = category ? category.name : 'Unknown Category';
            
            // Create history entry using TaskHistory class
            if (typeof TaskHistory !== 'undefined') {
                TaskHistory.create(
                    this.id,
                    this.categoryId,
                    this.description,
                    categoryName,
                    action
                );
            }
        } catch (error) {
            console.error('Failed to record history entry:', error);
            // Don't throw error to avoid breaking task operations
        }
    }

    /**
     * Get the category for this task
     * @returns {Category|null} - Category instance or null if not found
     * @private
     */
    getCategory() {
        try {
            if (typeof Category !== 'undefined') {
                return Category.findById(this.categoryId);
            }
        } catch (error) {
            console.error('Failed to get category:', error);
        }
        return null;
    }

    /**
     * Update task properties
     * @param {Object} updates - Object containing properties to update
     * @returns {Task} - This task instance
     */
    update(updates) {
        if (updates.description !== undefined) {
            this.description = updates.description;
        }
        
        if (updates.categoryId !== undefined) {
            this.categoryId = updates.categoryId;
        }
        
        if (updates.type !== undefined) {
            this.type = updates.type;
        }
        
        this.validate();
        return this.save();
    }

    /**
     * Convert task to plain object
     * @returns {Object} - Plain object representation
     */
    toObject() {
        return {
            id: this.id,
            categoryId: this.categoryId,
            description: this.description,
            type: this.type,
            completed: this.completed,
            createdAt: this.createdAt,
            completedAt: this.completedAt
        };
    }

    /**
     * Create a new task
     * @param {string} description - Task description
     * @param {string} categoryId - Category ID
     * @param {string} type - Task type ('daily' or 'temporary')
     * @returns {Task} - New task instance
     */
    static create(description, categoryId, type = 'temporary') {
        const task = new Task(description, categoryId, type);
        return task.save();
    }

    /**
     * Find task by ID
     * @param {string} id - Task ID
     * @returns {Task|null} - Task instance or null if not found
     */
    static findById(id) {
        const storageService = new StorageService();
        const tasks = storageService.loadTasks();
        const taskData = tasks.find(task => task.id === id);
        
        if (!taskData) {
            return null;
        }

        const task = new Task(taskData.description, taskData.categoryId, taskData.type, taskData.id);
        task.completed = taskData.completed;
        task.createdAt = taskData.createdAt;
        task.completedAt = taskData.completedAt;
        return task;
    }

    /**
     * Get all tasks
     * @returns {Array<Task>} - Array of task instances
     */
    static getAll() {
        const storageService = new StorageService();
        const tasks = storageService.loadTasks();
        
        return tasks.map(taskData => {
            const task = new Task(taskData.description, taskData.categoryId, taskData.type, taskData.id);
            task.completed = taskData.completed;
            task.createdAt = taskData.createdAt;
            task.completedAt = taskData.completedAt;
            return task;
        });
    }

    /**
     * Get tasks by category ID
     * @param {string} categoryId - Category ID
     * @returns {Array<Task>} - Array of task instances
     */
    static getByCategory(categoryId) {
        const allTasks = Task.getAll();
        return allTasks.filter(task => task.categoryId === categoryId);
    }

    /**
     * Get tasks by type
     * @param {string} type - Task type ('daily' or 'temporary')
     * @returns {Array<Task>} - Array of task instances
     */
    static getByType(type) {
        const allTasks = Task.getAll();
        return allTasks.filter(task => task.type === type);
    }

    /**
     * Delete task by ID
     * @param {string} id - Task ID
     * @returns {boolean} - True if deleted successfully
     */
    static deleteById(id) {
        const task = Task.findById(id);
        if (!task) {
            return false;
        }
        return task.delete();
    }

    /**
     * Reset all daily tasks to incomplete status
     * Used for daily reset functionality
     * @returns {number} - Number of tasks reset
     */
    static resetDailyTasks() {
        const storageService = new StorageService();
        const tasks = storageService.loadTasks();
        let resetCount = 0;

        const updatedTasks = tasks.map(taskData => {
            if (taskData.type === 'daily' && taskData.completed) {
                resetCount++;
                return {
                    ...taskData,
                    completed: false,
                    completedAt: null
                };
            }
            return taskData;
        });

        if (resetCount > 0) {
            storageService.saveTasks(updatedTasks);
        }

        return resetCount;
    }

    /**
     * Get completion statistics for tasks
     * @param {string} categoryId - Optional category ID to filter by
     * @returns {Object} - Statistics object
     */
    static getCompletionStats(categoryId = null) {
        const tasks = categoryId ? Task.getByCategory(categoryId) : Task.getAll();
        const dailyTasks = tasks.filter(task => task.type === 'daily');
        const temporaryTasks = tasks.filter(task => task.type === 'temporary');

        return {
            total: tasks.length,
            completed: tasks.filter(task => task.completed).length,
            daily: {
                total: dailyTasks.length,
                completed: dailyTasks.filter(task => task.completed).length
            },
            temporary: {
                total: temporaryTasks.length,
                completed: temporaryTasks.filter(task => task.completed).length
            }
        };
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Task;
}