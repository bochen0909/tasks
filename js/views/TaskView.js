/**
 * Task View - Handles task UI rendering and user interactions
 */
class TaskView {
    constructor() {
        this.tasksListElement = document.getElementById('tasks-list');
        this.categories = [];
        this.tasks = [];
        
        this.initializeTaskCreationUI();
    }

    /**
     * Initialize task creation UI elements
     */
    initializeTaskCreationUI() {
        // Task creation UI will be dynamically added per category
    }

    /**
     * Render tasks grouped by category
     * @param {Array<Category>} categories - Array of category instances
     * @param {Array<Task>} tasks - Array of task instances
     */
    render(categories, tasks) {
        this.categories = categories;
        this.tasks = tasks;

        if (!this.tasksListElement) {
            console.error('Tasks list element not found');
            return;
        }

        // Clear existing content
        this.tasksListElement.innerHTML = '';

        if (categories.length === 0) {
            this.tasksListElement.innerHTML = '<p class="text-center">No categories yet. Create a category first!</p>';
            return;
        }

        // Render each category with its tasks
        categories.forEach(category => {
            const categoryTasks = tasks.filter(task => task.categoryId === category.id);
            const categoryElement = this.createCategorySection(category, categoryTasks);
            this.tasksListElement.appendChild(categoryElement);
        });
    }

    /**
     * Create a category section with tasks
     * @param {Category} category - Category instance
     * @param {Array<Task>} tasks - Tasks for this category
     * @returns {HTMLElement} - Category section element
     */
    createCategorySection(category, tasks) {
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'task-category';
        categoryDiv.dataset.categoryId = category.id;

        categoryDiv.innerHTML = `
            <h3>${this.escapeHtml(category.name)}</h3>
            <div class="task-creation">
                <div class="task-input-group">
                    <input type="text" class="new-task-input" placeholder="Add a new task..." data-category-id="${category.id}">
                    <select class="task-type-select" data-category-id="${category.id}">
                        <option value="temporary">Temporary</option>
                        <option value="daily">Daily</option>
                    </select>
                    <button class="add-task-btn" data-category-id="${category.id}">Add</button>
                </div>
            </div>
            <div class="tasks-list" data-category-id="${category.id}">
                ${this.renderTasksForCategory(tasks)}
            </div>
        `;

        // Bind events for this category section
        this.bindCategorySectionEvents(categoryDiv, category);

        return categoryDiv;
    }

    /**
     * Render tasks for a specific category
     * @param {Array<Task>} tasks - Tasks to render
     * @returns {string} - HTML string for tasks
     */
    renderTasksForCategory(tasks) {
        if (tasks.length === 0) {
            return '<p class="no-tasks">No tasks yet. Add one above!</p>';
        }

        // Sort tasks: incomplete first, then by creation date
        const sortedTasks = tasks.sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1; // Incomplete tasks first
            }
            return new Date(b.createdAt) - new Date(a.createdAt); // Newest first
        });

        return sortedTasks.map(task => this.createTaskElement(task)).join('');
    }

    /**
     * Create a task element
     * @param {Task} task - Task instance
     * @returns {string} - HTML string for task element
     */
    createTaskElement(task) {
        const completedClass = task.completed ? 'completed' : '';
        const typeClass = task.type === 'daily' ? 'daily' : 'temporary';
        
        return `
            <div class="task-item ${completedClass}" data-task-id="${task.id}">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} data-task-id="${task.id}">
                <span class="task-description" data-task-id="${task.id}">${this.escapeHtml(task.description)}</span>
                <span class="task-type ${typeClass}">${task.type}</span>
                <div class="task-actions">
                    <button class="edit-task-btn" data-task-id="${task.id}">Edit</button>
                    <button class="delete-task-btn delete-btn" data-task-id="${task.id}">Delete</button>
                </div>
            </div>
        `;
    }

    /**
     * Bind events for a category section
     * @param {HTMLElement} categoryElement - Category section element
     * @param {Category} category - Category instance
     */
    bindCategorySectionEvents(categoryElement, category) {
        const taskInput = categoryElement.querySelector('.new-task-input');
        const taskTypeSelect = categoryElement.querySelector('.task-type-select');
        const addTaskBtn = categoryElement.querySelector('.add-task-btn');
        const tasksContainer = categoryElement.querySelector('.tasks-list');

        // Add task button click
        addTaskBtn.addEventListener('click', () => {
            this.handleAddTask(category.id, taskInput, taskTypeSelect);
        });

        // Add task on Enter key press
        taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleAddTask(category.id, taskInput, taskTypeSelect);
            }
        });

        // Task interactions (using event delegation)
        tasksContainer.addEventListener('click', (e) => {
            const taskId = e.target.dataset.taskId;
            if (!taskId) return;

            if (e.target.classList.contains('task-checkbox')) {
                this.handleToggleTask(taskId);
            } else if (e.target.classList.contains('edit-task-btn')) {
                this.handleEditTask(taskId);
            } else if (e.target.classList.contains('delete-task-btn')) {
                this.handleDeleteTask(taskId);
            } else if (e.target.classList.contains('task-description')) {
                // Allow clicking on description to toggle as well
                this.handleToggleTask(taskId);
            }
        });

        // Handle checkbox change events
        tasksContainer.addEventListener('change', (e) => {
            if (e.target.classList.contains('task-checkbox')) {
                const taskId = e.target.dataset.taskId;
                this.handleToggleTask(taskId);
            }
        });
    }

    /**
     * Handle add task action
     * @param {string} categoryId - Category ID
     * @param {HTMLInputElement} taskInput - Task input element
     * @param {HTMLSelectElement} taskTypeSelect - Task type select element
     */
    handleAddTask(categoryId, taskInput, taskTypeSelect) {
        const description = taskInput.value.trim();
        const type = taskTypeSelect.value;

        if (description) {
            this.onAddTask(description, categoryId, type);
            taskInput.value = '';
        }
    }

    /**
     * Handle toggle task status
     * @param {string} taskId - Task ID
     */
    handleToggleTask(taskId) {
        this.onToggleTask(taskId);
    }

    /**
     * Handle edit task action
     * @param {string} taskId - Task ID
     */
    handleEditTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        const newDescription = prompt('Edit task description:', task.description);
        if (newDescription && newDescription.trim() && newDescription.trim() !== task.description) {
            this.onEditTask(taskId, newDescription.trim());
        }
    }

    /**
     * Handle delete task action
     * @param {string} taskId - Task ID
     */
    handleDeleteTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        if (confirm(`Are you sure you want to delete the task "${task.description}"?`)) {
            this.onDeleteTask(taskId);
        }
    }

    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        // Create or update error element
        let errorElement = document.getElementById('task-error');
        if (!errorElement) {
            errorElement = document.createElement('div');
            errorElement.id = 'task-error';
            errorElement.className = 'error-message';
            this.tasksListElement.parentNode.insertBefore(errorElement, this.tasksListElement);
        }

        errorElement.textContent = message;
        errorElement.style.display = 'block';

        // Hide error after 3 seconds
        setTimeout(() => {
            errorElement.style.display = 'none';
        }, 3000);
    }

    /**
     * Clear any error messages
     */
    clearError() {
        const errorElement = document.getElementById('task-error');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
    }

    /**
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} - Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Event handlers - to be set by controller
     */
    onAddTask(description, categoryId, type) {
        // To be implemented by controller
        console.log('Add task:', description, categoryId, type);
    }

    onToggleTask(taskId) {
        // To be implemented by controller
        console.log('Toggle task:', taskId);
    }

    onEditTask(taskId, newDescription) {
        // To be implemented by controller
        console.log('Edit task:', taskId, newDescription);
    }

    onDeleteTask(taskId) {
        // To be implemented by controller
        console.log('Delete task:', taskId);
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskView;
}