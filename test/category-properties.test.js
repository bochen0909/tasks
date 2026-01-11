/**
 * Property-based tests for Category model functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Mock StorageService first
const mockStorageService = () => ({
    loadCategories: jest.fn(() => []),
    saveCategories: jest.fn(),
    loadTasks: jest.fn(() => []),
    saveTasks: jest.fn()
});

// Mock StorageService globally before importing models
global.StorageService = jest.fn(() => mockStorageService());

// Import models after mocking StorageService
const Category = require('../js/models/Category.js');
const Task = require('../js/models/Task.js');

beforeEach(() => {
    jest.clearAllMocks();
    // Reset the StorageService mock for each test
    global.StorageService = jest.fn(() => mockStorageService());
});

describe('Category Model Property Tests', () => {
    
    /**
     * Property 1: Category Creation and Retrieval
     * For any valid category name, creating a category should result in that category appearing in the list of all categories
     * Validates: Requirements 1.1, 1.2
     */
    test('Property 1: Category Creation and Retrieval', () => {
        fc.assert(fc.property(
            fc.string({ minLength: 1, maxLength: 100 }).filter(name => name.trim().length > 0),
            (categoryName) => {
                // Feature: task-manager, Property 1: Category Creation and Retrieval
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a category
                const category = Category.create(categoryName.trim());
                
                // Verify the category was created with correct properties
                expect(category).toBeInstanceOf(Category);
                expect(category.name).toBe(categoryName.trim());
                expect(category.id).toBeDefined();
                expect(category.createdAt).toBeDefined();
                
                // Verify save was called with the category
                expect(mockStorage.saveCategories).toHaveBeenCalled();
                const savedCategories = mockStorage.saveCategories.mock.calls[0][0];
                expect(savedCategories).toHaveLength(1);
                expect(savedCategories[0].name).toBe(categoryName.trim());
                expect(savedCategories[0].id).toBe(category.id);
                
                // Mock the storage to return the saved category for getAll
                mockStorage.loadCategories.mockReturnValue(savedCategories);
                
                // Verify the category appears in getAll
                const allCategories = Category.getAll();
                expect(allCategories).toHaveLength(1);
                expect(allCategories[0].name).toBe(categoryName.trim());
                expect(allCategories[0].id).toBe(category.id);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 2: Category Deletion
     * For any existing category, deleting it should result in the category no longer appearing in the system
     * Validates: Requirements 1.3
     */
    test('Property 2: Category Deletion', () => {
        fc.assert(fc.property(
            fc.string({ minLength: 1, maxLength: 100 }).filter(name => name.trim().length > 0),
            (categoryName) => {
                // Feature: task-manager, Property 2: Category Deletion
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a category first
                const category = Category.create(categoryName.trim());
                const categoryId = category.id;
                
                // Mock storage to return the created category
                const initialCategories = [{
                    id: categoryId,
                    name: categoryName.trim(),
                    createdAt: category.createdAt
                }];
                mockStorage.loadCategories.mockReturnValue(initialCategories);
                mockStorage.loadTasks.mockReturnValue([]);
                
                // Delete the category
                const deleteResult = category.delete();
                
                // Verify deletion was successful
                expect(deleteResult).toBe(true);
                
                // Verify saveCategories was called with empty array (category removed)
                expect(mockStorage.saveCategories).toHaveBeenCalledWith([]);
                
                // Verify saveTasks was called (for cascading deletion)
                expect(mockStorage.saveTasks).toHaveBeenCalledWith([]);
                
                // Mock storage to return empty categories for verification
                mockStorage.loadCategories.mockReturnValue([]);
                
                // Verify the category no longer exists
                const allCategories = Category.getAll();
                expect(allCategories).toHaveLength(0);
                
                // Verify findById returns null
                const foundCategory = Category.findById(categoryId);
                expect(foundCategory).toBeNull();
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 3: Cascading Task Deletion
     * For any category with associated tasks, deleting the category should remove all tasks that belonged to that category
     * Validates: Requirements 1.4
     */
    test('Property 3: Cascading Task Deletion', () => {
        fc.assert(fc.property(
            fc.record({
                categoryName: fc.string({ minLength: 1, maxLength: 100 }).filter(name => name.trim().length > 0),
                taskDescriptions: fc.array(
                    fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                    { minLength: 1, maxLength: 5 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 3: Cascading Task Deletion
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a category
                const category = Category.create(testData.categoryName.trim());
                const categoryId = category.id;
                
                // Create tasks associated with this category
                const tasks = testData.taskDescriptions.map((desc, index) => ({
                    id: `task_${index}_${Date.now()}`,
                    categoryId: categoryId,
                    description: desc.trim(),
                    type: 'temporary',
                    completed: false,
                    createdAt: new Date().toISOString(),
                    completedAt: null
                }));
                
                // Create some tasks for other categories to ensure they're not deleted
                const otherCategoryId = 'other_category_id';
                const otherTasks = [
                    {
                        id: 'other_task_1',
                        categoryId: otherCategoryId,
                        description: 'Other task',
                        type: 'daily',
                        completed: true,
                        createdAt: new Date().toISOString(),
                        completedAt: new Date().toISOString()
                    }
                ];
                
                const allTasks = [...tasks, ...otherTasks];
                
                // Mock storage to return the category and tasks
                mockStorage.loadCategories.mockReturnValue([{
                    id: categoryId,
                    name: testData.categoryName.trim(),
                    createdAt: category.createdAt
                }]);
                mockStorage.loadTasks.mockReturnValue(allTasks);
                
                // Delete the category
                const deleteResult = category.delete();
                
                // Verify deletion was successful
                expect(deleteResult).toBe(true);
                
                // Verify saveCategories was called to remove the category
                expect(mockStorage.saveCategories).toHaveBeenCalledWith([]);
                
                // Verify saveTasks was called with only the tasks from other categories
                expect(mockStorage.saveTasks).toHaveBeenCalledWith(otherTasks);
                
                // Get the tasks that were saved (should only be other category tasks)
                const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                
                // Verify all tasks associated with the deleted category were removed
                const remainingTasksForDeletedCategory = savedTasks.filter(task => task.categoryId === categoryId);
                expect(remainingTasksForDeletedCategory).toHaveLength(0);
                
                // Verify tasks from other categories were preserved
                const remainingTasksForOtherCategory = savedTasks.filter(task => task.categoryId === otherCategoryId);
                expect(remainingTasksForOtherCategory).toHaveLength(otherTasks.length);
                expect(remainingTasksForOtherCategory[0].description).toBe('Other task');
            }
        ), { numRuns: 100 });
    });
});