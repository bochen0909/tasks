/**
 * Category Model - Manages task categories with CRUD operations
 */
class Category {
    constructor(name, id = null) {
        this.id = id || this.generateId();
        this.name = name;
        this.createdAt = new Date().toISOString();
        
        // Initialize storage service
        this.storageService = new StorageService();
        
        this.validate();
    }

    /**
     * Generate a unique ID for the category
     * @returns {string} - UUID-like string
     */
    generateId() {
        return 'cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Validate category data
     * @throws {Error} - If validation fails
     */
    validate() {
        if (!this.name || typeof this.name !== 'string' || this.name.trim() === '') {
            throw new Error('Category name must be a non-empty string');
        }
        
        this.name = this.name.trim();
    }

    /**
     * Save this category to storage
     * @returns {Category} - This category instance
     */
    save() {
        const categories = this.storageService.loadCategories();
        
        // Check for duplicate names (excluding current category)
        const duplicate = categories.find(cat => 
            cat.name.toLowerCase() === this.name.toLowerCase() && cat.id !== this.id
        );
        
        if (duplicate) {
            throw new Error('Category name must be unique');
        }

        // Find existing category or add new one
        const existingIndex = categories.findIndex(cat => cat.id === this.id);
        const categoryData = {
            id: this.id,
            name: this.name,
            createdAt: this.createdAt
        };

        if (existingIndex >= 0) {
            categories[existingIndex] = categoryData;
        } else {
            categories.push(categoryData);
        }

        this.storageService.saveCategories(categories);
        return this;
    }

    /**
     * Delete this category and all associated tasks
     * @returns {boolean} - True if deleted successfully
     */
    delete() {
        const categories = this.storageService.loadCategories();
        const tasks = this.storageService.loadTasks();

        // Remove category
        const filteredCategories = categories.filter(cat => cat.id !== this.id);
        
        // Remove all tasks associated with this category
        const filteredTasks = tasks.filter(task => task.categoryId !== this.id);

        this.storageService.saveCategories(filteredCategories);
        this.storageService.saveTasks(filteredTasks);

        return true;
    }

    /**
     * Update category properties
     * @param {Object} updates - Object containing properties to update
     * @returns {Category} - This category instance
     */
    update(updates) {
        if (updates.name !== undefined) {
            this.name = updates.name;
            this.validate();
        }
        
        return this.save();
    }

    /**
     * Convert category to plain object
     * @returns {Object} - Plain object representation
     */
    toObject() {
        return {
            id: this.id,
            name: this.name,
            createdAt: this.createdAt
        };
    }

    /**
     * Create a new category
     * @param {string} name - Category name
     * @returns {Category} - New category instance
     */
    static create(name) {
        const category = new Category(name);
        return category.save();
    }

    /**
     * Find category by ID
     * @param {string} id - Category ID
     * @returns {Category|null} - Category instance or null if not found
     */
    static findById(id) {
        const storageService = new StorageService();
        const categories = storageService.loadCategories();
        const categoryData = categories.find(cat => cat.id === id);
        
        if (!categoryData) {
            return null;
        }

        const category = new Category(categoryData.name, categoryData.id);
        category.createdAt = categoryData.createdAt;
        return category;
    }

    /**
     * Get all categories
     * @returns {Array<Category>} - Array of category instances
     */
    static getAll() {
        const storageService = new StorageService();
        const categories = storageService.loadCategories();
        
        return categories.map(categoryData => {
            const category = new Category(categoryData.name, categoryData.id);
            category.createdAt = categoryData.createdAt;
            return category;
        });
    }

    /**
     * Delete category by ID
     * @param {string} id - Category ID
     * @returns {boolean} - True if deleted successfully
     */
    static deleteById(id) {
        const category = Category.findById(id);
        if (!category) {
            return false;
        }
        return category.delete();
    }

    /**
     * Check if category name exists
     * @param {string} name - Category name to check
     * @param {string} excludeId - ID to exclude from check (for updates)
     * @returns {boolean} - True if name exists
     */
    static nameExists(name, excludeId = null) {
        const storageService = new StorageService();
        const categories = storageService.loadCategories();
        
        return categories.some(cat => 
            cat.name.toLowerCase() === name.toLowerCase() && cat.id !== excludeId
        );
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Category;
}