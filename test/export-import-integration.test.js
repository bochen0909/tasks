/**
 * Export/Import Integration Tests
 * Tests complete export/import workflows, error handling, and UI interactions
 */

// Import required modules
const CryptoUtils = require('../js/utils/crypto.js');
const Category = require('../js/models/Category.js');
const Task = require('../js/models/Task.js');
const TaskHistory = require('../js/models/TaskHistory.js');
const StorageService = require('../js/services/StorageService.js');
const DailyResetService = require('../js/services/DailyResetService.js');
const ExportService = require('../js/services/ExportService.js');
const ImportService = require('../js/services/ImportService.js');
const DataValidationService = require('../js/services/DataValidationService.js');
const ExportImportView = require('../js/views/ExportImportView.js');
const ExportImportController = require('../js/controllers/ExportImportController.js');
const AppController = require('../js/controllers/AppController.js');

// Make classes available globally for the application code
global.CryptoUtils = CryptoUtils;
global.Category = Category;
global.Task = Task;
global.TaskHistory = TaskHistory;
global.StorageService = StorageService;
global.DailyResetService = DailyResetService;
global.ExportService = ExportService;
global.ImportService = ImportService;
global.DataValidationService = DataValidationService;
global.ExportImportView = ExportImportView;
global.ExportImportController = ExportImportController;
global.AppController = AppController;

describe('Export/Import Integration Tests', () => {
    let storageService;
    let exportService;
    let importService;
    let dataValidationService;
    let exportImportController;
    let appController;
    
    beforeEach(() => {
        // Reset DOM
        document.body.innerHTML = `
            <div id="login-section" class="login-container" style="display: none;">
                <div class="login-form">
                    <h1>Task Manager</h1>
                    <form id="login-form">
                        <div class="form-group">
                            <label for="password">Password:</label>
                            <input type="password" id="password" name="password" required>
                        </div>
                        <button type="submit">Login</button>
                        <div id="login-error" class="error-message" style="display: none;"></div>
                    </form>
                </div>
            </div>
            <div id="main-app" class="main-container">
                <header class="app-header">
                    <h1>Task Manager</h1>
                    <nav class="app-nav">
                        <button id="view-tasks-btn" class="nav-btn active">Tasks</button>
                        <button id="view-history-btn" class="nav-btn">History</button>
                        <button id="view-export-import-btn" class="nav-btn">Backup</button>
                        <button id="change-password-btn" class="nav-btn">Change Password</button>
                    </nav>
                    <button id="logout-btn" class="logout-btn">Logout</button>
                </header>
                <main class="app-main">
                    <div id="tasks-container" class="tasks-view">
                        <section id="categories-section" class="categories-container">
                            <h2>Categories</h2>
                            <div id="categories-list"></div>
                            <div class="add-category">
                                <input type="text" id="new-category-input" placeholder="New category name">
                                <button id="add-category-btn">Add Category</button>
                            </div>
                        </section>
                        <section id="tasks-section" class="tasks-container">
                            <h2>Tasks</h2>
                            <div id="tasks-list"></div>
                        </section>
                        <section id="summary-section" class="summary-container">
                            <h2>Progress Summary</h2>
                            <div id="summary-content"></div>
                        </section>
                    </div>
                    <div id="export-import-view" class="export-import-view" style="display: none;">
                        <!-- Export/Import UI will be dynamically created by ExportImportView -->
                    </div>
                </main>
            </div>
        `;
        
        // Initialize services
        storageService = new StorageService();
        exportService = new ExportService(storageService);
        dataValidationService = new DataValidationService();
        importService = new ImportService(storageService, dataValidationService);
        
        // Clear any existing data
        localStorage.clear();
        jest.clearAllMocks();
        
        // Mock URL.createObjectURL and URL.revokeObjectURL for file download tests
        global.URL.createObjectURL = jest.fn(() => 'mock-blob-url');
        global.URL.revokeObjectURL = jest.fn();
        
        // Mock Blob constructor
        global.Blob = jest.fn().mockImplementation((content, options) => ({
            size: content[0].length,
            type: options?.type || 'application/json'
        }));
        
        // Mock FileReader for import tests
        global.FileReader = jest.fn().mockImplementation(() => ({
            readAsText: jest.fn(),
            onload: null,
            onerror: null,
            onabort: null,
            result: null,
            error: null,
            abort: jest.fn() // Add abort method
        }));
    });

    afterEach(() => {
        // Clean up mocks
        jest.restoreAllMocks();
    });

    describe('Complete Export Workflow', () => {
        test('End-to-end export workflow with sample data', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create sample data
            const workCategory = Category.create('Work Tasks');
            const personalCategory = Category.create('Personal Tasks');
            
            const dailyTask = Task.create('Daily standup', workCategory.id, 'daily');
            const tempTask = Task.create('Buy groceries', personalCategory.id, 'temporary');
            
            // Complete one task to create history
            dailyTask.toggle();
            
            // Initialize controller
            exportImportController = new ExportImportController(storageService);
            
            // Test export workflow
            await exportImportController.handleExportData();
            
            // Verify export was successful
            expect(global.URL.createObjectURL).toHaveBeenCalled();
            expect(global.Blob).toHaveBeenCalledWith(
                expect.arrayContaining([expect.stringContaining('"categories"')]),
                { type: 'application/json' }
            );
            
            // Verify export data structure
            const exportData = exportService.exportAllData();
            expect(exportData).toHaveProperty('metadata');
            expect(exportData).toHaveProperty('data');
            expect(exportData.metadata).toHaveProperty('version');
            expect(exportData.metadata).toHaveProperty('exportDate');
            expect(exportData.metadata).toHaveProperty('counts');
            expect(exportData.data).toHaveProperty('categories');
            expect(exportData.data).toHaveProperty('tasks');
            expect(exportData.data).toHaveProperty('taskHistory');
            expect(exportData.data).toHaveProperty('settings');
            
            // Verify data counts
            expect(exportData.metadata.counts.categories).toBe(2);
            expect(exportData.metadata.counts.tasks).toBe(2);
            expect(exportData.metadata.counts.historyEntries).toBeGreaterThan(0);
            
            // Verify data content
            expect(exportData.data.categories).toHaveLength(2);
            expect(exportData.data.tasks).toHaveLength(2);
            expect(exportData.data.categories.some(c => c.name === 'Work Tasks')).toBe(true);
            expect(exportData.data.tasks.some(t => t.description === 'Daily standup')).toBe(true);
        });

        test('Export with empty data', async () => {
            // Set up authenticated state with no data
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Test export with no data
            await exportImportController.handleExportData();
            
            // Verify export was successful even with empty data
            expect(global.URL.createObjectURL).toHaveBeenCalled();
            
            const exportData = exportService.exportAllData();
            expect(exportData.metadata.counts.categories).toBe(0);
            expect(exportData.metadata.counts.tasks).toBe(0);
            expect(exportData.data.categories).toHaveLength(0);
            expect(exportData.data.tasks).toHaveLength(0);
        });

        test('Export error handling - authentication required', async () => {
            // Set up unauthenticated state
            const appState = {
                isAuthenticated: false,
                passwordHash: null,
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock view error handling
            exportImportController.view.showError = jest.fn();
            
            // Test export without authentication
            await exportImportController.handleExportData();
            
            // Verify error was handled
            expect(exportImportController.view.showError).toHaveBeenCalledWith(
                expect.stringContaining('Authentication required')
            );
            expect(global.URL.createObjectURL).not.toHaveBeenCalled();
        });

        test('Export error handling - storage not available', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock storage availability check to fail
            exportImportController.checkStorageAvailability = jest.fn().mockReturnValue(false);
            exportImportController.view.showError = jest.fn();
            
            // Test export with storage unavailable
            await exportImportController.handleExportData();
            
            // Verify error was handled
            expect(exportImportController.view.showError).toHaveBeenCalledWith(
                expect.stringContaining('Storage not available')
            );
            expect(global.URL.createObjectURL).not.toHaveBeenCalled();
        });
    });

    describe('Complete Import Workflow', () => {
        test('Import service validation and parsing', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create valid import data
            const importData = {
                metadata: {
                    version: '1.0',
                    exportDate: new Date().toISOString(),
                    applicationVersion: '1.0',
                    counts: { categories: 1, tasks: 1, historyEntries: 0 },
                    dataIntegrityHash: ''
                },
                data: {
                    categories: [{
                        id: 'import-category-id',
                        name: 'Imported Category',
                        createdAt: new Date().toISOString()
                    }],
                    tasks: [{
                        id: 'import-task-id',
                        categoryId: 'import-category-id',
                        description: 'Imported Task',
                        type: 'temporary',
                        completed: false,
                        createdAt: new Date().toISOString(),
                        completedAt: null
                    }],
                    taskHistory: [],
                    settings: {
                        lastResetDate: new Date().toISOString().split('T')[0],
                        theme: 'dark'
                    }
                }
            };
            
            // Generate correct integrity hash
            importData.metadata.dataIntegrityHash = dataValidationService.generateIntegrityHash(importData.data);
            
            // Test JSON parsing
            const jsonString = JSON.stringify(importData);
            const parsedData = importService.parseJSON(jsonString);
            expect(parsedData).toEqual(importData);
            
            // Test validation
            const validation = dataValidationService.validateImportFile(importData);
            expect(validation.success).toBe(true);
            expect(validation.errors).toHaveLength(0);
        });

        test('Import data replacement workflow', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create existing data
            const existingCategory = Category.create('Existing Category');
            const existingTask = Task.create('Existing Task', existingCategory.id, 'daily');
            
            // Create import data
            const importData = {
                categories: [{
                    id: 'import-category-id',
                    name: 'Imported Category',
                    createdAt: new Date().toISOString()
                }],
                tasks: [{
                    id: 'import-task-id',
                    categoryId: 'import-category-id',
                    description: 'Imported Task',
                    type: 'temporary',
                    completed: false,
                    createdAt: new Date().toISOString(),
                    completedAt: null
                }],
                taskHistory: [],
                settings: {
                    lastResetDate: new Date().toISOString().split('T')[0],
                    theme: 'dark'
                }
            };
            
            // Test replace data functionality
            const result = await importService.replaceData(importData);
            expect(result.success).toBe(true);
            
            // Verify data was replaced
            const categories = Category.getAll();
            const tasks = Task.getAll();
            
            expect(categories).toHaveLength(1);
            expect(tasks).toHaveLength(1);
            expect(categories[0].name).toBe('Imported Category');
            expect(tasks[0].description).toBe('Imported Task');
            
            // Verify password was preserved
            const newAppState = storageService.getAppState();
            expect(CryptoUtils.verifyPassword('admin', newAppState.passwordHash)).toBe(true);
        });

        test('Import data merge workflow', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create existing data
            const existingCategory = Category.create('Existing Category');
            const existingTask = Task.create('Existing Task', existingCategory.id, 'daily');
            
            // Create import data with different content
            const importData = {
                categories: [{
                    id: 'import-category-id',
                    name: 'Imported Category',
                    createdAt: new Date().toISOString()
                }],
                tasks: [{
                    id: 'import-task-id',
                    categoryId: 'import-category-id',
                    description: 'Imported Task',
                    type: 'temporary',
                    completed: false,
                    createdAt: new Date().toISOString(),
                    completedAt: null
                }],
                taskHistory: [],
                settings: {
                    lastResetDate: new Date().toISOString().split('T')[0],
                    theme: 'dark'
                }
            };
            
            // Test merge data functionality
            const result = await importService.mergeData(importData);
            expect(result.success).toBe(true);
            
            // Verify data was merged
            const categories = Category.getAll();
            const tasks = Task.getAll();
            
            expect(categories).toHaveLength(2); // Existing + imported
            expect(tasks).toHaveLength(2); // Existing + imported
            
            // Verify existing data was preserved
            expect(Category.findById(existingCategory.id)).toBeTruthy();
            expect(Task.findById(existingTask.id)).toBeTruthy();
            
            // Verify imported data was added
            expect(categories.some(c => c.name === 'Imported Category')).toBe(true);
            expect(tasks.some(t => t.description === 'Imported Task')).toBe(true);
        });

        test('Import validation error handling', () => {
            // Create invalid import data (missing required fields)
            const invalidImportData = {
                metadata: {
                    version: '1.0'
                    // Missing required fields
                },
                data: {
                    categories: [],
                    tasks: []
                    // Missing required fields
                }
            };
            
            // Test validation
            const validation = dataValidationService.validateImportFile(invalidImportData);
            expect(validation.success).toBe(false);
            expect(validation.errors.length).toBeGreaterThan(0);
            expect(validation.errors.some(e => e.includes('missing required field'))).toBe(true);
        });

        test('Import authentication error handling', async () => {
            // Set up unauthenticated state
            const appState = {
                isAuthenticated: false,
                passwordHash: null,
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock view error handling
            exportImportController.view.showError = jest.fn();
            exportImportController.view.clearFileInput = jest.fn();
            
            // Test file selection without authentication
            await exportImportController.handleFileSelected({
                name: 'test-backup.json',
                type: 'application/json',
                size: 1000
            });
            
            // Verify authentication error was handled
            expect(exportImportController.view.showError).toHaveBeenCalledWith(
                expect.stringContaining('Authentication required')
            );
            expect(exportImportController.view.clearFileInput).toHaveBeenCalled();
        });
    });

    describe('Export-Import Round Trip Tests', () => {
        test('Export then import data integrity', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create comprehensive test data
            const workCategory = Category.create('Work Tasks');
            const personalCategory = Category.create('Personal Tasks');
            
            const dailyTask1 = Task.create('Daily standup', workCategory.id, 'daily');
            const dailyTask2 = Task.create('Exercise', personalCategory.id, 'daily');
            const tempTask1 = Task.create('Buy groceries', personalCategory.id, 'temporary');
            
            // Complete some tasks to create history
            dailyTask1.toggle();
            tempTask1.toggle();
            
            // Store original data for comparison
            const originalCategories = Category.getAll();
            const originalTasks = Task.getAll();
            
            // Export data
            const exportData = exportService.exportAllData();
            
            // Verify export structure
            expect(exportData).toHaveProperty('metadata');
            expect(exportData).toHaveProperty('data');
            expect(exportData.data.categories).toHaveLength(2);
            expect(exportData.data.tasks).toHaveLength(3);
            
            // Clear all data to simulate fresh start
            localStorage.clear();
            
            // Re-initialize services after clearing storage
            storageService = new StorageService();
            importService = new ImportService(storageService, dataValidationService);
            
            // Set up authenticated state again
            storageService.saveAppState(appState);
            
            // Import the exported data using replace strategy
            const result = await importService.replaceData(exportData.data);
            expect(result.success).toBe(true);
            
            // Verify all data was restored correctly
            const restoredCategories = Category.getAll();
            const restoredTasks = Task.getAll();
            
            expect(restoredCategories).toHaveLength(originalCategories.length);
            expect(restoredTasks).toHaveLength(originalTasks.length);
            
            // Verify specific data integrity
            expect(restoredCategories.some(c => c.name === 'Work Tasks')).toBe(true);
            expect(restoredCategories.some(c => c.name === 'Personal Tasks')).toBe(true);
            expect(restoredTasks.some(t => t.description === 'Daily standup')).toBe(true);
            expect(restoredTasks.some(t => t.description === 'Buy groceries')).toBe(true);
            
            // Verify task completion states were preserved
            const restoredDailyTask1 = restoredTasks.find(t => t.description === 'Daily standup');
            const restoredTempTask1 = restoredTasks.find(t => t.description === 'Buy groceries');
            
            expect(restoredDailyTask1.completed).toBe(true);
            expect(restoredTempTask1.completed).toBe(true);
            
            // Verify password was preserved
            const finalAppState = storageService.getAppState();
            expect(CryptoUtils.verifyPassword('admin', finalAppState.passwordHash)).toBe(true);
        });

        test('Merge import preserves existing data', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            // Create initial data
            const category1 = Category.create('Category 1');
            const task1 = Task.create('Task 1', category1.id, 'daily');
            
            // Export initial data
            const exportData = exportService.exportAllData();
            
            // Modify data after export
            const category2 = Category.create('Category 2');
            const task2 = Task.create('Task 2', category2.id, 'temporary');
            
            // Verify we now have 2 categories and 2 tasks
            expect(Category.getAll()).toHaveLength(2);
            expect(Task.getAll()).toHaveLength(2);
            
            // Import original data with merge strategy
            const result = await importService.mergeData(exportData.data);
            expect(result.success).toBe(true);
            
            // Verify merge preserved both original and new data
            const finalCategories = Category.getAll();
            const finalTasks = Task.getAll();
            
            expect(finalCategories).toHaveLength(2); // Both categories preserved
            expect(finalTasks).toHaveLength(2); // Both tasks preserved
            expect(finalCategories.some(c => c.name === 'Category 1')).toBe(true);
            expect(finalCategories.some(c => c.name === 'Category 2')).toBe(true);
        });
    });

    describe('Error Recovery and UI Interaction Tests', () => {
        test('UI state management during export/import operations', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock view methods to track UI state changes
            exportImportController.view.showProgress = jest.fn();
            exportImportController.view.hideProgress = jest.fn();
            exportImportController.view.disableControls = jest.fn();
            exportImportController.view.enableControls = jest.fn();
            exportImportController.view.showExportSuccess = jest.fn();
            
            // Test export UI flow
            await exportImportController.handleExportData();
            
            // Verify UI state changes during export
            expect(exportImportController.view.showProgress).toHaveBeenCalledWith('Collecting data...', 10);
            expect(exportImportController.view.showProgress).toHaveBeenCalledWith('Generating export file...', 50);
            expect(exportImportController.view.showProgress).toHaveBeenCalledWith('Preparing download...', 80);
            expect(exportImportController.view.showProgress).toHaveBeenCalledWith('Export complete!', 100);
            expect(exportImportController.view.disableControls).toHaveBeenCalled();
            
            // Wait for async completion
            await new Promise(resolve => setTimeout(resolve, 1100));
            
            expect(exportImportController.view.hideProgress).toHaveBeenCalled();
            expect(exportImportController.view.enableControls).toHaveBeenCalled();
            expect(exportImportController.view.showExportSuccess).toHaveBeenCalled();
        });

        test('Import cancellation workflow', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock view methods
            exportImportController.view.clearFileInput = jest.fn();
            exportImportController.view.hideProgress = jest.fn();
            exportImportController.view.enableControls = jest.fn();
            
            // Set up import state
            exportImportController.currentImportFile = { name: 'test.json' };
            exportImportController.currentImportPreview = { success: true };
            
            // Test import cancellation
            exportImportController.handleImportCancelled();
            
            // Verify cleanup
            expect(exportImportController.currentImportFile).toBeNull();
            expect(exportImportController.currentImportPreview).toBeNull();
            expect(exportImportController.view.clearFileInput).toHaveBeenCalled();
            expect(exportImportController.view.hideProgress).toHaveBeenCalled();
            expect(exportImportController.view.enableControls).toHaveBeenCalled();
        });

        test('Storage quota error handling', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock view methods
            exportImportController.view.showError = jest.fn();
            exportImportController.view.hideProgress = jest.fn();
            exportImportController.view.enableControls = jest.fn();
            
            // Test storage quota error handling
            exportImportController.handleStorageQuotaError('export');
            
            // Verify error handling
            expect(exportImportController.view.showError).toHaveBeenCalledWith(
                expect.stringContaining('Storage quota exceeded during export')
            );
            expect(exportImportController.view.hideProgress).toHaveBeenCalled();
            expect(exportImportController.view.enableControls).toHaveBeenCalled();
        });

        test('Application refresh after successful import', async () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock document event dispatching
            const mockDispatchEvent = jest.fn();
            document.dispatchEvent = mockDispatchEvent;
            
            // Test application refresh trigger
            exportImportController.triggerApplicationRefresh();
            
            // Verify events were dispatched
            expect(mockDispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'data:imported',
                    detail: expect.objectContaining({
                        source: 'export-import-controller'
                    })
                })
            );
            
            expect(mockDispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'app:refresh',
                    detail: expect.objectContaining({
                        reason: 'data-import'
                    })
                })
            );
        });

        test('Controller status reporting', () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Test status reporting
            const status = exportImportController.getStatus();
            
            expect(status).toHaveProperty('isAuthenticated', true);
            expect(status).toHaveProperty('hasCurrentImportFile', false);
            expect(status).toHaveProperty('hasCurrentImportPreview', false);
            expect(status).toHaveProperty('exportStats');
            expect(status).toHaveProperty('storageUsage');
            expect(status).toHaveProperty('services');
            expect(status.services).toHaveProperty('exportService', true);
            expect(status.services).toHaveProperty('importService', true);
            expect(status.services).toHaveProperty('dataValidationService', true);
            expect(status.services).toHaveProperty('storageService', true);
        });
    });

    describe('Integration with Application Controller', () => {
        test('Export/Import services are properly initialized', () => {
            // Initialize services
            const testStorageService = new StorageService();
            const testExportService = new ExportService(testStorageService);
            const testDataValidationService = new DataValidationService();
            const testImportService = new ImportService(testStorageService, testDataValidationService);
            const testExportImportController = new ExportImportController(testStorageService);
            
            // Verify services are properly initialized
            expect(testExportService).toBeInstanceOf(ExportService);
            expect(testImportService).toBeInstanceOf(ImportService);
            expect(testDataValidationService).toBeInstanceOf(DataValidationService);
            expect(testExportImportController).toBeInstanceOf(ExportImportController);
            
            // Verify controller has all required services
            expect(testExportImportController.exportService).toBeTruthy();
            expect(testExportImportController.importService).toBeTruthy();
            expect(testExportImportController.dataValidationService).toBeTruthy();
            expect(testExportImportController.storageService).toBeTruthy();
        });

        test('Data import triggers application refresh events', () => {
            // Set up authenticated state
            const appState = {
                isAuthenticated: true,
                passwordHash: CryptoUtils.hashPassword('admin'),
                lastResetDate: new Date().toISOString().split('T')[0],
                settings: { theme: 'light' }
            };
            storageService.saveAppState(appState);
            
            exportImportController = new ExportImportController(storageService);
            
            // Mock document event dispatching
            const mockDispatchEvent = jest.fn();
            document.dispatchEvent = mockDispatchEvent;
            
            // Test application refresh trigger
            exportImportController.triggerApplicationRefresh();
            
            // Verify events were dispatched
            expect(mockDispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'data:imported',
                    detail: expect.objectContaining({
                        source: 'export-import-controller'
                    })
                })
            );
            
            expect(mockDispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'app:refresh',
                    detail: expect.objectContaining({
                        reason: 'data-import'
                    })
                })
            );
        });
    });
});