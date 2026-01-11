/**
 * Category Controller - Manages category operations and coordinates between model and view
 */
class CategoryController {
    constructor() {
        this.view = new CategoryView();
        this.bindViewEvents();
        this.loadCategories();
    }

    /**
     * Bind view event handlers
     */
    bindViewEvents() {
        this.view.onAddCategory = (name) => this.addCategory(name);
        this.view.onEditCategory = (categoryId, newName) => this.editCategory(categoryId, newName);
        this.view.onDeleteCategory = (categoryId) => this.deleteCategory(categoryId);
    }

    /**
     * Load and display all categories
     */
    loadCategories() {
        try {
            const categories = Category.getAll();
            const taskStats = this.calculateTaskStats(categories);
            
            this.view.setTaskStats(taskStats);
            this.view.render(categories, taskStats);
            this.view.clearError();
        } catch (error) {
            console.error('Error loading categories:', error);
            this.view.showError('Failed to load categories');
        }
    }

    /**
     * Add a new category
     * @param {string} name - Category name
     */
    addCategory(name) {
        try {
            // Validate name
            if (!name || name.trim() === '') {
                this.view.showError('Category name cannot be empty');
                return;
            }

            // Check for duplicate names
            if (Category.nameExists(name)) {
                this.view.showError('A category with this name already exists');
                return;
            }

            // Create category
            Category.create(name);
            
            // Reload categories to update display
            this.loadCategories();
            
            // Trigger app-wide update if callback exists
            if (this.onCategoryChange) {
                this.onCategoryChange();
            }
        } catch (error) {
            console.error('Error adding category:', error);
            this.view.showError('Failed to add category: ' + error.message);
        }
    }

    /**
     * Edit an existing category
     * @param {string} categoryId - Category ID
     * @param {string} newName - New category name
     */
    editCategory(categoryId, newName) {
        try {
            // Validate name
            if (!newName || newName.trim() === '') {
                this.view.showError('Category name cannot be empty');
                return;
            }

            // Check for duplicate names (excluding current category)
            if (Category.nameExists(newName, categoryId)) {
                this.view.showError('A category with this name already exists');
                return;
            }

            // Find and update category
            const category = Category.findById(categoryId);
            if (!category) {
                this.view.showError('Category not found');
                return;
            }

            category.update({ name: newName });
            
            // Reload categories to update display
            this.loadCategories();
            
            // Trigger app-wide update if callback exists
            if (this.onCategoryChange) {
                this.onCategoryChange();
            }
        } catch (error) {
            console.error('Error editing category:', error);
            this.view.showError('Failed to edit category: ' + error.message);
        }
    }

    /**
     * Delete a category
     * @param {string} categoryId - Category ID
     */
    deleteCategory(categoryId) {
        try {
            const success = Category.deleteById(categoryId);
            
            if (success) {
                // Reload categories to update display
                this.loadCategories();
                
                // Trigger app-wide update if callback exists
                if (this.onCategoryChange) {
                    this.onCategoryChange();
                }
            } else {
                this.view.showError('Category not found');
            }
        } catch (error) {
            console.error('Error deleting category:', error);
            this.view.showError('Failed to delete category: ' + error.message);
        }
    }

    /**
     * Calculate task statistics for all categories
     * @param {Array<Category>} categories - Array of categories
     * @returns {Object} - Task statistics by category ID
     */
    calculateTaskStats(categories) {
        const stats = {};
        
        categories.forEach(category => {
            const taskStats = Task.getCompletionStats(category.id);
            stats[category.id] = {
                total: taskStats.total,
                completed: taskStats.completed,
                daily: taskStats.daily,
                temporary: taskStats.temporary
            };
        });
        
        return stats;
    }

    /**
     * Get all categories
     * @returns {Array<Category>} - Array of category instances
     */
    getCategories() {
        return Category.getAll();
    }

    /**
     * Get category by ID
     * @param {string} categoryId - Category ID
     * @returns {Category|null} - Category instance or null
     */
    getCategoryById(categoryId) {
        return Category.findById(categoryId);
    }

    /**
     * Refresh the category display
     */
    refresh() {
        this.loadCategories();
    }

    /**
     * Set callback for category changes
     * @param {Function} callback - Callback function to call when categories change
     */
    setCategoryChangeCallback(callback) {
        this.onCategoryChange = callback;
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CategoryController;
}