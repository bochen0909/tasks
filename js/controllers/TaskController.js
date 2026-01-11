/**
 * Task Controller - Manages task operations and coordinates between model and view
 */
class TaskController {
    constructor() {
        this.view = new TaskView();
        this.bindViewEvents();
        this.loadTasks();
    }

    /**
     * Bind view event handlers
     */
    bindViewEvents() {
        this.view.onAddTask = (description, categoryId, type) => this.addTask(description, categoryId, type);
        this.view.onToggleTask = (taskId) => this.toggleTask(taskId);
        this.view.onEditTask = (taskId, newDescription) => this.editTask(taskId, newDescription);
        this.view.onDeleteTask = (taskId) => this.deleteTask(taskId);
    }

    /**
     * Load and display all tasks
     */
    loadTasks() {
        try {
            const categories = Category.getAll();
            const tasks = Task.getAll();
            
            this.view.render(categories, tasks);
            this.view.clearError();
        } catch (error) {
            console.error('Error loading tasks:', error);
            this.view.showError('Failed to load tasks');
        }
    }

    /**
     * Add a new task
     * @param {string} description - Task description
     * @param {string} categoryId - Category ID
     * @param {string} type - Task type ('daily' or 'temporary')
     */
    addTask(description, categoryId, type) {
        try {
            // Validate description
            if (!description || description.trim() === '') {
                this.view.showError('Task description cannot be empty');
                return;
            }

            // Validate category exists
            const category = Category.findById(categoryId);
            if (!category) {
                this.view.showError('Category not found');
                return;
            }

            // Validate type
            if (!['daily', 'temporary'].includes(type)) {
                this.view.showError('Invalid task type');
                return;
            }

            // Create task
            Task.create(description, categoryId, type);
            
            // Reload tasks to update display
            this.loadTasks();
            
            // Trigger app-wide update if callback exists
            if (this.onTaskChange) {
                this.onTaskChange();
            }
        } catch (error) {
            console.error('Error adding task:', error);
            this.view.showError('Failed to add task: ' + error.message);
        }
    }

    /**
     * Toggle task completion status
     * @param {string} taskId - Task ID
     */
    toggleTask(taskId) {
        try {
            const task = Task.findById(taskId);
            if (!task) {
                this.view.showError('Task not found');
                return;
            }

            task.toggle();
            
            // Reload tasks to update display
            this.loadTasks();
            
            // Trigger app-wide update if callback exists
            if (this.onTaskChange) {
                this.onTaskChange();
            }
        } catch (error) {
            console.error('Error toggling task:', error);
            this.view.showError('Failed to toggle task: ' + error.message);
        }
    }

    /**
     * Edit an existing task
     * @param {string} taskId - Task ID
     * @param {string} newDescription - New task description
     */
    editTask(taskId, newDescription) {
        try {
            // Validate description
            if (!newDescription || newDescription.trim() === '') {
                this.view.showError('Task description cannot be empty');
                return;
            }

            // Find and update task
            const task = Task.findById(taskId);
            if (!task) {
                this.view.showError('Task not found');
                return;
            }

            task.update({ description: newDescription });
            
            // Reload tasks to update display
            this.loadTasks();
            
            // Trigger app-wide update if callback exists
            if (this.onTaskChange) {
                this.onTaskChange();
            }
        } catch (error) {
            console.error('Error editing task:', error);
            this.view.showError('Failed to edit task: ' + error.message);
        }
    }

    /**
     * Delete a task
     * @param {string} taskId - Task ID
     */
    deleteTask(taskId) {
        try {
            const success = Task.deleteById(taskId);
            
            if (success) {
                // Reload tasks to update display
                this.loadTasks();
                
                // Trigger app-wide update if callback exists
                if (this.onTaskChange) {
                    this.onTaskChange();
                }
            } else {
                this.view.showError('Task not found');
            }
        } catch (error) {
            console.error('Error deleting task:', error);
            this.view.showError('Failed to delete task: ' + error.message);
        }
    }

    /**
     * Get all tasks
     * @returns {Array<Task>} - Array of task instances
     */
    getTasks() {
        return Task.getAll();
    }

    /**
     * Get tasks by category
     * @param {string} categoryId - Category ID
     * @returns {Array<Task>} - Array of task instances
     */
    getTasksByCategory(categoryId) {
        return Task.getByCategory(categoryId);
    }

    /**
     * Get task by ID
     * @param {string} taskId - Task ID
     * @returns {Task|null} - Task instance or null
     */
    getTaskById(taskId) {
        return Task.findById(taskId);
    }

    /**
     * Get completion statistics
     * @param {string} categoryId - Optional category ID to filter by
     * @returns {Object} - Statistics object
     */
    getCompletionStats(categoryId = null) {
        return Task.getCompletionStats(categoryId);
    }

    /**
     * Refresh the task display
     */
    refresh() {
        this.loadTasks();
    }

    /**
     * Set callback for task changes
     * @param {Function} callback - Callback function to call when tasks change
     */
    setTaskChangeCallback(callback) {
        this.onTaskChange = callback;
    }

    /**
     * Reset daily tasks (called by daily reset service)
     * @returns {number} - Number of tasks reset
     */
    resetDailyTasks() {
        try {
            const resetCount = Task.resetDailyTasks();
            
            if (resetCount > 0) {
                // Reload tasks to update display
                this.loadTasks();
                
                // Trigger app-wide update if callback exists
                if (this.onTaskChange) {
                    this.onTaskChange();
                }
            }
            
            return resetCount;
        } catch (error) {
            console.error('Error resetting daily tasks:', error);
            this.view.showError('Failed to reset daily tasks');
            return 0;
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskController;
}