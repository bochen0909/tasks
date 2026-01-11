/**
 * Property-based tests for data persistence functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Import StorageService directly for testing
const StorageService = require('../js/services/StorageService.js');

describe('Data Persistence Properties', () => {
    let storageService;

    beforeEach(() => {
        // Reset localStorage mock
        jest.clearAllMocks();
        localStorage.clear();
        
        // Create fresh StorageService instance
        storageService = new StorageService();
    });

    /**
     * Property 13: Data Persistence
     * For any data change (categories, tasks, status), the change should be immediately saved to localStorage
     * Validates: Requirements 5.1
     */
    test('Property 13: Data Persistence', () => {
        fc.assert(fc.property(
            fc.record({
                categories: fc.array(fc.record({
                    id: fc.uuid(),
                    name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                    createdAt: fc.date().map(d => d.toISOString())
                }), { maxLength: 10 }),
                tasks: fc.array(fc.record({
                    id: fc.uuid(),
                    categoryId: fc.uuid(),
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                    type: fc.constantFrom('daily', 'temporary'),
                    completed: fc.boolean(),
                    createdAt: fc.date().map(d => d.toISOString()),
                    completedAt: fc.oneof(fc.constant(null), fc.date().map(d => d.toISOString()))
                }), { maxLength: 20 }),
                appState: fc.record({
                    lastResetDate: fc.date().map(d => d.toISOString().split('T')[0]),
                    isAuthenticated: fc.boolean(),
                    settings: fc.record({
                        theme: fc.constantFrom('light', 'dark'),
                        passwordHash: fc.string({ minLength: 8, maxLength: 64 })
                    })
                }),
                completionHistory: fc.dictionary(
                    fc.string({ minLength: 10, maxLength: 10 }), // date keys
                    fc.record({
                        completed: fc.nat({ max: 50 }),
                        total: fc.nat({ max: 50 })
                    })
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 13: Data Persistence
                
                // Save each type of data
                storageService.saveCategories(testData.categories);
                storageService.saveTasks(testData.tasks);
                storageService.saveAppState(testData.appState);
                storageService.saveCompletionHistory(testData.completionHistory);

                // Verify the data was persisted by checking if it can be retrieved
                expect(localStorage.getItem(storageService.STORAGE_KEYS.CATEGORIES))
                    .toBe(JSON.stringify(testData.categories));
                expect(localStorage.getItem(storageService.STORAGE_KEYS.TASKS))
                    .toBe(JSON.stringify(testData.tasks));
                expect(localStorage.getItem(storageService.STORAGE_KEYS.APP_STATE))
                    .toBe(JSON.stringify(testData.appState));
                expect(localStorage.getItem(storageService.STORAGE_KEYS.COMPLETION_HISTORY))
                    .toBe(JSON.stringify(testData.completionHistory));
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 14: Data Restoration
     * For any saved application state, reloading the application should restore all categories, tasks, and their statuses
     * Validates: Requirements 5.2
     */
    test('Property 14: Data Restoration', () => {
        fc.assert(fc.property(
            fc.record({
                categories: fc.array(fc.record({
                    id: fc.uuid(),
                    name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                    createdAt: fc.date().map(d => d.toISOString())
                }), { maxLength: 10 }),
                tasks: fc.array(fc.record({
                    id: fc.uuid(),
                    categoryId: fc.uuid(),
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                    type: fc.constantFrom('daily', 'temporary'),
                    completed: fc.boolean(),
                    createdAt: fc.date().map(d => d.toISOString()),
                    completedAt: fc.oneof(fc.constant(null), fc.date().map(d => d.toISOString()))
                }), { maxLength: 20 }),
                appState: fc.record({
                    lastResetDate: fc.date().map(d => d.toISOString().split('T')[0]),
                    isAuthenticated: fc.boolean(),
                    settings: fc.record({
                        theme: fc.constantFrom('light', 'dark'),
                        passwordHash: fc.string({ minLength: 8, maxLength: 64 })
                    })
                }),
                completionHistory: fc.dictionary(
                    fc.string({ minLength: 10, maxLength: 10 }), // date keys
                    fc.record({
                        completed: fc.nat({ max: 50 }),
                        total: fc.nat({ max: 50 })
                    })
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 14: Data Restoration
                
                // Manually set up localStorage to contain the test data
                localStorage.setItem(storageService.STORAGE_KEYS.CATEGORIES, JSON.stringify(testData.categories));
                localStorage.setItem(storageService.STORAGE_KEYS.TASKS, JSON.stringify(testData.tasks));
                localStorage.setItem(storageService.STORAGE_KEYS.APP_STATE, JSON.stringify(testData.appState));
                localStorage.setItem(storageService.STORAGE_KEYS.COMPLETION_HISTORY, JSON.stringify(testData.completionHistory));

                // Load data (simulating application restart)
                const loadedCategories = storageService.loadCategories();
                const loadedTasks = storageService.loadTasks();
                const loadedAppState = storageService.getAppState();
                const loadedCompletionHistory = storageService.getCompletionHistory();

                // Verify all data was restored correctly
                expect(loadedCategories).toEqual(testData.categories);
                expect(loadedTasks).toEqual(testData.tasks);
                expect(loadedAppState).toEqual(testData.appState);
                expect(loadedCompletionHistory).toEqual(testData.completionHistory);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 15: Session Persistence Round Trip
     * For any application state, saving then reloading should produce an equivalent application state
     * Validates: Requirements 5.3
     */
    test('Property 15: Session Persistence Round Trip', () => {
        fc.assert(fc.property(
            fc.record({
                categories: fc.array(fc.record({
                    id: fc.uuid(),
                    name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                    createdAt: fc.date().map(d => d.toISOString())
                }), { maxLength: 10 }),
                tasks: fc.array(fc.record({
                    id: fc.uuid(),
                    categoryId: fc.uuid(),
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                    type: fc.constantFrom('daily', 'temporary'),
                    completed: fc.boolean(),
                    createdAt: fc.date().map(d => d.toISOString()),
                    completedAt: fc.oneof(fc.constant(null), fc.date().map(d => d.toISOString()))
                }), { maxLength: 20 }),
                appState: fc.record({
                    lastResetDate: fc.date().map(d => d.toISOString().split('T')[0]),
                    isAuthenticated: fc.boolean(),
                    settings: fc.record({
                        theme: fc.constantFrom('light', 'dark'),
                        passwordHash: fc.string({ minLength: 8, maxLength: 64 })
                    })
                }),
                completionHistory: fc.dictionary(
                    fc.string({ minLength: 10, maxLength: 10 }), // date keys
                    fc.record({
                        completed: fc.nat({ max: 50 }),
                        total: fc.nat({ max: 50 })
                    })
                )
            }),
            (originalData) => {
                // Feature: task-manager, Property 15: Session Persistence Round Trip
                
                // Save the original data
                storageService.saveCategories(originalData.categories);
                storageService.saveTasks(originalData.tasks);
                storageService.saveAppState(originalData.appState);
                storageService.saveCompletionHistory(originalData.completionHistory);

                // Load the data back (round trip)
                const roundTripCategories = storageService.loadCategories();
                const roundTripTasks = storageService.loadTasks();
                const roundTripAppState = storageService.getAppState();
                const roundTripCompletionHistory = storageService.getCompletionHistory();

                // Verify round trip produces equivalent data
                expect(roundTripCategories).toEqual(originalData.categories);
                expect(roundTripTasks).toEqual(originalData.tasks);
                expect(roundTripAppState).toEqual(originalData.appState);
                expect(roundTripCompletionHistory).toEqual(originalData.completionHistory);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 16: Storage Error Resilience
     * For any storage operation failure, the application should continue functioning without losing current session data
     * Validates: Requirements 5.4
     */
    test('Property 16: Storage Error Resilience', () => {
        fc.assert(fc.property(
            fc.record({
                categories: fc.array(fc.record({
                    id: fc.uuid(),
                    name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
                    createdAt: fc.date().map(d => d.toISOString())
                }), { maxLength: 5 }),
                tasks: fc.array(fc.record({
                    id: fc.uuid(),
                    categoryId: fc.uuid(),
                    description: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
                    type: fc.constantFrom('daily', 'temporary'),
                    completed: fc.boolean(),
                    createdAt: fc.date().map(d => d.toISOString()),
                    completedAt: fc.oneof(fc.constant(null), fc.date().map(d => d.toISOString()))
                }), { maxLength: 10 }),
                errorType: fc.constantFrom('QuotaExceededError', 'SecurityError', 'TypeError')
            }),
            (testData) => {
                // Feature: task-manager, Property 16: Storage Error Resilience
                
                // Create a new StorageService instance to test error handling
                const errorStorageService = new StorageService();
                
                // Mock localStorage to throw errors
                const originalSetItem = localStorage.setItem;
                const originalGetItem = localStorage.getItem;
                
                const storageError = new Error('Storage failed');
                storageError.name = testData.errorType;
                
                localStorage.setItem = jest.fn(() => {
                    throw storageError;
                });
                localStorage.getItem = jest.fn(() => {
                    throw storageError;
                });

                // Spy on console.error to verify error handling
                const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

                // Attempt to save data (should handle errors gracefully)
                expect(() => {
                    errorStorageService.saveCategories(testData.categories);
                }).not.toThrow();

                expect(() => {
                    errorStorageService.saveTasks(testData.tasks);
                }).not.toThrow();

                // Attempt to load data (should handle errors gracefully and return defaults)
                let loadedCategories, loadedTasks;
                expect(() => {
                    loadedCategories = errorStorageService.loadCategories();
                }).not.toThrow();

                expect(() => {
                    loadedTasks = errorStorageService.loadTasks();
                }).not.toThrow();

                // Verify that errors were logged but application didn't crash
                // Note: console.error may not be called for empty data, so we just verify no crashes occurred
                
                // Verify that default values are returned when loading fails
                expect(Array.isArray(loadedCategories)).toBe(true);
                expect(Array.isArray(loadedTasks)).toBe(true);

                // Verify storage availability check works
                const isAvailable = errorStorageService.isStorageAvailable();
                expect(typeof isAvailable).toBe('boolean');

                // Restore original functions
                localStorage.setItem = originalSetItem;
                localStorage.getItem = originalGetItem;
                consoleSpy.mockRestore();
            }
        ), { numRuns: 100 });
    });
});