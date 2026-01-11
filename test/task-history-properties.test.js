/**
 * Property-based tests for TaskHistory model functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Mock StorageService first
const mockStorageService = () => ({
    loadCategories: jest.fn(() => []),
    saveCategories: jest.fn(),
    loadTasks: jest.fn(() => []),
    saveTasks: jest.fn(),
    loadTaskHistory: jest.fn(() => []),
    saveTaskHistory: jest.fn(),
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
const TaskHistory = require('../js/models/TaskHistory.js');
const Task = require('../js/models/Task.js');

beforeEach(() => {
    jest.clearAllMocks();
    // Reset the StorageService mock for each test
    global.StorageService = jest.fn(() => mockStorageService());
    
    // Make TaskHistory and Category available globally for Task model
    global.TaskHistory = TaskHistory;
    global.Category = {
        findById: jest.fn((id) => ({ id, name: 'Test Category' }))
    };
});

describe('TaskHistory Model Property Tests', () => {
    
    /**
     * Property 28: Task Completion History Recording
     * For any task status change to completed, a history record should be created with the correct timestamp and task information
     * Validates: Requirements 8.1
     */
    test('Property 28: Task Completion History Recording', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }).filter(id => id.trim().length > 0),
                categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(name => name.trim().length > 0),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 28: Task Completion History Recording
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Mock Category.findById to return the category
                global.Category.findById.mockReturnValue({
                    id: taskData.categoryId.trim(),
                    name: taskData.categoryName.trim()
                });
                
                // Create a task
                const task = Task.create(taskData.description.trim(), taskData.categoryId.trim(), taskData.type);
                
                // Clear mock calls from task creation
                jest.clearAllMocks();
                
                // Complete the task (should trigger history recording)
                task.complete();
                
                // Verify that saveTaskHistory was called
                expect(mockStorage.saveTaskHistory).toHaveBeenCalled();
                const savedHistory = mockStorage.saveTaskHistory.mock.calls[0][0];
                
                // Verify history entry was created correctly
                expect(savedHistory).toHaveLength(1);
                const historyEntry = savedHistory[0];
                
                expect(historyEntry.taskId).toBe(task.id);
                expect(historyEntry.categoryId).toBe(taskData.categoryId.trim());
                expect(historyEntry.taskDescription).toBe(taskData.description.trim());
                expect(historyEntry.categoryName).toBe(taskData.categoryName.trim());
                expect(historyEntry.action).toBe('completed');
                expect(historyEntry.id).toBeDefined();
                expect(historyEntry.timestamp).toBeDefined();
                
                // Verify timestamp is recent (within last few seconds)
                const now = new Date();
                const historyTime = new Date(historyEntry.timestamp);
                const timeDiff = Math.abs(now - historyTime);
                expect(timeDiff).toBeLessThan(5000); // Within 5 seconds
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 29: Task Uncompleted History Recording
     * For any task status change to uncompleted, a history record should be created documenting the status change
     * Validates: Requirements 8.2
     */
    test('Property 29: Task Uncompleted History Recording', () => {
        fc.assert(fc.property(
            fc.record({
                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }).filter(id => id.trim().length > 0),
                categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(name => name.trim().length > 0),
                type: fc.constantFrom('daily', 'temporary')
            }),
            (taskData) => {
                // Feature: task-manager, Property 29: Task Uncompleted History Recording
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Mock Category.findById to return the category
                global.Category.findById.mockReturnValue({
                    id: taskData.categoryId.trim(),
                    name: taskData.categoryName.trim()
                });
                
                // Create a task and complete it first
                const task = Task.create(taskData.description.trim(), taskData.categoryId.trim(), taskData.type);
                task.complete();
                
                // Clear mock calls from task creation and completion
                jest.clearAllMocks();
                
                // Mark task as incomplete (should trigger history recording)
                task.incomplete();
                
                // Verify that saveTaskHistory was called
                expect(mockStorage.saveTaskHistory).toHaveBeenCalled();
                const savedHistory = mockStorage.saveTaskHistory.mock.calls[0][0];
                
                // Verify history entry was created correctly
                expect(savedHistory).toHaveLength(1);
                const historyEntry = savedHistory[0];
                
                expect(historyEntry.taskId).toBe(task.id);
                expect(historyEntry.categoryId).toBe(taskData.categoryId.trim());
                expect(historyEntry.taskDescription).toBe(taskData.description.trim());
                expect(historyEntry.categoryName).toBe(taskData.categoryName.trim());
                expect(historyEntry.action).toBe('uncompleted');
                expect(historyEntry.id).toBeDefined();
                expect(historyEntry.timestamp).toBeDefined();
                
                // Verify timestamp is recent (within last few seconds)
                const now = new Date();
                const historyTime = new Date(historyEntry.timestamp);
                const timeDiff = Math.abs(now - historyTime);
                expect(timeDiff).toBeLessThan(5000); // Within 5 seconds
            }
        ), { numRuns: 100 });
    });
    
    /**
     * Property 35: History Data Persistence
     * For any task completion history, the historical data should persist across browser sessions
     * Validates: Requirements 8.8
     */
    test('Property 35: History Data Persistence', () => {
        fc.assert(fc.property(
            fc.array(fc.record({
                taskId: fc.string({ minLength: 1, maxLength: 50 }),
                categoryId: fc.string({ minLength: 1, maxLength: 50 }),
                taskDescription: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                categoryName: fc.string({ minLength: 1, maxLength: 50 }).filter(name => name.trim().length > 0),
                action: fc.constantFrom('completed', 'uncompleted'),
                timestamp: fc.date().map(d => d.toISOString())
            }), { minLength: 1, maxLength: 10 }),
            (historyData) => {
                // Feature: task-manager, Property 35: History Data Persistence
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create history entries
                const createdEntries = [];
                historyData.forEach(data => {
                    const entry = TaskHistory.create(
                        data.taskId,
                        data.categoryId,
                        data.taskDescription.trim(),
                        data.categoryName.trim(),
                        data.action,
                        data.timestamp
                    );
                    createdEntries.push(entry);
                });
                
                // Verify all entries were saved
                expect(mockStorage.saveTaskHistory).toHaveBeenCalledTimes(historyData.length);
                
                // Simulate loading from storage (browser session restart)
                const allSavedHistory = [];
                mockStorage.saveTaskHistory.mock.calls.forEach(call => {
                    const savedData = call[0];
                    allSavedHistory.push(...savedData);
                });
                
                // Mock loadTaskHistory to return the saved data
                mockStorage.loadTaskHistory.mockReturnValue(allSavedHistory);
                
                // Load all history entries
                const loadedEntries = TaskHistory.getAll();
                
                // Verify all entries were persisted and loaded correctly
                expect(loadedEntries).toHaveLength(historyData.length);
                
                // Verify each entry matches the original data
                loadedEntries.forEach((loadedEntry, index) => {
                    const originalData = historyData.find(data => 
                        data.taskId === loadedEntry.taskId &&
                        data.categoryId === loadedEntry.categoryId &&
                        data.taskDescription.trim() === loadedEntry.taskDescription &&
                        data.categoryName.trim() === loadedEntry.categoryName &&
                        data.action === loadedEntry.action
                    );
                    
                    expect(originalData).toBeDefined();
                    expect(loadedEntry.taskId).toBe(originalData.taskId);
                    expect(loadedEntry.categoryId).toBe(originalData.categoryId);
                    expect(loadedEntry.taskDescription).toBe(originalData.taskDescription.trim());
                    expect(loadedEntry.categoryName).toBe(originalData.categoryName.trim());
                    expect(loadedEntry.action).toBe(originalData.action);
                    expect(loadedEntry.id).toBeDefined();
                    expect(loadedEntry.timestamp).toBeDefined();
                });
            }
        ), { numRuns: 100 });
    });
});