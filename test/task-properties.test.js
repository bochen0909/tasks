/**
 * Property-based tests for Task model functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Mock StorageService first
const mockStorageService = () => ({
    loadCategories: jest.fn(() => []),
    saveCategories: jest.fn(),
    loadTasks: jest.fn(() => []),
    saveTasks: jest.fn(),
    getAppState: jest.fn(() => ({
        lastResetDate: new Date().toISOString().split('T')[0],
        isAuthenticated: false,
        settings: { theme: 'light', passwordHash: '' }
    })),
    saveAppState: jest.fn()
});

// Mock StorageService globally before importing models
global.StorageService = jest.fn(() => mockStorageService());

// Import models after mocking StorageService
const Task = require('../js/models/Task.js');
const DailyResetService = require('../js/services/DailyResetService.js');

beforeEach(() => {
    jest.clearAllMocks();
    // Reset the StorageService mock for each test
    global.StorageService = jest.fn(() => mockStorageService());
});

describe('Task Model Property Tests', () => {
    
    /**
     * Property 4: Task-Category Association
     * For any task (daily or temporary) created with a specific category, the task should be associated with that category
     * Validates: Requirements 2.1, 3.1
     */
    test('Property 4: Task-Category Association', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 4: Task-Category Association
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a task with specific category
                const task = Task.create(taskData.description.trim(), taskData.categoryId, taskData.type);
                
                // Verify the task was created with correct category association
                expect(task).toBeInstanceOf(Task);
                expect(task.categoryId).toBe(taskData.categoryId);
                expect(task.description).toBe(taskData.description.trim());
                expect(task.type).toBe(taskData.type);
                
                // Verify save was called with the task
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks).toHaveLength(1);
                expect(savedTasks[0].categoryId).toBe(taskData.categoryId);
                expect(savedTasks[0].description).toBe(taskData.description.trim());
                expect(savedTasks[0].type).toBe(taskData.type);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 5: Daily Task Reset
     * For any daily task that is completed, when a new day begins, the task should return to unfinished status
     * Validates: Requirements 2.2, 2.5
     */
    test('Property 5: Daily Task Reset', () => {
        fc.assert(fc.property(
            fc.record({
                dailyTasks: fc.array(fc.record({
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                    categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                    completed: fc.boolean()
                }), { minLength: 1, maxLength: 10 }),
                temporaryTasks: fc.array(fc.record({
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                    categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                    completed: fc.boolean()
                }), { maxLength: 5 }),
                lastResetDate: fc.date().map(d => d.toISOString().split('T')[0])
            }),
            (testData) => {
                // Feature: task-manager, Property 5: Daily Task Reset
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create tasks with the specified completion status
                const allTasks = [];
                
                // Create daily tasks
                testData.dailyTasks.forEach(taskData => {
                    const taskObj = {
                        id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                        categoryId: taskData.categoryId,
                        description: taskData.description.trim(),
                        type: 'daily',
                        completed: taskData.completed,
                        createdAt: new Date().toISOString(),
                        completedAt: taskData.completed ? new Date().toISOString() : null
                    };
                    allTasks.push(taskObj);
                });
                
                // Create temporary tasks (should not be affected by reset)
                testData.temporaryTasks.forEach(taskData => {
                    const taskObj = {
                        id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                        categoryId: taskData.categoryId,
                        description: taskData.description.trim(),
                        type: 'temporary',
                        completed: taskData.completed,
                        createdAt: new Date().toISOString(),
                        completedAt: taskData.completed ? new Date().toISOString() : null
                    };
                    allTasks.push(taskObj);
                });
                
                // Set up mock storage to return these tasks
                mockStorage.loadTasks.mockReturnValue(allTasks);
                
                // Set up app state with a past reset date to trigger reset
                const today = new Date().toISOString().split('T')[0];
                const appState = {
                    lastResetDate: testData.lastResetDate,
                    isAuthenticated: false,
                    settings: { theme: 'light', passwordHash: '' }
                };
                mockStorage.getAppState.mockReturnValue(appState);
                
                // Create daily reset service and perform reset check
                const dailyResetService = new DailyResetService(mockStorage);
                const resetPerformed = dailyResetService.checkAndPerformDailyReset();
                
                // If the last reset date is different from today, reset should be performed
                const shouldReset = testData.lastResetDate !== today;
                expect(resetPerformed).toBe(shouldReset);
                
                if (shouldReset) {
                    // Verify that saveTasks was called with reset daily tasks
                    expect(mockStorage.saveTasks).toHaveBeenCalled();
                    const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                    
                    // Check that all daily tasks are now incomplete
                    const savedDailyTasks = savedTasks.filter(task => task.type === 'daily');
                    savedDailyTasks.forEach(task => {
                        expect(task.completed).toBe(false);
                        expect(task.completedAt).toBeNull();
                    });
                    
                    // Check that temporary tasks are unchanged
                    const savedTemporaryTasks = savedTasks.filter(task => task.type === 'temporary');
                    const originalTemporaryTasks = allTasks.filter(task => task.type === 'temporary');
                    savedTemporaryTasks.forEach((task, index) => {
                        const originalTask = originalTemporaryTasks[index];
                        expect(task.completed).toBe(originalTask.completed);
                        expect(task.completedAt).toBe(originalTask.completedAt);
                    });
                    
                    // Verify that app state was updated with today's date
                    expect(mockStorage.saveAppState).toHaveBeenCalled();
                    const savedAppState = mockStorage.saveAppState.mock.calls[0][0];
                    expect(savedAppState.lastResetDate).toBe(today);
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 6: Task Description Editing
     * For any task (daily or temporary), updating its description should result in the task having the new description
     * Validates: Requirements 2.3, 3.3
     */
    test('Property 6: Task Description Editing', () => {
        fc.assert(fc.property(
            fc.record({
                originalDescription: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                newDescription: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 6: Task Description Editing
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a task first
                const task = Task.create(taskData.originalDescription.trim(), taskData.categoryId, taskData.type);
                const originalId = task.id;
                
                // Clear the mock calls from creation
                jest.clearAllMocks();
                
                // Update the task description
                const updatedTask = task.update({ description: taskData.newDescription.trim() });
                
                // Verify the task description was updated
                expect(updatedTask).toBeInstanceOf(Task);
                expect(updatedTask.id).toBe(originalId); // ID should remain the same
                expect(updatedTask.description).toBe(taskData.newDescription.trim());
                expect(updatedTask.categoryId).toBe(taskData.categoryId); // Other properties unchanged
                expect(updatedTask.type).toBe(taskData.type);
                
                // Verify save was called with updated task
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks).toHaveLength(1);
                expect(savedTasks[0].description).toBe(taskData.newDescription.trim());
                expect(savedTasks[0].id).toBe(originalId);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 7: Task Deletion
     * For any existing task (daily or temporary), deleting it should result in the task no longer existing in the system
     * Validates: Requirements 2.4, 3.4
     */
    test('Property 7: Task Deletion', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 7: Task Deletion
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a task first
                const task = Task.create(taskData.description.trim(), taskData.categoryId, taskData.type);
                const taskId = task.id;
                
                // Mock storage to return the created task
                const initialTasks = [{
                    id: taskId,
                    categoryId: taskData.categoryId,
                    description: taskData.description.trim(),
                    type: taskData.type,
                    completed: false,
                    createdAt: task.createdAt,
                    completedAt: null
                }];
                mockStorage.loadTasks.mockReturnValue(initialTasks);
                
                // Delete the task
                const deleteResult = task.delete();
                
                // Verify deletion was successful
                expect(deleteResult).toBe(true);
                
                // Verify saveTasks was called with empty array (task removed)
                expect(mockStorage.saveTasks).toHaveBeenCalledWith([]);
                
                // Mock storage to return empty tasks for verification
                mockStorage.loadTasks.mockReturnValue([]);
                
                // Verify the task no longer exists
                const foundTask = Task.findById(taskId);
                expect(foundTask).toBeNull();
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 8: Task Creation with Description
     * For any valid description and category, creating a temporary task should result in a task with that description in that category
     * Validates: Requirements 3.2
     */
    test('Property 8: Task Creation with Description', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 })
            }),
            (taskData) => {
                // Feature: task-manager, Property 8: Task Creation with Description
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a temporary task (default type)
                const task = Task.create(taskData.description.trim(), taskData.categoryId);
                
                // Verify the task was created with correct properties
                expect(task).toBeInstanceOf(Task);
                expect(task.description).toBe(taskData.description.trim());
                expect(task.categoryId).toBe(taskData.categoryId);
                expect(task.type).toBe('temporary'); // Default type
                expect(task.completed).toBe(false);
                expect(task.id).toBeDefined();
                expect(task.createdAt).toBeDefined();
                expect(task.completedAt).toBeNull();
                
                // Verify save was called with the task
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks).toHaveLength(1);
                expect(savedTasks[0].description).toBe(taskData.description.trim());
                expect(savedTasks[0].categoryId).toBe(taskData.categoryId);
                expect(savedTasks[0].type).toBe('temporary');
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 10: Task Status Toggle
     * For any task, toggling its status should change it from finished to unfinished or vice versa
     * Validates: Requirements 4.1, 4.3
     */
    test('Property 10: Task Status Toggle', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                type: fc.constantFrom('daily', 'temporary'),
                initialCompleted: fc.boolean()
            }),
            (taskData) => {
                // Feature: task-manager, Property 10: Task Status Toggle
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a task
                const task = Task.create(taskData.description.trim(), taskData.categoryId, taskData.type);
                
                // Set initial completion status
                task.completed = taskData.initialCompleted;
                if (taskData.initialCompleted) {
                    task.completedAt = new Date().toISOString();
                } else {
                    task.completedAt = null;
                }
                
                const initialStatus = task.completed;
                const initialCompletedAt = task.completedAt;
                
                // Clear mock calls from setup
                jest.clearAllMocks();
                
                // Toggle the task status
                const toggledTask = task.toggle();
                
                // Verify the status was toggled
                expect(toggledTask).toBeInstanceOf(Task);
                expect(toggledTask.completed).toBe(!initialStatus);
                
                // Verify completedAt is set correctly
                if (!initialStatus) {
                    // Was incomplete, now complete
                    expect(toggledTask.completedAt).not.toBeNull();
                    expect(toggledTask.completedAt).toBeDefined();
                } else {
                    // Was complete, now incomplete
                    expect(toggledTask.completedAt).toBeNull();
                }
                
                // Verify save was called
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                const savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks).toHaveLength(1);
                expect(savedTasks[0].completed).toBe(!initialStatus);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 12: Immediate Status Update
     * For any task status change, the change should be immediately reflected in the application state
     * Validates: Requirements 4.4
     */
    test('Property 12: Immediate Status Update', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 12: Immediate Status Update
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create a task (initially incomplete)
                const task = Task.create(taskData.description.trim(), taskData.categoryId, taskData.type);
                expect(task.completed).toBe(false);
                
                // Clear mock calls from creation
                jest.clearAllMocks();
                
                // Change status to complete
                const completedTask = task.complete();
                
                // Verify immediate state change
                expect(completedTask.completed).toBe(true);
                expect(completedTask.completedAt).not.toBeNull();
                expect(completedTask.completedAt).toBeDefined();
                
                // Verify save was called immediately
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                let savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks[0].completed).toBe(true);
                expect(savedTasks[0].completedAt).not.toBeNull();
                
                // Clear mock calls
                jest.clearAllMocks();
                
                // Change status back to incomplete
                const incompletedTask = task.incomplete();
                
                // Verify immediate state change
                expect(incompletedTask.completed).toBe(false);
                expect(incompletedTask.completedAt).toBeNull();
                
                // Verify save was called immediately
                expect(mockStorage.saveTasks).toHaveBeenCalled();
                savedTasks = mockStorage.saveTasks.mock.calls[0][0];
                expect(savedTasks[0].completed).toBe(false);
                expect(savedTasks[0].completedAt).toBeNull();
            }
        ), { numRuns: 100 });
    });
});