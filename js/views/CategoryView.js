/**
 * Category View - Handles category UI rendering and user interactions
 */
class CategoryView {
    constructor() {
        this.categoriesListElement = document.getElementById('categories-list');
        this.newCategoryInput = document.getElementById('new-category-input');
        this.addCategoryBtn = document.getElementById('add-category-btn');
        
        this.bindEvents();
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Add category button click
        this.addCategoryBtn.addEventListener('click', () => {
            this.handleAddCategory();
        });

        // Add category on Enter key press
        this.newCategoryInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleAddCategory();
            }
        });
    }

    /**
     * Handle add category action
     */
    handleAddCategory() {
        const name = this.newCategoryInput.value.trim();
        if (name) {
            this.onAddCategory(name);
            this.newCategoryInput.value = '';
        }
    }

    /**
     * Render categories list
     * @param {Array<Category>} categories - Array of category instances
     * @param {Object} taskStats - Task statistics by category ID
     */
    render(categories, taskStats = {}) {
        if (!this.categoriesListElement) {
            console.error('Categories list element not found');
            return;
        }

        // Clear existing content
        this.categoriesListElement.innerHTML = '';

        if (categories.length === 0) {
            this.categoriesListElement.innerHTML = '<p class="text-center">No categories yet. Add one above!</p>';
            return;
        }

        // Render each category
        categories.forEach(category => {
            const categoryElement = this.createCategoryElement(category, taskStats[category.id] || { total: 0, completed: 0 });
            this.categoriesListElement.appendChild(categoryElement);
        });
    }

    /**
     * Create a category element
     * @param {Category} category - Category instance
     * @param {Object} stats - Task statistics for this category
     * @returns {HTMLElement} - Category element
     */
    createCategoryElement(category, stats) {
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'category-item';
        categoryDiv.dataset.categoryId = category.id;

        const completionPercentage = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

        categoryDiv.innerHTML = `
            <div class="category-info">
                <div class="category-name">${this.escapeHtml(category.name)}</div>
                <div class="category-stats">${stats.completed}/${stats.total} tasks (${completionPercentage}%)</div>
            </div>
            <div class="category-actions">
                <button class="edit-btn" data-category-id="${category.id}">Edit</button>
                <button class="delete-btn" data-category-id="${category.id}">Delete</button>
            </div>
        `;

        // Bind category-specific events
        this.bindCategoryEvents(categoryDiv, category);

        return categoryDiv;
    }

    /**
     * Bind events for a specific category element
     * @param {HTMLElement} categoryElement - Category DOM element
     * @param {Category} category - Category instance
     */
    bindCategoryEvents(categoryElement, category) {
        const editBtn = categoryElement.querySelector('.edit-btn');
        const deleteBtn = categoryElement.querySelector('.delete-btn');

        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.handleEditCategory(category);
        });

        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.handleDeleteCategory(category);
        });
    }

    /**
     * Handle edit category action
     * @param {Category} category - Category to edit
     */
    handleEditCategory(category) {
        const newName = prompt('Enter new category name:', category.name);
        if (newName && newName.trim() && newName.trim() !== category.name) {
            this.onEditCategory(category.id, newName.trim());
        }
    }

    /**
     * Handle delete category action
     * @param {Category} category - Category to delete
     */
    handleDeleteCategory(category) {
        const taskStats = this.getTaskStatsForCategory(category.id);
        const taskCount = taskStats ? taskStats.total : 0;
        
        let confirmMessage = `Are you sure you want to delete the category "${category.name}"?`;
        if (taskCount > 0) {
            confirmMessage += `\n\nThis will also delete ${taskCount} task(s) in this category.`;
        }

        if (confirm(confirmMessage)) {
            this.onDeleteCategory(category.id);
        }
    }

    /**
     * Get task statistics for a specific category
     * @param {string} categoryId - Category ID
     * @returns {Object|null} - Task statistics or null
     */
    getTaskStatsForCategory(categoryId) {
        // This will be set by the controller
        return this.taskStats ? this.taskStats[categoryId] : null;
    }

    /**
     * Set task statistics for rendering
     * @param {Object} taskStats - Task statistics by category ID
     */
    setTaskStats(taskStats) {
        this.taskStats = taskStats;
    }

    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        // Create or update error element
        let errorElement = document.getElementById('category-error');
        if (!errorElement) {
            errorElement = document.createElement('div');
            errorElement.id = 'category-error';
            errorElement.className = 'error-message';
            this.categoriesListElement.parentNode.insertBefore(errorElement, this.categoriesListElement);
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
        const errorElement = document.getElementById('category-error');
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
    onAddCategory(name) {
        // To be implemented by controller
        console.log('Add category:', name);
    }

    onEditCategory(categoryId, newName) {
        // To be implemented by controller
        console.log('Edit category:', categoryId, newName);
    }

    onDeleteCategory(categoryId) {
        // To be implemented by controller
        console.log('Delete category:', categoryId);
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CategoryView;
}