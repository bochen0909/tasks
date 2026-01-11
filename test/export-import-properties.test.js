/**
 * Property-based tests for Export/Import functionality
 * Feature: data-export-import
 */

const fc = require('fast-check');
const StorageService = require('../js/services/StorageService');
const ExportService = require('../js/services/ExportService');
const ImportService = require('../js/services/ImportService');
const DataValidationService = require('../js/services/DataValidationService');

describe('Export/Import Property Tests', () => {
    let storageService;
    let exportService;
    let importService;
    let dataValidationService;

    beforeEach(() => {
        storageService = new StorageService();
        exportService = new ExportService(storageService);
        dataValidationService = new DataValidationService();
        importService = new ImportService(storageService, dataValidationService);
    });

    // Generators for test data
    const categoryGenerator = fc.record({
        id: fc.uuid(),
        name: fc.string({ minLength: 1, maxLength: 50 }),
        createdAt: fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString())
    });

    const taskGenerator = (categoryIds) => fc.record({
        id: fc.uuid(),
        categoryId: fc.constantFrom(...categoryIds),
        description: fc.string({ minLength: 1, maxLength: 200 }),
        type: fc.constantFrom('daily', 'temporary'),
        completed: fc.boolean(),
        createdAt: fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()),
        completedAt: fc.option(fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()), { nil: null })
    });

    const taskHistoryGenerator = (taskIds, categoryIds) => fc.record({
        id: fc.uuid(),
        taskId: fc.constantFrom(...taskIds),
        categoryId: fc.constantFrom(...categoryIds),
        taskDescription: fc.string({ minLength: 1, maxLength: 200 }),
        categoryName: fc.string({ minLength: 1, maxLength: 50 }),
        action: fc.constantFrom('completed', 'uncompleted'),
        timestamp: fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString())
    });

    const appStateGenerator = fc.record({
        categories: fc.array(categoryGenerator, { minLength: 1, maxLength: 10 }),
        tasks: fc.array(fc.anything(), { maxLength: 20 }), // Will be generated based on categories
        taskHistory: fc.array(fc.anything(), { maxLength: 30 }), // Will be generated based on tasks
        completionHistory: fc.dictionary(fc.string(), fc.boolean()),
        settings: fc.record({
            lastResetDate: fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString().split('T')[0]),
            theme: fc.constantFrom('light', 'dark')
        })
    });

    /**
     * Property 1: Export-Import Round Trip Integrity
     * Feature: data-export-import, Property 1: Export-Import Round Trip Integrity
     * Validates: Requirements 1.2, 2.3
     */
    test('Property 1: Export-Import Round Trip Integrity', () => {
        fc.assert(fc.property(appStateGenerator, (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
            
            const taskHistory = taskIds.length > 0 ? 
                fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
            storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                passwordHash: 'test-hash',
                settings: appState.settings
            });

            // Export data
            const exportData = exportService.exportAllData();

            // Import data back (replace strategy)
            const importResult = importService.replaceData(exportData.data);

            // Verify data integrity after round trip
            const finalCategories = storageService.loadCategories();
            const finalTasks = storageService.loadTasks();
            const finalTaskHistory = storageService.loadTaskHistory();
            const finalCompletionHistory = storageService.getCompletionHistory();
            const finalAppState = storageService.getAppState();

            // Check that essential data is preserved
            expect(finalCategories).toHaveLength(appState.categories.length);
            expect(finalTasks).toHaveLength(Array.isArray(tasks) ? tasks.length : 1);
            expect(finalTaskHistory).toHaveLength(Array.isArray(taskHistory) ? taskHistory.length : (taskHistory ? 1 : 0));
            
            // Check that categories are preserved
            const originalCategoryNames = appState.categories.map(cat => cat.name).sort();
            const finalCategoryNames = finalCategories.map(cat => cat.name).sort();
            expect(finalCategoryNames).toEqual(originalCategoryNames);

            // Check that password is preserved during import
            expect(finalAppState.passwordHash).toBe('test-hash');

            // Check that settings are preserved
            expect(finalAppState.settings.theme).toBe(appState.settings.theme);

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 2: Export JSON Format Validity
     * Feature: data-export-import, Property 2: Export JSON Format Validity
     * Validates: Requirements 1.3, 5.1
     */
    test('Property 2: Export JSON Format Validity', () => {
        fc.assert(fc.property(appStateGenerator, (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
            
            const taskHistory = taskIds.length > 0 ? 
                fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
            storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                settings: appState.settings
            });

            // Export data
            const exportData = exportService.exportAllData();

            // Convert to JSON string and parse back
            const jsonString = JSON.stringify(exportData);
            
            // Should be valid JSON that can be parsed without errors
            let parsedData;
            expect(() => {
                parsedData = JSON.parse(jsonString);
            }).not.toThrow();

            // Parsed data should be equivalent to original
            expect(parsedData).toEqual(exportData);

            // Should have required structure
            expect(parsedData).toHaveProperty('metadata');
            expect(parsedData).toHaveProperty('data');
            expect(parsedData.metadata).toHaveProperty('version');
            expect(parsedData.metadata).toHaveProperty('exportDate');
            expect(parsedData.metadata).toHaveProperty('dataIntegrityHash');
            expect(parsedData.data).toHaveProperty('categories');
            expect(parsedData.data).toHaveProperty('tasks');
            expect(parsedData.data).toHaveProperty('taskHistory');
            expect(parsedData.data).toHaveProperty('settings');

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 3: Export Filename Format Consistency
     * Feature: data-export-import, Property 3: Export Filename Format Consistency
     * Validates: Requirements 1.5, 5.5
     */
    test('Property 3: Export Filename Format Consistency', () => {
        fc.assert(fc.property(fc.integer({ min: 1, max: 100 }), (iterations) => {
            // Generate multiple filenames and verify they all follow the same format
            const filenames = [];
            
            for (let i = 0; i < Math.min(iterations, 10); i++) {
                const filename = exportService.generateFilename();
                filenames.push(filename);
            }

            // All filenames should follow the pattern: taskmanager-backup-YYYY-MM-DDTHH-MM-SS.json
            const filenamePattern = /^taskmanager-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/;
            
            for (const filename of filenames) {
                expect(filename).toMatch(filenamePattern);
                
                // Should include application identifier
                expect(filename).toContain('taskmanager-backup');
                
                // Should have .json extension
                expect(filename.endsWith('.json')).toBe(true);
                
                // Should contain timestamp in ISO-like format (with colons replaced by dashes)
                const timestampPart = filename.replace('taskmanager-backup-', '').replace('.json', '');
                expect(timestampPart).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/);
            }

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 4: Data Relationship Preservation
     * Feature: data-export-import, Property 4: Data Relationship Preservation
     * Validates: Requirements 1.6, 2.5
     */
    test('Property 4: Data Relationship Preservation', () => {
        fc.assert(fc.property(appStateGenerator, (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskArray = Array.isArray(tasks) ? tasks : [tasks];
            const taskIds = taskArray.map(task => task.id);
            
            // Generate task history that matches the tasks and categories
            const taskHistory = taskIds.length > 0 ? 
                taskIds.map(taskId => {
                    const task = taskArray.find(t => t.id === taskId);
                    return {
                        id: fc.sample(fc.uuid(), 1)[0],
                        taskId: taskId,
                        categoryId: task.categoryId, // Use the same category as the task
                        taskDescription: task.description,
                        categoryName: appState.categories.find(cat => cat.id === task.categoryId)?.name || 'Unknown',
                        action: fc.sample(fc.constantFrom('completed', 'uncompleted'), 1)[0],
                        timestamp: fc.sample(fc.date({ min: new Date('2000-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()), 1)[0]
                    };
                }) : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(taskArray);
            storageService.saveTaskHistory(taskHistory);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                settings: appState.settings
            });

            // Export data
            const exportData = exportService.exportAllData();

            // Verify all task-category relationships are preserved
            const exportedTasks = exportData.data.tasks;
            const exportedCategories = exportData.data.categories;
            const exportedHistory = exportData.data.taskHistory;

            // Every task should reference a valid category
            for (const task of exportedTasks) {
                const referencedCategory = exportedCategories.find(cat => cat.id === task.categoryId);
                expect(referencedCategory).toBeDefined();
                expect(referencedCategory.id).toBe(task.categoryId);
            }

            // Every history entry should reference valid task and category
            for (const historyEntry of exportedHistory) {
                const referencedTask = exportedTasks.find(task => task.id === historyEntry.taskId);
                const referencedCategory = exportedCategories.find(cat => cat.id === historyEntry.categoryId);
                
                // Category should exist
                expect(referencedCategory).toBeDefined();
                expect(referencedCategory.id).toBe(historyEntry.categoryId);
                
                // Task should exist and have matching category
                expect(referencedTask).toBeDefined();
                expect(referencedTask.categoryId).toBe(historyEntry.categoryId);
            }

            // Verify timestamps are preserved in ISO format
            for (const category of exportedCategories) {
                expect(category.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
            }

            for (const task of exportedTasks) {
                expect(task.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
                if (task.completedAt) {
                    expect(task.completedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
                }
            }

            for (const historyEntry of exportedHistory) {
                expect(historyEntry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
            }

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 14: Export Metadata Completeness
     * Feature: data-export-import, Property 14: Export Metadata Completeness
     * Validates: Requirements 5.2, 5.3
     */
    test('Property 14: Export Metadata Completeness', () => {
        fc.assert(fc.property(appStateGenerator, (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
            
            const taskHistory = taskIds.length > 0 ? 
                fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
            storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                settings: appState.settings
            });

            // Export data
            const exportData = exportService.exportAllData();
            const metadata = exportData.metadata;

            // Verify all required metadata fields are present
            expect(metadata).toHaveProperty('version');
            expect(metadata).toHaveProperty('exportDate');
            expect(metadata).toHaveProperty('applicationVersion');
            expect(metadata).toHaveProperty('dataIntegrityHash');
            expect(metadata).toHaveProperty('counts');

            // Verify metadata values are correct
            expect(typeof metadata.version).toBe('string');
            expect(metadata.version).toBe('1.0');

            expect(typeof metadata.applicationVersion).toBe('string');
            expect(metadata.applicationVersion).toBe('1.0');

            // Verify export date is valid ISO timestamp
            expect(metadata.exportDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
            const exportDate = new Date(metadata.exportDate);
            expect(exportDate.getTime()).not.toBeNaN();

            // Verify data integrity hash is present and non-empty
            expect(typeof metadata.dataIntegrityHash).toBe('string');
            expect(metadata.dataIntegrityHash.length).toBeGreaterThan(0);

            // Verify counts are accurate
            expect(metadata.counts).toHaveProperty('categories');
            expect(metadata.counts).toHaveProperty('tasks');
            expect(metadata.counts).toHaveProperty('historyEntries');

            expect(metadata.counts.categories).toBe(appState.categories.length);
            expect(metadata.counts.tasks).toBe(Array.isArray(tasks) ? tasks.length : 1);
            expect(metadata.counts.historyEntries).toBe(Array.isArray(taskHistory) ? taskHistory.length : (taskHistory ? 1 : 0));

            // Verify counts match actual data in export
            expect(metadata.counts.categories).toBe(exportData.data.categories.length);
            expect(metadata.counts.tasks).toBe(exportData.data.tasks.length);
            expect(metadata.counts.historyEntries).toBe(exportData.data.taskHistory.length);

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 5: Invalid File Rejection
     * Feature: data-export-import, Property 5: Invalid File Rejection
     * Validates: Requirements 2.2, 3.1
     */
    test('Property 5: Invalid File Rejection', () => {
        fc.assert(fc.property(
            fc.oneof(
                // Invalid JSON structure
                fc.constant('invalid json'),
                fc.constant('{"incomplete": json'),
                fc.constant('null'),
                fc.constant('[]'),
                fc.constant(''),
                
                // Missing required sections
                fc.constant('{"metadata": {}}'),
                fc.constant('{"data": {}}'),
                fc.constant('{"metadata": {"version": "1.0"}, "data": null}'),
                
                // Invalid metadata
                fc.record({
                    metadata: fc.record({
                        version: fc.constantFrom('2.0', '0.5', null, 123),
                        exportDate: fc.constantFrom('invalid-date', null, 123),
                        counts: fc.constantFrom(null, 'invalid', { categories: -1 })
                    }),
                    data: fc.record({
                        categories: fc.constant([]),
                        tasks: fc.constant([]),
                        taskHistory: fc.constant([]),
                        settings: fc.constant({})
                    })
                }),
                
                // Invalid data structure
                fc.record({
                    metadata: fc.record({
                        version: fc.constant('1.0'),
                        exportDate: fc.date().map(d => d.toISOString()),
                        applicationVersion: fc.constant('1.0'),
                        dataIntegrityHash: fc.string(),
                        counts: fc.record({
                            categories: fc.nat(),
                            tasks: fc.nat(),
                            historyEntries: fc.nat()
                        })
                    }),
                    data: fc.oneof(
                        // Invalid data types
                        fc.record({
                            categories: fc.constantFrom(null, 'invalid', 123),
                            tasks: fc.constant([]),
                            taskHistory: fc.constant([]),
                            settings: fc.constant({})
                        }),
                        // Missing required fields in items
                        fc.record({
                            categories: fc.constant([{ name: 'Test' }]), // Missing id and createdAt
                            tasks: fc.constant([]),
                            taskHistory: fc.constant([]),
                            settings: fc.constant({})
                        }),
                        // Invalid field types in items
                        fc.record({
                            categories: fc.constant([{ id: 123, name: null, createdAt: 'invalid-date' }]),
                            tasks: fc.constant([]),
                            taskHistory: fc.constant([]),
                            settings: fc.constant({})
                        })
                    )
                })
            ),
            (invalidData) => {
                let dataToValidate;
                
                // Handle string inputs (invalid JSON)
                if (typeof invalidData === 'string') {
                    try {
                        dataToValidate = JSON.parse(invalidData);
                    } catch (error) {
                        // Should reject invalid JSON
                        const validation = dataValidationService.validateImportFile(null);
                        expect(validation.success).toBe(false);
                        expect(validation.errors.length).toBeGreaterThan(0);
                        return true;
                    }
                } else {
                    dataToValidate = invalidData;
                }

                // Validate the invalid data
                const validation = dataValidationService.validateImportFile(dataToValidate);

                // Should always reject invalid data
                expect(validation.success).toBe(false);
                expect(validation.errors).toBeDefined();
                expect(validation.errors.length).toBeGreaterThan(0);

                // Error messages should be descriptive
                for (const error of validation.errors) {
                    expect(typeof error).toBe('string');
                    expect(error.length).toBeGreaterThan(0);
                }

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 6: Required Field Validation
     * Feature: data-export-import, Property 6: Required Field Validation
     * Validates: Requirements 3.2
     */
    test('Property 6: Required Field Validation', () => {
        fc.assert(fc.property(
            fc.record({
                missingField: fc.constantFrom(
                    'metadata.version',
                    'metadata.exportDate', 
                    'metadata.applicationVersion',
                    'metadata.counts',
                    'metadata.dataIntegrityHash',
                    'data.categories',
                    'data.tasks',
                    'data.taskHistory',
                    'data.settings',
                    'category.id',
                    'category.name',
                    'category.createdAt',
                    'task.id',
                    'task.categoryId',
                    'task.description',
                    'task.type',
                    'task.completed',
                    'task.createdAt'
                )
            }),
            ({ missingField }) => {
                // Create a valid base structure
                const validData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: 1,
                            tasks: 1,
                            historyEntries: 0
                        }
                    },
                    data: {
                        categories: [{
                            id: 'cat-1',
                            name: 'Test Category',
                            createdAt: new Date().toISOString()
                        }],
                        tasks: [{
                            id: 'task-1',
                            categoryId: 'cat-1',
                            description: 'Test Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        }],
                        taskHistory: [],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0]
                        }
                    }
                };

                // Remove the specified field
                const invalidData = JSON.parse(JSON.stringify(validData));
                
                if (missingField.startsWith('metadata.')) {
                    const field = missingField.replace('metadata.', '');
                    delete invalidData.metadata[field];
                } else if (missingField.startsWith('data.')) {
                    const field = missingField.replace('data.', '');
                    delete invalidData.data[field];
                } else if (missingField.startsWith('category.')) {
                    const field = missingField.replace('category.', '');
                    delete invalidData.data.categories[0][field];
                } else if (missingField.startsWith('task.')) {
                    const field = missingField.replace('task.', '');
                    delete invalidData.data.tasks[0][field];
                }

                // Validate the data with missing field
                const validation = dataValidationService.validateImportFile(invalidData);

                // Should reject data with missing required fields
                expect(validation.success).toBe(false);
                expect(validation.errors.length).toBeGreaterThan(0);

                // Should specify which field is missing
                const errorText = validation.errors.join(' ').toLowerCase();
                const fieldName = missingField.split('.').pop();
                expect(errorText).toContain(fieldName.toLowerCase());

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 7: Data Type Validation
     * Feature: data-export-import, Property 7: Data Type Validation
     * Validates: Requirements 3.3
     */
    test('Property 7: Data Type Validation', () => {
        fc.assert(fc.property(
            fc.record({
                invalidType: fc.constantFrom(
                    'metadata.version.number',
                    'metadata.exportDate.number',
                    'metadata.counts.string',
                    'category.id.number',
                    'category.name.number',
                    'category.createdAt.number',
                    'task.id.number',
                    'task.categoryId.number',
                    'task.description.number',
                    'task.type.invalid',
                    'task.completed.string',
                    'task.createdAt.invalid',
                    'taskHistory.action.invalid'
                )
            }),
            ({ invalidType }) => {
                // Create a valid base structure
                const validData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: 1,
                            tasks: 1,
                            historyEntries: 1
                        }
                    },
                    data: {
                        categories: [{
                            id: 'cat-1',
                            name: 'Test Category',
                            createdAt: new Date().toISOString()
                        }],
                        tasks: [{
                            id: 'task-1',
                            categoryId: 'cat-1',
                            description: 'Test Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        }],
                        taskHistory: [{
                            id: 'hist-1',
                            taskId: 'task-1',
                            categoryId: 'cat-1',
                            taskDescription: 'Test Task',
                            categoryName: 'Test Category',
                            action: 'completed',
                            timestamp: new Date().toISOString()
                        }],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0]
                        }
                    }
                };

                // Introduce the specified type error
                const invalidData = JSON.parse(JSON.stringify(validData));
                
                switch (invalidType) {
                    case 'metadata.version.number':
                        invalidData.metadata.version = 123;
                        break;
                    case 'metadata.exportDate.number':
                        invalidData.metadata.exportDate = 123;
                        break;
                    case 'metadata.counts.string':
                        invalidData.metadata.counts = 'invalid';
                        break;
                    case 'category.id.number':
                        invalidData.data.categories[0].id = 123;
                        break;
                    case 'category.name.number':
                        invalidData.data.categories[0].name = 123;
                        break;
                    case 'category.createdAt.number':
                        invalidData.data.categories[0].createdAt = 123;
                        break;
                    case 'task.id.number':
                        invalidData.data.tasks[0].id = 123;
                        break;
                    case 'task.categoryId.number':
                        invalidData.data.tasks[0].categoryId = 123;
                        break;
                    case 'task.description.number':
                        invalidData.data.tasks[0].description = 123;
                        break;
                    case 'task.type.invalid':
                        invalidData.data.tasks[0].type = 'invalid-type';
                        break;
                    case 'task.completed.string':
                        invalidData.data.tasks[0].completed = 'true';
                        break;
                    case 'task.createdAt.invalid':
                        invalidData.data.tasks[0].createdAt = 'invalid-date';
                        break;
                    case 'taskHistory.action.invalid':
                        invalidData.data.taskHistory[0].action = 'invalid-action';
                        break;
                }

                // Validate the data with type errors
                const validation = dataValidationService.validateImportFile(invalidData);

                // Should reject data with invalid types
                expect(validation.success).toBe(false);
                expect(validation.errors.length).toBeGreaterThan(0);

                // Error messages should specify the type issue
                const errorText = validation.errors.join(' ').toLowerCase();
                expect(errorText).toMatch(/type|must be|invalid|unsupported|format/);

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 8: Referential Integrity Validation
     * Feature: data-export-import, Property 8: Referential Integrity Validation
     * Validates: Requirements 3.4
     */
    test('Property 8: Referential Integrity Validation', () => {
        fc.assert(fc.property(
            fc.record({
                brokenReference: fc.constantFrom(
                    'task.nonexistent.category',
                    'taskHistory.nonexistent.category',
                    'multiple.broken.references'
                )
            }),
            ({ brokenReference }) => {
                // Create base data with valid references
                const baseData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: 1,
                            tasks: 1,
                            historyEntries: 1
                        }
                    },
                    data: {
                        categories: [{
                            id: 'cat-1',
                            name: 'Test Category',
                            createdAt: new Date().toISOString()
                        }],
                        tasks: [{
                            id: 'task-1',
                            categoryId: 'cat-1',
                            description: 'Test Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        }],
                        taskHistory: [{
                            id: 'hist-1',
                            taskId: 'task-1',
                            categoryId: 'cat-1',
                            taskDescription: 'Test Task',
                            categoryName: 'Test Category',
                            action: 'completed',
                            timestamp: new Date().toISOString()
                        }],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0]
                        }
                    }
                };

                // Introduce referential integrity violations
                const invalidData = JSON.parse(JSON.stringify(baseData));
                
                switch (brokenReference) {
                    case 'task.nonexistent.category':
                        invalidData.data.tasks[0].categoryId = 'nonexistent-category';
                        break;
                    case 'taskHistory.nonexistent.category':
                        invalidData.data.taskHistory[0].categoryId = 'nonexistent-category';
                        break;
                    case 'multiple.broken.references':
                        invalidData.data.tasks[0].categoryId = 'nonexistent-category-1';
                        invalidData.data.taskHistory[0].categoryId = 'nonexistent-category-2';
                        break;
                }

                // Validate the data with broken references
                const validation = dataValidationService.validateImportFile(invalidData);

                // Should reject data with broken references
                expect(validation.success).toBe(false);
                expect(validation.errors.length).toBeGreaterThan(0);

                // Error messages should mention the broken references
                const errorText = validation.errors.join(' ').toLowerCase();
                expect(errorText).toMatch(/reference|non-existent|nonexistent/);

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 10: Failed Import Data Protection
     * Feature: data-export-import, Property 10: Failed Import Data Protection
     * Validates: Requirements 3.6
     */
    test('Property 10: Failed Import Data Protection', async () => {
        await fc.assert(fc.asyncProperty(appStateGenerator, async (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
            
            const taskHistory = taskIds.length > 0 ? 
                fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
            storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                passwordHash: 'original-password-hash',
                settings: appState.settings
            });

            // Capture original state before import attempt
            const originalCategories = storageService.loadCategories();
            const originalTasks = storageService.loadTasks();
            const originalTaskHistory = storageService.loadTaskHistory();
            const originalCompletionHistory = storageService.getCompletionHistory();
            const originalAppState = storageService.getAppState();

            // Create invalid import data that will fail validation
            const invalidImportData = {
                metadata: {
                    version: '2.0', // Unsupported version
                    exportDate: 'invalid-date',
                    applicationVersion: '1.0',
                    dataIntegrityHash: 'invalid-hash',
                    counts: {
                        categories: -1, // Invalid count
                        tasks: 'invalid',
                        historyEntries: null
                    }
                },
                data: {
                    categories: [{ name: 'Invalid Category' }], // Missing required fields
                    tasks: [{ description: 'Invalid Task' }], // Missing required fields
                    taskHistory: [],
                    settings: {}
                }
            };

            // Attempt import with invalid data (should fail)
            let importResult;
            try {
                importResult = await importService.importData(
                    new File([JSON.stringify(invalidImportData)], 'invalid.json', { type: 'application/json' }),
                    'replace'
                );
            } catch (error) {
                importResult = { success: false, errors: [error.message] };
            }

            // Import should fail
            expect(importResult.success).toBe(false);
            expect(importResult.errors.length).toBeGreaterThan(0);

            // Verify that original data is completely unchanged after failed import
            const finalCategories = storageService.loadCategories();
            const finalTasks = storageService.loadTasks();
            const finalTaskHistory = storageService.loadTaskHistory();
            const finalCompletionHistory = storageService.getCompletionHistory();
            const finalAppState = storageService.getAppState();

            // All data should be identical to original state
            expect(finalCategories).toEqual(originalCategories);
            expect(finalTasks).toEqual(originalTasks);
            expect(finalTaskHistory).toEqual(originalTaskHistory);
            expect(finalCompletionHistory).toEqual(originalCompletionHistory);
            expect(finalAppState).toEqual(originalAppState);

            // Specifically verify password hash is unchanged
            expect(finalAppState.passwordHash).toBe('original-password-hash');

            // Verify authentication state is unchanged
            expect(finalAppState.isAuthenticated).toBe(originalAppState.isAuthenticated);

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 11: Category Merge Preservation
     * Feature: data-export-import, Property 11: Category Merge Preservation
     * Validates: Requirements 4.3
     */
    test('Property 11: Category Merge Preservation', async () => {
        await fc.assert(fc.asyncProperty(
            fc.record({
                existingCategories: fc.array(categoryGenerator, { minLength: 1, maxLength: 5 }),
                importCategories: fc.array(categoryGenerator, { minLength: 1, maxLength: 5 })
            }),
            async ({ existingCategories, importCategories }) => {
                // Set up initial state with existing categories
                storageService.saveCategories(existingCategories);
                storageService.saveTasks([]);
                storageService.saveTaskHistory([]);
                storageService.saveCompletionHistory({});
                storageService.saveAppState({
                    lastResetDate: new Date().toISOString().split('T')[0],
                    isAuthenticated: true,
                    passwordHash: 'test-hash',
                    settings: { theme: 'light' }
                });

                // Create some duplicate categories (same name, different case)
                const duplicateCategories = existingCategories.slice(0, Math.min(2, existingCategories.length)).map(cat => ({
                    ...cat,
                    id: fc.sample(fc.uuid(), 1)[0], // Different ID
                    name: cat.name.toUpperCase(), // Same name but different case
                    createdAt: new Date().toISOString()
                }));

                // Mix import categories with some duplicates
                const mixedImportCategories = [...importCategories, ...duplicateCategories];

                // Create valid import data for merge
                const validImportData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: mixedImportCategories.length,
                            tasks: 0,
                            historyEntries: 0
                        }
                    },
                    data: {
                        categories: mixedImportCategories,
                        tasks: [],
                        taskHistory: [],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0],
                            theme: 'dark'
                        }
                    }
                };

                // Fix the data integrity hash
                validImportData.metadata.dataIntegrityHash = dataValidationService.generateIntegrityHash(validImportData.data);

                // Capture original categories before merge
                const originalCategories = storageService.loadCategories();
                const originalCategoryNames = originalCategories.map(cat => cat.name.toLowerCase());

                // Perform merge import
                const importResult = await importService.importData(
                    new File([JSON.stringify(validImportData)], 'valid.json', { type: 'application/json' }),
                    'merge'
                );

                // Import should succeed
                expect(importResult.success).toBe(true);

                // Get final categories after merge
                const finalCategories = storageService.loadCategories();

                // Verify all original categories are preserved
                for (const originalCategory of originalCategories) {
                    const preservedCategory = finalCategories.find(cat => cat.id === originalCategory.id);
                    expect(preservedCategory).toBeDefined();
                    expect(preservedCategory).toEqual(originalCategory);
                }

                // Verify no duplicate category names exist (case-insensitive)
                const finalCategoryNames = finalCategories.map(cat => cat.name.toLowerCase());
                const uniqueNames = new Set(finalCategoryNames);
                expect(finalCategoryNames.length).toBe(uniqueNames.size);

                // Verify existing categories take precedence over imported duplicates
                for (const originalName of originalCategoryNames) {
                    expect(finalCategoryNames).toContain(originalName);
                    
                    // Find the category with this name
                    const categoryWithName = finalCategories.find(cat => cat.name.toLowerCase() === originalName);
                    const originalCategoryWithName = originalCategories.find(cat => cat.name.toLowerCase() === originalName);
                    
                    // Should be the original category, not the imported one
                    expect(categoryWithName.id).toBe(originalCategoryWithName.id);
                    expect(categoryWithName.createdAt).toBe(originalCategoryWithName.createdAt);
                }

                // Verify new unique categories are added
                const newCategories = finalCategories.filter(cat => 
                    !originalCategories.some(orig => orig.id === cat.id)
                );
                
                // Each new category should have a unique name (case-insensitive)
                for (const newCategory of newCategories) {
                    const nameExists = originalCategoryNames.includes(newCategory.name.toLowerCase());
                    expect(nameExists).toBe(false);
                }

                // Verify total count is correct (original + unique new ones)
                const expectedUniqueImportNames = mixedImportCategories
                    .map(cat => cat.name.toLowerCase())
                    .filter(name => !originalCategoryNames.includes(name));
                const uniqueExpectedImportNames = [...new Set(expectedUniqueImportNames)];
                
                expect(finalCategories.length).toBe(originalCategories.length + uniqueExpectedImportNames.length);

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 12: Task Merge Deduplication
     * Feature: data-export-import, Property 12: Task Merge Deduplication
     * Validates: Requirements 4.4
     */
    test('Property 12: Task Merge Deduplication', async () => {
        await fc.assert(fc.asyncProperty(
            fc.record({
                categories: fc.array(categoryGenerator, { minLength: 1, maxLength: 2 }),
                existingTaskCount: fc.integer({ min: 1, max: 2 }),
                importTaskCount: fc.integer({ min: 1, max: 2 })
            }),
            async ({ categories, existingTaskCount, importTaskCount }) => {
                // Ensure categories have unique IDs and names to avoid conflicts
                const uniqueCategories = categories.map((cat, index) => ({
                    ...cat,
                    id: `cat-${index}-${Date.now()}`,
                    name: `Category-${index}-${Date.now()}`
                }));

                // Set up categories first
                storageService.saveCategories(uniqueCategories);
                const categoryIds = uniqueCategories.map(cat => cat.id);

                // Generate existing tasks based on categories
                const existingTasksData = fc.sample(taskGenerator(categoryIds), existingTaskCount);
                
                // Generate completely new import tasks (different descriptions)
                const importTasksData = fc.sample(taskGenerator(categoryIds), importTaskCount).map((task, index) => ({
                    ...task,
                    description: `Import Task ${index} - ${task.description}` // Make descriptions unique
                }));
                
                // Create one duplicate task (same description and category as first existing task)
                const duplicateTask = existingTasksData.length > 0 ? {
                    ...existingTasksData[0],
                    id: fc.sample(fc.uuid(), 1)[0], // Different ID
                    description: existingTasksData[0].description, // Same description
                    categoryId: existingTasksData[0].categoryId, // Same category
                    createdAt: new Date().toISOString(), // Different creation time
                    completed: !existingTasksData[0].completed // Different completion status
                } : null;

                // Mix import tasks with one duplicate
                const mixedImportTasks = duplicateTask ? [...importTasksData, duplicateTask] : importTasksData;

                // Set up initial state
                storageService.saveTasks(existingTasksData);
                storageService.saveTaskHistory([]);
                storageService.saveCompletionHistory({});
                storageService.saveAppState({
                    lastResetDate: new Date().toISOString().split('T')[0],
                    isAuthenticated: true,
                    passwordHash: 'test-hash',
                    settings: { theme: 'light' }
                });

                // Create valid import data for merge
                const validImportData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: uniqueCategories.length,
                            tasks: mixedImportTasks.length,
                            historyEntries: 0
                        }
                    },
                    data: {
                        categories: uniqueCategories,
                        tasks: mixedImportTasks,
                        taskHistory: [],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0],
                            theme: 'dark'
                        }
                    }
                };

                // Fix the data integrity hash
                validImportData.metadata.dataIntegrityHash = dataValidationService.generateIntegrityHash(validImportData.data);

                // Capture original tasks before merge
                const originalTasks = storageService.loadTasks();

                // Perform merge import
                const importResult = await importService.importData(
                    new File([JSON.stringify(validImportData)], 'valid.json', { type: 'application/json' }),
                    'merge'
                );

                // Import should succeed
                expect(importResult.success).toBe(true);

                // Get final tasks after merge
                const finalTasks = storageService.loadTasks();

                // Verify all original tasks are preserved (by ID)
                for (const originalTask of originalTasks) {
                    const preservedTask = finalTasks.find(task => task.id === originalTask.id);
                    expect(preservedTask).toBeDefined();
                    expect(preservedTask).toEqual(originalTask);
                }

                // Verify no duplicate tasks exist (same description + category, case-insensitive, trimmed)
                const taskKeys = new Map();
                for (const task of finalTasks) {
                    const key = `${task.description.toLowerCase().trim()}-${task.categoryId}`;
                    if (taskKeys.has(key)) {
                        // If duplicate found, the existing task should be preserved (original should win)
                        const existingTask = taskKeys.get(key);
                        const isOriginalTask = originalTasks.some(orig => orig.id === existingTask.id);
                        const isCurrentOriginal = originalTasks.some(orig => orig.id === task.id);
                        
                        // The original task should be the one that remains
                        if (isOriginalTask && !isCurrentOriginal) {
                            // Existing task is original, current is duplicate - this is correct
                            continue;
                        } else if (!isOriginalTask && isCurrentOriginal) {
                            // Current task is original, existing is duplicate - update map
                            taskKeys.set(key, task);
                        } else {
                            // Both are original or both are imports - this shouldn't happen with proper deduplication
                            fail(`Found duplicate tasks with key ${key}: ${JSON.stringify(existingTask)} and ${JSON.stringify(task)}`);
                        }
                    } else {
                        taskKeys.set(key, task);
                    }
                }

                // Verify that the number of unique task keys equals the number of final tasks
                expect(finalTasks.length).toBe(taskKeys.size);

                // Verify that original tasks take precedence over imported duplicates
                if (duplicateTask) {
                    const duplicateKey = `${duplicateTask.description.toLowerCase().trim()}-${duplicateTask.categoryId}`;
                    const taskWithDuplicateKey = finalTasks.find(task => 
                        `${task.description.toLowerCase().trim()}-${task.categoryId}` === duplicateKey
                    );
                    
                    // Should be the original task, not the imported duplicate
                    expect(taskWithDuplicateKey).toBeDefined();
                    expect(taskWithDuplicateKey.id).toBe(existingTasksData[0].id);
                    expect(taskWithDuplicateKey.createdAt).toBe(existingTasksData[0].createdAt);
                }

                // Verify that new unique tasks are added
                const newTasks = finalTasks.filter(task => 
                    !originalTasks.some(orig => orig.id === task.id)
                );
                
                // Each new task should have a unique key
                const newTaskKeys = newTasks.map(task => 
                    `${task.description.toLowerCase().trim()}-${task.categoryId}`
                );
                const originalTaskKeys = originalTasks.map(task => 
                    `${task.description.toLowerCase().trim()}-${task.categoryId}`
                );
                
                for (const newTaskKey of newTaskKeys) {
                    expect(originalTaskKeys).not.toContain(newTaskKey);
                }

                // Verify reasonable total count (original + unique new ones)
                expect(finalTasks.length).toBeGreaterThanOrEqual(originalTasks.length);
                expect(finalTasks.length).toBeLessThanOrEqual(originalTasks.length + importTasksData.length);

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 13: Password Preservation During Import
     * Feature: data-export-import, Property 13: Password Preservation During Import
     * Validates: Requirements 4.6
     */
    test('Property 13: Password Preservation During Import', async () => {
        await fc.assert(fc.asyncProperty(
            fc.record({
                originalPasswordHash: fc.string({ minLength: 8, maxLength: 64 }),
                importStrategy: fc.constantFrom('replace', 'merge'),
                appState: appStateGenerator
            }),
            async ({ originalPasswordHash, importStrategy, appState }) => {
                // Generate tasks based on categories
                const categoryIds = appState.categories.map(cat => cat.id);
                if (categoryIds.length === 0) return true; // Skip if no categories

                const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
                const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
                
                const taskHistory = taskIds.length > 0 ? 
                    fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

                // Set up initial state with original password
                storageService.saveCategories(appState.categories);
                storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
                storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
                storageService.saveCompletionHistory(appState.completionHistory);
                storageService.saveAppState({
                    lastResetDate: appState.settings.lastResetDate,
                    isAuthenticated: true,
                    passwordHash: originalPasswordHash, // Set original password hash
                    settings: appState.settings
                });

                // Create valid import data (note: export doesn't include password hash for security)
                const validImportData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: appState.categories.length,
                            tasks: Array.isArray(tasks) ? tasks.length : 1,
                            historyEntries: Array.isArray(taskHistory) ? taskHistory.length : (taskHistory ? 1 : 0)
                        }
                    },
                    data: {
                        categories: appState.categories,
                        tasks: Array.isArray(tasks) ? tasks : [tasks],
                        taskHistory: Array.isArray(taskHistory) ? taskHistory : [taskHistory],
                        settings: {
                            lastResetDate: appState.settings.lastResetDate,
                            theme: appState.settings.theme
                            // Note: passwordHash is intentionally excluded from export for security
                        }
                    }
                };

                // Fix the data integrity hash
                validImportData.metadata.dataIntegrityHash = dataValidationService.generateIntegrityHash(validImportData.data);

                // Capture original app state before import
                const originalAppState = storageService.getAppState();
                expect(originalAppState.passwordHash).toBe(originalPasswordHash);

                // Perform import with specified strategy
                const importResult = await importService.importData(
                    new File([JSON.stringify(validImportData)], 'valid.json', { type: 'application/json' }),
                    importStrategy
                );

                // Import should succeed
                expect(importResult.success).toBe(true);

                // Get final app state after import
                const finalAppState = storageService.getAppState();

                // Password hash should be preserved regardless of import strategy
                expect(finalAppState.passwordHash).toBe(originalPasswordHash);

                // Authentication state should also be preserved
                expect(finalAppState.isAuthenticated).toBe(originalAppState.isAuthenticated);

                // Other settings may change based on import, but password must remain
                if (importStrategy === 'replace') {
                    // In replace mode, settings may change but password is preserved
                    expect(finalAppState.settings.theme).toBe(appState.settings.theme);
                } else if (importStrategy === 'merge') {
                    // In merge mode, existing settings are preserved
                    expect(finalAppState.settings).toEqual(originalAppState.settings);
                }

                // Verify that even if import data contained a password hash, it would be ignored
                const importDataWithPassword = {
                    ...validImportData,
                    data: {
                        ...validImportData.data,
                        settings: {
                            ...validImportData.data.settings,
                            passwordHash: 'malicious-password-hash' // This should be ignored
                        }
                    }
                };

                // Fix integrity hash for modified data
                importDataWithPassword.metadata.dataIntegrityHash = dataValidationService.generateIntegrityHash(importDataWithPassword.data);

                // Reset to original state
                storageService.saveAppState({
                    lastResetDate: appState.settings.lastResetDate,
                    isAuthenticated: true,
                    passwordHash: originalPasswordHash,
                    settings: appState.settings
                });

                // Import with malicious password data
                const maliciousImportResult = await importService.importData(
                    new File([JSON.stringify(importDataWithPassword)], 'malicious.json', { type: 'application/json' }),
                    importStrategy
                );

                // Import should still succeed
                expect(maliciousImportResult.success).toBe(true);

                // Password should still be the original, not the malicious one
                const finalAppStateAfterMalicious = storageService.getAppState();
                expect(finalAppStateAfterMalicious.passwordHash).toBe(originalPasswordHash);
                expect(finalAppStateAfterMalicious.passwordHash).not.toBe('malicious-password-hash');

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 9: Version Compatibility Validation
     * Feature: data-export-import, Property 9: Version Compatibility Validation
     * Validates: Requirements 3.5
     */
    test('Property 9: Version Compatibility Validation', () => {
        fc.assert(fc.property(
            fc.record({
                incompatibleVersion: fc.oneof(
                    fc.constantFrom('2.0', '0.5', '1.1', '3.0', '0.9'),
                    fc.float({ min: 2.0, max: 10.0 }).map(v => v.toString()),
                    fc.integer({ min: 2, max: 100 }).map(v => v.toString()),
                    fc.constantFrom(null, undefined, 123, true, []),
                    fc.string({ minLength: 1, maxLength: 10 }).filter(s => !['1.0'].includes(s))
                )
            }),
            ({ incompatibleVersion }) => {
                // Create import data with incompatible version
                const incompatibleData = {
                    metadata: {
                        version: incompatibleVersion,
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: 1,
                            tasks: 1,
                            historyEntries: 0
                        }
                    },
                    data: {
                        categories: [{
                            id: 'cat-1',
                            name: 'Test Category',
                            createdAt: new Date().toISOString()
                        }],
                        tasks: [{
                            id: 'task-1',
                            categoryId: 'cat-1',
                            description: 'Test Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        }],
                        taskHistory: [],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0]
                        }
                    }
                };

                // Validate the data with incompatible version
                const validation = dataValidationService.validateImportFile(incompatibleData);

                // Should reject data with incompatible version
                expect(validation.success).toBe(false);
                expect(validation.errors.length).toBeGreaterThan(0);

                // Error messages should mention version compatibility OR other validation issues
                const errorText = validation.errors.join(' ').toLowerCase();
                
                // For null/undefined/non-string versions, we expect either version errors or basic structure errors
                if (incompatibleVersion === null || incompatibleVersion === undefined || typeof incompatibleVersion !== 'string') {
                    // These should fail on basic validation (missing field or wrong type)
                    expect(errorText).toMatch(/version|missing|field|type|integrity|corrupt/);
                } else if (typeof incompatibleVersion === 'string' && incompatibleVersion !== '1.0') {
                    // String versions that aren't '1.0' should fail on version compatibility
                    expect(errorText).toMatch(/version|unsupported|supported|compatibility/);
                    // Should specifically mention the supported versions
                    expect(errorText).toMatch(/1\.0/);
                } else {
                    // Non-string versions should fail on type validation or other structural issues
                    expect(errorText).toMatch(/version|type|must be|invalid|unsupported|integrity|corrupt/);
                }

                return true;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 15: Data Integrity Checksum Validation
     * Feature: data-export-import, Property 15: Data Integrity Checksum Validation
     * Validates: Requirements 5.4
     */
    test('Property 15: Data Integrity Checksum Validation', () => {
        fc.assert(fc.property(appStateGenerator, (appState) => {
            // Generate tasks based on categories
            const categoryIds = appState.categories.map(cat => cat.id);
            if (categoryIds.length === 0) return true; // Skip if no categories

            const tasks = fc.sample(taskGenerator(categoryIds), { numRuns: 1, size: 'small' })[0] || [];
            const taskIds = Array.isArray(tasks) ? tasks.map(task => task.id) : [tasks.id];
            
            const taskHistory = taskIds.length > 0 ? 
                fc.sample(taskHistoryGenerator(taskIds, categoryIds), { numRuns: 1, size: 'small' })[0] || [] : [];

            // Set up initial state
            storageService.saveCategories(appState.categories);
            storageService.saveTasks(Array.isArray(tasks) ? tasks : [tasks]);
            storageService.saveTaskHistory(Array.isArray(taskHistory) ? taskHistory : [taskHistory]);
            storageService.saveCompletionHistory(appState.completionHistory);
            storageService.saveAppState({
                lastResetDate: appState.settings.lastResetDate,
                isAuthenticated: true,
                settings: appState.settings
            });

            // Export data to get valid structure with correct hash
            const exportData = exportService.exportAllData();
            
            // Test 1: Valid hash should pass validation
            const validValidation = dataValidationService.validateImportFile(exportData);
            expect(validValidation.success).toBe(true);

            // Test 2: Corrupted data with original hash should fail validation
            const corruptedData = JSON.parse(JSON.stringify(exportData));
            
            // Introduce various types of corruption
            const corruptionType = fc.sample(fc.constantFrom(
                'modify-category-name',
                'modify-task-description', 
                'add-extra-category',
                'remove-task',
                'modify-settings',
                'change-task-completion',
                'modify-timestamps'
            ), 1)[0];

            switch (corruptionType) {
                case 'modify-category-name':
                    if (corruptedData.data.categories.length > 0) {
                        corruptedData.data.categories[0].name += ' CORRUPTED';
                    }
                    break;
                case 'modify-task-description':
                    if (corruptedData.data.tasks.length > 0) {
                        corruptedData.data.tasks[0].description += ' CORRUPTED';
                    }
                    break;
                case 'add-extra-category':
                    corruptedData.data.categories.push({
                        id: 'corrupted-cat',
                        name: 'Corrupted Category',
                        createdAt: new Date().toISOString()
                    });
                    break;
                case 'remove-task':
                    if (corruptedData.data.tasks.length > 0) {
                        corruptedData.data.tasks.pop();
                    }
                    break;
                case 'modify-settings':
                    corruptedData.data.settings.theme = corruptedData.data.settings.theme === 'light' ? 'dark' : 'light';
                    break;
                case 'change-task-completion':
                    if (corruptedData.data.tasks.length > 0) {
                        corruptedData.data.tasks[0].completed = !corruptedData.data.tasks[0].completed;
                    }
                    break;
                case 'modify-timestamps':
                    if (corruptedData.data.categories.length > 0) {
                        corruptedData.data.categories[0].createdAt = new Date(Date.now() + 1000).toISOString();
                    }
                    break;
            }

            // Keep the original hash (which is now incorrect due to corruption)
            const corruptedValidation = dataValidationService.validateImportFile(corruptedData);
            expect(corruptedValidation.success).toBe(false);
            expect(corruptedValidation.errors.length).toBeGreaterThan(0);

            // Error should mention data integrity or corruption
            const errorText = corruptedValidation.errors.join(' ').toLowerCase();
            expect(errorText).toMatch(/integrity|corrupt|modified|hash/);

            // Test 3: Modified hash with original data should fail validation
            const modifiedHashData = JSON.parse(JSON.stringify(exportData));
            modifiedHashData.metadata.dataIntegrityHash = 'invalid-hash-' + Math.random().toString(36);
            
            const modifiedHashValidation = dataValidationService.validateImportFile(modifiedHashData);
            expect(modifiedHashValidation.success).toBe(false);
            expect(modifiedHashValidation.errors.length).toBeGreaterThan(0);

            // Test 4: Verify that recalculating hash for corrupted data produces different hash
            const recalculatedHash = dataValidationService.generateIntegrityHash(corruptedData.data);
            expect(recalculatedHash).not.toBe(exportData.metadata.dataIntegrityHash);

            // Test 5: Verify that fixing the hash for corrupted data makes it pass validation
            corruptedData.metadata.dataIntegrityHash = recalculatedHash;
            const fixedCorruptedValidation = dataValidationService.validateImportFile(corruptedData);
            expect(fixedCorruptedValidation.success).toBe(true);

            return true;
        }), { numRuns: 100 });
    });

    /**
     * Property 16: Duplicate ID Validation
     * Feature: data-export-import, Property 16: Duplicate ID Validation
     * Validates: Requirements 3.7
     */
    test('Property 16: Duplicate ID Validation', () => {
        fc.assert(fc.property(
            fc.record({
                duplicateType: fc.constantFrom(
                    'duplicate-category-ids',
                    'duplicate-task-ids',
                    'duplicate-history-ids',
                    'multiple-duplicate-types'
                )
            }),
            ({ duplicateType }) => {
                // Create base valid data
                const baseData = {
                    metadata: {
                        version: '1.0',
                        exportDate: new Date().toISOString(),
                        applicationVersion: '1.0',
                        dataIntegrityHash: 'test-hash',
                        counts: {
                            categories: 2,
                            tasks: 2,
                            historyEntries: 2
                        }
                    },
                    data: {
                        categories: [
                            {
                                id: 'cat-1',
                                name: 'Category 1',
                                createdAt: new Date().toISOString()
                            },
                            {
                                id: 'cat-2',
                                name: 'Category 2',
                                createdAt: new Date().toISOString()
                            }
                        ],
                        tasks: [
                            {
                                id: 'task-1',
                                categoryId: 'cat-1',
                                description: 'Task 1',
                                type: 'daily',
                                completed: false,
                                createdAt: new Date().toISOString(),
                                completedAt: null
                            },
                            {
                                id: 'task-2',
                                categoryId: 'cat-2',
                                description: 'Task 2',
                                type: 'temporary',
                                completed: true,
                                createdAt: new Date().toISOString(),
                                completedAt: new Date().toISOString()
                            }
                        ],
                        taskHistory: [
                            {
                                id: 'hist-1',
                                taskId: 'task-1',
                                categoryId: 'cat-1',
                                taskDescription: 'Task 1',
                                categoryName: 'Category 1',
                                action: 'completed',
                                timestamp: new Date().toISOString()
                            },
                            {
                                id: 'hist-2',
                                taskId: 'task-2',
                                categoryId: 'cat-2',
                                taskDescription: 'Task 2',
                                categoryName: 'Category 2',
                                action: 'completed',
                                timestamp: new Date().toISOString()
                            }
                        ],
                        settings: {
                            lastResetDate: new Date().toISOString().split('T')[0],
                            theme: 'light'
                        }
                    }
                };

                // Introduce duplicate IDs based on the type
                const invalidData = JSON.parse(JSON.stringify(baseData));
                
                switch (duplicateType) {
                    case 'duplicate-category-ids':
                        // Add a third category with same ID as first (don't modify existing references)
                        invalidData.data.categories.push({
                            id: invalidData.data.categories[0].id, // Duplicate ID
                            name: 'Duplicate Category',
                            createdAt: new Date().toISOString()
                        });
                        invalidData.metadata.counts.categories = 3;
                        break;
                    case 'duplicate-task-ids':
                        // Add a third task with same ID as first
                        invalidData.data.tasks.push({
                            id: invalidData.data.tasks[0].id, // Duplicate ID
                            categoryId: 'cat-1',
                            description: 'Duplicate Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        });
                        invalidData.metadata.counts.tasks = 3;
                        break;
                    case 'duplicate-history-ids':
                        // Add a third history item with same ID as first
                        invalidData.data.taskHistory.push({
                            id: invalidData.data.taskHistory[0].id, // Duplicate ID
                            taskId: 'task-1',
                            categoryId: 'cat-1',
                            taskDescription: 'Task 1',
                            categoryName: 'Category 1',
                            action: 'uncompleted',
                            timestamp: new Date().toISOString()
                        });
                        invalidData.metadata.counts.historyEntries = 3;
                        break;
                    case 'multiple-duplicate-types':
                        // Add duplicates in multiple types
                        invalidData.data.categories.push({
                            id: invalidData.data.categories[0].id,
                            name: 'Duplicate Category',
                            createdAt: new Date().toISOString()
                        });
                        invalidData.data.tasks.push({
                            id: invalidData.data.tasks[0].id,
                            categoryId: 'cat-1',
                            description: 'Duplicate Task',
                            type: 'daily',
                            completed: false,
                            createdAt: new Date().toISOString(),
                            completedAt: null
                        });
                        invalidData.metadata.counts.categories = 3;
                        invalidData.metadata.counts.tasks = 3;
                        break;
                }

                // Validate the data with duplicate IDs
                const validation = dataValidationService.validateImportFile(invalidData);

                // Should reject data with duplicate IDs
                expect(validation.success).toBe(false);
                expect(validation.errors.length).toBeGreaterThan(0);

                // Error messages should mention duplicate IDs
                const errorText = validation.errors.join(' ').toLowerCase();
                expect(errorText).toMatch(/duplicate.*id/);

                // Should specify which type of duplicate was found
                if (duplicateType.includes('category')) {
                    expect(errorText).toMatch(/category.*id/);
                }
                if (duplicateType.includes('task')) {
                    expect(errorText).toMatch(/task.*id/);
                }
                if (duplicateType.includes('history')) {
                    expect(errorText).toMatch(/history.*id/);
                }

                return true;
            }
        ), { numRuns: 100 });
    });
});