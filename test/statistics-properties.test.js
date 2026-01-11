/**
 * Property-based tests for Statistics functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Mock StorageService first
const mockStorageService = () => ({
    loadCategories: jest.fn(() => []),
    saveCategories: jest.fn(),
    loadTasks: jest.fn(() => []),
    saveTasks: jest.fn(),
    getCompletionHistory: jest.fn(() => ({})),
    saveCompletionHistory: jest.fn()
});

// Mock StorageService globally before importing models
global.StorageService = jest.fn(() => mockStorageService());

// Import models and views after mocking StorageService
const Category = require('../js/models/Category.js');
const Task = require('../js/models/Task.js');
const SummaryView = require('../js/views/SummaryView.js');

// Make models available globally for SummaryView
global.Category = Category;
global.Task = Task;

// Mock DOM for SummaryView
const mockDOM = () => {
    const mockElement = {
        innerHTML: '',
        style: {},
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        appendChild: jest.fn(),
        removeChild: jest.fn(),
        querySelector: jest.fn(),
        querySelectorAll: jest.fn(() => [])
    };
    
    global.document = {
        getElementById: jest.fn((id) => {
            // Always return a valid mock element for any ID
            return mockElement;
        }),
        addEventListener: jest.fn(),
        createElement: jest.fn(() => mockElement),
        querySelector: jest.fn(() => mockElement),
        querySelectorAll: jest.fn(() => [])
    };
};

// Initialize DOM mock
mockDOM();

beforeEach(() => {
    jest.clearAllMocks();
    // Reset the StorageService mock for each test
    global.StorageService = jest.fn(() => mockStorageService());
    
    // Reset DOM mock for each test
    mockDOM();
});

describe('Statistics Property Tests', () => {
    
    /**
     * Property 17: Category Statistics Accuracy
     * For any category, the displayed completion statistics should match the actual count of completed vs total tasks in that category
     * Validates: Requirements 6.1, 6.3
     */
    test('Property 17: Category Statistics Accuracy', () => {
        fc.assert(fc.property(
            fc.record({
                categories: fc.array(
                    fc.record({
                        name: fc.string({ minLength: 1, maxLength: 50 }).filter(name => name.trim().length > 0),
                        tasks: fc.array(
                            fc.record({
                                description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                                type: fc.constantFrom('daily', 'temporary'),
                                completed: fc.boolean()
                            }),
                            { minLength: 0, maxLength: 10 }
                        )
                    }),
                    { minLength: 1, maxLength: 5 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 17: Category Statistics Accuracy
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create categories and tasks
                const categories = [];
                const allTasks = [];
                
                testData.categories.forEach((catData, catIndex) => {
                    const categoryId = `cat_${catIndex}_${Date.now()}`;
                    const category = {
                        id: categoryId,
                        name: catData.name.trim(),
                        createdAt: new Date().toISOString()
                    };
                    categories.push(category);
                    
                    catData.tasks.forEach((taskData, taskIndex) => {
                        const task = {
                            id: `task_${catIndex}_${taskIndex}_${Date.now()}`,
                            categoryId: categoryId,
                            description: taskData.description.trim(),
                            type: taskData.type,
                            completed: taskData.completed,
                            createdAt: new Date().toISOString(),
                            completedAt: taskData.completed ? new Date().toISOString() : null
                        };
                        allTasks.push(task);
                    });
                });
                
                // Mock storage to return the test data
                mockStorage.loadCategories.mockReturnValue(categories);
                mockStorage.loadTasks.mockReturnValue(allTasks);
                
                // Create SummaryView and get category statistics
                const summaryView = new SummaryView('test-mode');
                const categoryStats = summaryView.getCategoryStatistics();
                
                // Verify statistics accuracy for each category
                categories.forEach((category, index) => {
                    const categoryTasks = allTasks.filter(task => task.categoryId === category.id);
                    const completedTasks = categoryTasks.filter(task => task.completed);
                    const dailyTasks = categoryTasks.filter(task => task.type === 'daily');
                    const temporaryTasks = categoryTasks.filter(task => task.type === 'temporary');
                    const completedDaily = dailyTasks.filter(task => task.completed);
                    const completedTemporary = temporaryTasks.filter(task => task.completed);
                    
                    const expectedCompletionPercentage = categoryTasks.length > 0 
                        ? Math.round((completedTasks.length / categoryTasks.length) * 100)
                        : 0;
                    
                    const stat = categoryStats.find(s => s.id === category.id);
                    expect(stat).toBeDefined();
                    expect(stat.name).toBe(category.name);
                    expect(stat.totalTasks).toBe(categoryTasks.length);
                    expect(stat.completedTasks).toBe(completedTasks.length);
                    expect(stat.completionPercentage).toBe(expectedCompletionPercentage);
                    expect(stat.dailyTasks.total).toBe(dailyTasks.length);
                    expect(stat.dailyTasks.completed).toBe(completedDaily.length);
                    expect(stat.temporaryTasks.total).toBe(temporaryTasks.length);
                    expect(stat.temporaryTasks.completed).toBe(completedTemporary.length);
                });
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 18: Daily Task Completion Percentage
     * For any set of daily tasks, the overall completion percentage should equal (completed daily tasks / total daily tasks) * 100
     * Validates: Requirements 6.2
     */
    test('Property 18: Daily Task Completion Percentage', () => {
        fc.assert(fc.property(
            fc.array(
                fc.record({
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                    completed: fc.boolean(),
                    categoryId: fc.string({ minLength: 1, maxLength: 20 })
                }),
                { minLength: 0, maxLength: 20 }
            ),
            (dailyTasksData) => {
                // Feature: task-manager, Property 18: Daily Task Completion Percentage
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create daily tasks
                const dailyTasks = dailyTasksData.map((taskData, index) => ({
                    id: `daily_task_${index}_${Date.now()}`,
                    categoryId: taskData.categoryId,
                    description: taskData.description.trim(),
                    type: 'daily',
                    completed: taskData.completed,
                    createdAt: new Date().toISOString(),
                    completedAt: taskData.completed ? new Date().toISOString() : null
                }));
                
                // Add some temporary tasks to ensure they don't affect daily percentage
                const temporaryTasks = [
                    {
                        id: 'temp_task_1',
                        categoryId: 'temp_cat',
                        description: 'Temporary task',
                        type: 'temporary',
                        completed: true,
                        createdAt: new Date().toISOString(),
                        completedAt: new Date().toISOString()
                    }
                ];
                
                const allTasks = [...dailyTasks, ...temporaryTasks];
                
                // Mock storage to return the test data
                mockStorage.loadTasks.mockReturnValue(allTasks);
                
                // Create SummaryView and calculate daily task completion percentage
                const summaryView = new SummaryView('test-mode');
                const calculatedPercentage = summaryView.calculateDailyTaskCompletionPercentage();
                
                // Calculate expected percentage
                const completedDailyTasks = dailyTasks.filter(task => task.completed);
                const expectedPercentage = dailyTasks.length > 0 
                    ? Math.round((completedDailyTasks.length / dailyTasks.length) * 100)
                    : 0;
                
                // Verify the calculated percentage matches expected
                expect(calculatedPercentage).toBe(expectedPercentage);
                
                // Additional verification: ensure temporary tasks don't affect the calculation
                if (dailyTasks.length > 0) {
                    expect(calculatedPercentage).toBe(Math.round((completedDailyTasks.length / dailyTasks.length) * 100));
                } else {
                    expect(calculatedPercentage).toBe(0);
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 19: Today's Progress Accuracy
     * For any current application state, today's progress summary should reflect the current completion status of all tasks
     * Validates: Requirements 6.4
     */
    test('Property 19: Today\'s Progress Accuracy', () => {
        fc.assert(fc.property(
            fc.record({
                dailyTasks: fc.array(
                    fc.record({
                        description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                        completed: fc.boolean(),
                        categoryId: fc.string({ minLength: 1, maxLength: 20 })
                    }),
                    { minLength: 0, maxLength: 15 }
                ),
                temporaryTasks: fc.array(
                    fc.record({
                        description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                        completed: fc.boolean(),
                        categoryId: fc.string({ minLength: 1, maxLength: 20 })
                    }),
                    { minLength: 0, maxLength: 15 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 19: Today's Progress Accuracy
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create tasks
                const dailyTasks = testData.dailyTasks.map((taskData, index) => ({
                    id: `daily_${index}_${Date.now()}`,
                    categoryId: taskData.categoryId,
                    description: taskData.description.trim(),
                    type: 'daily',
                    completed: taskData.completed,
                    createdAt: new Date().toISOString(),
                    completedAt: taskData.completed ? new Date().toISOString() : null
                }));
                
                const temporaryTasks = testData.temporaryTasks.map((taskData, index) => ({
                    id: `temp_${index}_${Date.now()}`,
                    categoryId: taskData.categoryId,
                    description: taskData.description.trim(),
                    type: 'temporary',
                    completed: taskData.completed,
                    createdAt: new Date().toISOString(),
                    completedAt: taskData.completed ? new Date().toISOString() : null
                }));
                
                const allTasks = [...dailyTasks, ...temporaryTasks];
                
                // Mock storage to return the test data
                mockStorage.loadTasks.mockReturnValue(allTasks);
                
                // Create SummaryView and get today's progress
                const summaryView = new SummaryView('test-mode');
                const todaysProgress = summaryView.getTodaysProgress();
                
                // Calculate expected values
                const completedTasks = allTasks.filter(task => task.completed);
                const completedDaily = dailyTasks.filter(task => task.completed);
                const completedTemporary = temporaryTasks.filter(task => task.completed);
                
                const expectedOverallPercentage = allTasks.length > 0 
                    ? Math.round((completedTasks.length / allTasks.length) * 100)
                    : 0;
                
                const expectedDailyPercentage = dailyTasks.length > 0 
                    ? Math.round((completedDaily.length / dailyTasks.length) * 100)
                    : 0;
                
                const expectedTemporaryPercentage = temporaryTasks.length > 0 
                    ? Math.round((completedTemporary.length / temporaryTasks.length) * 100)
                    : 0;
                
                // Verify today's progress accuracy
                expect(todaysProgress.totalTasks).toBe(allTasks.length);
                expect(todaysProgress.completedTasks).toBe(completedTasks.length);
                expect(todaysProgress.overallPercentage).toBe(expectedOverallPercentage);
                
                expect(todaysProgress.dailyTasks.total).toBe(dailyTasks.length);
                expect(todaysProgress.dailyTasks.completed).toBe(completedDaily.length);
                expect(todaysProgress.dailyTasks.percentage).toBe(expectedDailyPercentage);
                
                expect(todaysProgress.temporaryTasks.total).toBe(temporaryTasks.length);
                expect(todaysProgress.temporaryTasks.completed).toBe(completedTemporary.length);
                expect(todaysProgress.temporaryTasks.percentage).toBe(expectedTemporaryPercentage);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 20: Completion Streak Calculation
     * For any daily task with completion history, the streak count should accurately reflect consecutive days of completion
     * Validates: Requirements 6.5
     */
    test('Property 20: Completion Streak Calculation', () => {
        fc.assert(fc.property(
            fc.record({
                dailyTasks: fc.array(
                    fc.record({
                        description: fc.string({ minLength: 1, maxLength: 100 }).filter(desc => desc.trim().length > 0),
                        completed: fc.boolean(),
                        categoryId: fc.string({ minLength: 1, maxLength: 20 })
                    }),
                    { minLength: 1, maxLength: 10 }
                ),
                completionHistory: fc.array(
                    fc.record({
                        daysAgo: fc.integer({ min: 1, max: 30 }),
                        allCompleted: fc.boolean()
                    }),
                    { minLength: 0, maxLength: 10 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 20: Completion Streak Calculation
                const mockStorage = mockStorageService();
                global.StorageService = jest.fn(() => mockStorage);
                
                // Create daily tasks
                const dailyTasks = testData.dailyTasks.map((taskData, index) => ({
                    id: `daily_${index}_${Date.now()}`,
                    categoryId: taskData.categoryId,
                    description: taskData.description.trim(),
                    type: 'daily',
                    completed: taskData.completed,
                    createdAt: new Date().toISOString(),
                    completedAt: taskData.completed ? new Date().toISOString() : null
                }));
                
                // Create completion history
                const completionHistory = {};
                const today = new Date();
                
                testData.completionHistory.forEach(historyData => {
                    const date = new Date(today);
                    date.setDate(date.getDate() - historyData.daysAgo);
                    const dateStr = date.toISOString().split('T')[0];
                    
                    completionHistory[dateStr] = {
                        allDailyTasksCompleted: historyData.allCompleted,
                        totalDailyTasks: dailyTasks.length,
                        completedDailyTasks: historyData.allCompleted ? dailyTasks.length : 0,
                        timestamp: date.toISOString()
                    };
                });
                
                // Mock storage to return the test data
                mockStorage.loadTasks.mockReturnValue(dailyTasks);
                mockStorage.getCompletionHistory.mockReturnValue(completionHistory);
                
                // Create SummaryView and calculate completion streak
                const summaryView = new SummaryView('test-mode');
                const streakInfo = summaryView.calculateCompletionStreak();
                
                // Calculate expected streak values
                const todayComplete = dailyTasks.every(task => task.completed);
                
                // Calculate expected current streak
                let expectedCurrentStreak = 0;
                let checkDate = new Date();
                
                // If today is complete, start from today, otherwise start from yesterday
                if (!todayComplete) {
                    checkDate.setDate(checkDate.getDate() - 1);
                }
                
                while (true) {
                    const dateStr = checkDate.toISOString().split('T')[0];
                    const dayData = completionHistory[dateStr];
                    
                    if (dayData && dayData.allDailyTasksCompleted) {
                        expectedCurrentStreak++;
                        checkDate.setDate(checkDate.getDate() - 1);
                    } else {
                        break;
                    }
                }
                
                // If today is complete, add 1 to current streak
                if (todayComplete) {
                    expectedCurrentStreak++;
                }
                
                // Calculate expected longest streak
                let expectedLongestStreak = 0;
                let tempStreak = 0;
                
                const sortedDates = Object.keys(completionHistory).sort();
                for (const date of sortedDates) {
                    if (completionHistory[date].allDailyTasksCompleted) {
                        tempStreak++;
                        expectedLongestStreak = Math.max(expectedLongestStreak, tempStreak);
                    } else {
                        tempStreak = 0;
                    }
                }
                
                // Consider current streak for longest
                expectedLongestStreak = Math.max(expectedLongestStreak, expectedCurrentStreak);
                
                // Verify streak calculation accuracy
                expect(streakInfo.currentStreak).toBe(expectedCurrentStreak);
                expect(streakInfo.longestStreak).toBe(expectedLongestStreak);
                expect(streakInfo.streakActive).toBe(todayComplete);
                
                // Additional verification: streak should never be negative
                expect(streakInfo.currentStreak).toBeGreaterThanOrEqual(0);
                expect(streakInfo.longestStreak).toBeGreaterThanOrEqual(0);
                expect(streakInfo.longestStreak).toBeGreaterThanOrEqual(streakInfo.currentStreak);
            }
        ), { numRuns: 100 });
    });
});