/**
 * Integration tests for the complete application
 * Tests complete user workflows, authentication flow, and data persistence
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
const AuthView = require('../js/views/AuthView.js');
const CategoryView = require('../js/views/CategoryView.js');
const TaskView = require('../js/views/TaskView.js');
const SummaryView = require('../js/views/SummaryView.js');
const HistoryView = require('../js/views/HistoryView.js');
const ExportImportView = require('../js/views/ExportImportView.js');
const AuthController = require('../js/controllers/AuthController.js');
const CategoryController = require('../js/controllers/CategoryController.js');
const TaskController = require('../js/controllers/TaskController.js');
const HistoryController = require('../js/controllers/HistoryController.js');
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
global.AuthView = AuthView;
global.CategoryView = CategoryView;
global.TaskView = TaskView;
global.SummaryView = SummaryView;
global.HistoryView = HistoryView;
global.ExportImportView = ExportImportView;
global.AuthController = AuthController;
global.CategoryController = CategoryController;
global.TaskController = TaskController;
global.HistoryController = HistoryController;
global.ExportImportController = ExportImportController;
global.AppController = AppController;

describe('Application Integration Tests', () => {
    let storageService;
    let appController;
    
    beforeEach(() => {
        // Reset DOM
        document.body.innerHTML = `
            <div id="login-section" class="login-container">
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
            <div id="main-app" class="main-container" style="display: none;">
                <header class="app-header">
                    <h1>Task Manager</h1>
                    <button id="logout-btn" class="logout-btn">Logout</button>
                </header>
                <main class="app-main">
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
                    <section id="export-import-view" class="export-import-view" style="display: none;">
                        <h2>Data Backup & Restore</h2>
                    </section>
                </main>
            </div>
        `;
        
        // Initialize fresh storage service
        storageService = new StorageService();
        
        // Clear any existing data
        localStorage.clear();
        jest.clearAllMocks();
    });

    describe('Complete User Workflows', () => {
        test('Complete task management workflow: create category, add tasks, toggle completion', async () => {
            // Initialize application
            appController = new AppController(storageService);
            
            // Simulate successful authentication
            const authEvent = new CustomEvent('auth:success');
            document.dispatchEvent(authEvent);
            
            // Wait for initialization
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify main app is initialized
            expect(appController.getStatus().isInitialized).toBe(true);
            
            // Create a category
            const categoryName = 'Work Tasks';
            const category = Category.create(categoryName);
            expect(category).toBeTruthy();
            expect(category.name).toBe(categoryName);
            
            // Create daily and temporary tasks
            const dailyTask = Task.create(
                'Daily standup meeting',
                category.id,
                'daily'
            );
            
            const tempTask = Task.create(
                'Complete project proposal',
                category.id,
                'temporary'
            );
            
            expect(dailyTask.type).toBe('daily');
            expect(tempTask.type).toBe('temporary');
            expect(dailyTask.completed).toBe(false);
            expect(tempTask.completed).toBe(false);
            
            // Toggle task completion
            dailyTask.toggle();
            expect(dailyTask.completed).toBe(true);
            expect(dailyTask.completedAt).toBeTruthy();
            
            // Verify tasks are associated with category
            const categoryTasks = Task.getByCategory(category.id);
            expect(categoryTasks).toHaveLength(2);
            expect(categoryTasks.some(t => t.id === dailyTask.id)).toBe(true);
            expect(categoryTasks.some(t => t.id === tempTask.id)).toBe(true);
            
            // Delete category should cascade delete tasks
            Category.deleteById(category.id);
            const remainingTasks = Task.getByCategory(category.id);
            expect(remainingTasks).toHaveLength(0);
        });

        test('Daily task reset workflow', async () => {
            // Initialize application
            appController = new AppController(storageService);
            
            // Create category and daily task
            const category = Category.create('Daily Habits');
            const dailyTask = Task.create(
                'Morning exercise',
                category.id,
                'daily'
            );
            
            // Complete the task
            dailyTask.toggle();
            expect(dailyTask.completed).toBe(true);
            
            // Simulate daily reset
            const dailyResetService = new DailyResetService(storageService);
            const resetCount = dailyResetService.forceReset();
            
            expect(resetCount).toBeGreaterThan(0);
            
            // Verify task is reset
            const resetTask = Task.findById(dailyTask.id);
            expect(resetTask.completed).toBe(false);
            expect(resetTask.completedAt).toBeNull();
        });

        test('Category management workflow with task associations', () => {
            // Create multiple categories
            const workCategory = Category.create('Work');
            const personalCategory = Category.create('Personal');
            
            // Add tasks to each category
            const workTask = Task.create(
                'Review code',
                workCategory.id,
                'daily'
            );
            
            const personalTask = Task.create(
                'Buy groceries',
                personalCategory.id,
                'temporary'
            );
            
            // Verify task-category associations
            expect(Task.getByCategory(workCategory.id)).toHaveLength(1);
            expect(Task.getByCategory(personalCategory.id)).toHaveLength(1);
            
            // Update category name
            workCategory.update({ name: 'Work Projects' });
            const updatedCategory = Category.findById(workCategory.id);
            expect(updatedCategory.name).toBe('Work Projects');
            
            // Delete category with tasks
            Category.deleteById(workCategory.id);
            expect(Category.findById(workCategory.id)).toBeNull();
            expect(Task.getByCategory(workCategory.id)).toHaveLength(0);
            
            // Verify other category unaffected
            expect(Category.findById(personalCategory.id)).toBeTruthy();
            expect(Task.getByCategory(personalCategory.id)).toHaveLength(1);
        });
    });

    describe('Authentication to Task Management Flow', () => {
        test('Complete authentication flow from login to task management', async () => {
            // Initialize application (starts with login screen)
            appController = new AppController(storageService);
            
            // Verify login screen is shown initially
            const loginSection = document.getElementById('login-section');
            const mainApp = document.getElementById('main-app');
            expect(loginSection.style.display).not.toBe('none');
            expect(mainApp.style.display).toBe('none');
            
            // Simulate login attempt with correct password
            const loginEvent = new CustomEvent('auth:login', {
                detail: { password: 'admin' }
            });
            document.dispatchEvent(loginEvent);
            
            // Wait for authentication processing
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify authentication success
            expect(appController.getStatus().isAuthenticated).toBe(true);
            expect(appController.getStatus().isInitialized).toBe(true);
            
            // Verify main app is accessible
            expect(document.getElementById('categories-list')).toBeTruthy();
            expect(document.getElementById('tasks-list')).toBeTruthy();
            expect(document.getElementById('summary-content')).toBeTruthy();
            
            // Test task management functionality after authentication
            const category = Category.create('Test Category');
            const task = Task.create(
                'Test task after login',
                category.id,
                'daily'
            );
            
            expect(category).toBeTruthy();
            expect(task).toBeTruthy();
            expect(Task.getByCategory(category.id)).toHaveLength(1);
        });

        test('Authentication failure handling', async () => {
            // Initialize application
            appController = new AppController(storageService);
            
            // Simulate login attempt with incorrect password
            const loginEvent = new CustomEvent('auth:login', {
                detail: { password: 'wrongpassword' }
            });
            document.dispatchEvent(loginEvent);
            
            // Wait for authentication processing
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify authentication failed
            expect(appController.getStatus().isAuthenticated).toBe(false);
            expect(appController.getStatus().isInitialized).toBe(false);
            
            // Verify still on login screen
            const loginSection = document.getElementById('login-section');
            const mainApp = document.getElementById('main-app');
            expect(loginSection.style.display).not.toBe('none');
            expect(mainApp.style.display).toBe('none');
        });

        test('Logout flow returns to authentication', async () => {
            // Initialize and authenticate
            appController = new AppController(storageService);
            
            // Directly authenticate through the auth controller
            appController.authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify authenticated state
            expect(appController.getStatus().isAuthenticated).toBe(true);
            expect(appController.getStatus().isInitialized).toBe(true);
            
            // Create some data
            const category = Category.create('Test Category');
            const task = Task.create(
                'Test task',
                category.id,
                'daily'
            );
            
            // Simulate logout
            const logoutEvent = new CustomEvent('auth:logout');
            document.dispatchEvent(logoutEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify logout state
            expect(appController.getStatus().isAuthenticated).toBe(false);
            expect(appController.getStatus().isInitialized).toBe(false);
            
            // Verify data persists (should still be in storage)
            expect(Category.findById(category.id)).toBeTruthy();
            expect(Task.findById(task.id)).toBeTruthy();
        });

        test('Session timeout and re-authentication', async () => {
            // Initialize and authenticate
            appController = new AppController(storageService);
            
            // Directly authenticate through the auth controller
            appController.authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify authenticated
            expect(appController.getStatus().isAuthenticated).toBe(true);
            
            // Simulate session timeout by triggering logout
            const logoutEvent = new CustomEvent('auth:logout');
            document.dispatchEvent(logoutEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify logged out
            expect(appController.getStatus().isAuthenticated).toBe(false);
            
            // Re-authenticate
            appController.authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify re-authenticated
            expect(appController.getStatus().isAuthenticated).toBe(true);
            expect(appController.getStatus().isInitialized).toBe(true);
        });
    });

    describe('Data Persistence Across App Restarts', () => {
        test('Data persists and restores correctly across app restarts', () => {
            // First app session - create data
            let firstAppController = new AppController(storageService);
            
            // Simulate authentication
            const authEvent = new CustomEvent('auth:success');
            document.dispatchEvent(authEvent);
            
            // Create test data
            const category1 = Category.create('Work Tasks');
            const category2 = Category.create('Personal Tasks');
            
            const task1 = Task.create(
                'Complete project',
                category1.id,
                'daily'
            );
            
            const task2 = Task.create(
                'Buy groceries',
                category2.id,
                'temporary'
            );
            
            // Complete one task
            task1.toggle();
            
            // Verify data exists
            expect(Category.getAll()).toHaveLength(2);
            expect(Task.getAll()).toHaveLength(2);
            expect(task1.completed).toBe(true);
            
            // Simulate app restart by creating new instances
            const newStorageService = new StorageService();
            let secondAppController = new AppController(newStorageService);
            
            // Verify data persisted
            const restoredCategories = Category.getAll();
            const restoredTasks = Task.getAll();
            
            expect(restoredCategories).toHaveLength(2);
            expect(restoredTasks).toHaveLength(2);
            
            // Verify specific data integrity
            const restoredCategory1 = Category.findById(category1.id);
            const restoredTask1 = Task.findById(task1.id);
            
            expect(restoredCategory1.name).toBe('Work Tasks');
            expect(restoredTask1.description).toBe('Complete project');
            expect(restoredTask1.completed).toBe(true);
            expect(restoredTask1.type).toBe('daily');
        });

        test('App state persistence across restarts', () => {
            // First session
            let firstAppController = new AppController(storageService);
            
            // Set up app state (but don't override lastResetDate as it gets set by daily reset)
            const appState = storageService.getAppState();
            appState.settings = {
                passwordHash: CryptoUtils.hashPassword('testpass'),
                theme: 'dark'
            };
            storageService.saveAppState(appState);
            
            // Simulate restart
            const newStorageService = new StorageService();
            let secondAppController = new AppController(newStorageService);
            
            // Verify app state restored
            const restoredState = newStorageService.getAppState();
            expect(restoredState.settings.theme).toBe('dark');
            expect(CryptoUtils.verifyPassword('testpass', restoredState.settings.passwordHash)).toBe(true);
            // Don't check lastResetDate as it gets updated by daily reset service
        });

        test('Data integrity validation on app restart', () => {
            // Create data with potential integrity issues
            const category = Category.create('Test Category');
            const validTask = Task.create(
                'Valid task',
                category.id,
                'daily'
            );
            
            // Manually create orphaned task (task without valid category)
            const orphanedTask = {
                id: 'orphaned-task-id',
                categoryId: 'non-existent-category-id',
                description: 'Orphaned task',
                type: 'temporary',
                completed: false,
                createdAt: new Date().toISOString(),
                completedAt: null
            };
            
            // Add orphaned task directly to storage using the storage service
            const tasks = Task.getAll();
            tasks.push(orphanedTask);
            storageService.saveTasks(tasks);
            
            // Verify orphaned task exists before restart
            expect(Task.getAll()).toHaveLength(2);
            
            // Simulate app restart with data integrity validation
            const newStorageService = new StorageService();
            let newAppController = new AppController(newStorageService);
            
            // Trigger startup checks which should clean up orphaned tasks
            newAppController.performStartupChecks();
            
            // Verify orphaned task was cleaned up
            const cleanedTasks = Task.getAll();
            expect(cleanedTasks).toHaveLength(1);
            expect(cleanedTasks[0].id).toBe(validTask.id);
            
            // Verify valid data remains intact
            expect(Category.findById(category.id)).toBeTruthy();
            expect(Task.findById(validTask.id)).toBeTruthy();
        });

        test('Storage error handling during app restart', () => {
            // Mock storage failure
            const originalGetItem = localStorage.getItem;
            localStorage.getItem = jest.fn().mockImplementation((key) => {
                if (key === 'categories') {
                    throw new Error('Storage read error');
                }
                return originalGetItem.call(localStorage, key);
            });
            
            // Attempt to initialize app with storage error
            expect(() => {
                const newStorageService = new StorageService();
                const newAppController = new AppController(newStorageService);
            }).not.toThrow();
            
            // Restore original localStorage
            localStorage.getItem = originalGetItem;
        });

        test('Daily reset persistence across app restarts', () => {
            // Create daily tasks
            const category = Category.create('Daily Habits');
            const dailyTask1 = Task.create(
                'Morning exercise',
                category.id,
                'daily'
            );
            const dailyTask2 = Task.create(
                'Read for 30 minutes',
                category.id,
                'daily'
            );
            
            // Complete tasks
            dailyTask1.toggle();
            dailyTask2.toggle();
            
            // Set last reset date to yesterday
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const appState = storageService.getAppState();
            appState.lastResetDate = yesterday.toISOString().split('T')[0];
            storageService.saveAppState(appState);
            
            // Simulate app restart (should trigger daily reset)
            const newStorageService = new StorageService();
            const dailyResetService = new DailyResetService(newStorageService);
            const resetPerformed = dailyResetService.checkAndPerformDailyReset();
            
            // Verify reset was performed
            expect(resetPerformed).toBe(true);
            
            // Verify tasks were reset
            const resetTask1 = Task.findById(dailyTask1.id);
            const resetTask2 = Task.findById(dailyTask2.id);
            
            expect(resetTask1.completed).toBe(false);
            expect(resetTask2.completed).toBe(false);
            expect(resetTask1.completedAt).toBeNull();
            expect(resetTask2.completedAt).toBeNull();
        });
    });

    describe('Application Structure Integration', () => {
        test('All application files can be loaded without syntax errors', () => {
            // This test verifies that all files have valid syntax and can be loaded
            expect(() => {
                require('../js/utils/crypto.js');
                require('../js/models/Category.js');
                require('../js/models/Task.js');
                require('../js/services/StorageService.js');
                require('../js/services/DailyResetService.js');
                require('../js/views/AuthView.js');
                require('../js/views/CategoryView.js');
                require('../js/views/TaskView.js');
                require('../js/views/SummaryView.js');
                require('../js/controllers/AuthController.js');
                require('../js/controllers/CategoryController.js');
                require('../js/controllers/TaskController.js');
                require('../js/controllers/AppController.js');
                require('../js/app.js');
            }).not.toThrow();
        });

        test('HTML structure contains required elements', () => {
            // Verify all required elements exist
            expect(document.getElementById('login-section')).toBeTruthy();
            expect(document.getElementById('main-app')).toBeTruthy();
            expect(document.getElementById('categories-list')).toBeTruthy();
            expect(document.getElementById('tasks-list')).toBeTruthy();
            expect(document.getElementById('summary-content')).toBeTruthy();
            expect(document.getElementById('password')).toBeTruthy();
            expect(document.getElementById('logout-btn')).toBeTruthy();
        });

        test('Application components are properly wired together', async () => {
            // Initialize full application
            appController = new AppController(storageService);
            
            // Simulate authentication
            const authEvent = new CustomEvent('auth:success');
            document.dispatchEvent(authEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify all components are initialized
            expect(appController.getStatus().isInitialized).toBe(true);
            expect(appController.categoryController).toBeTruthy();
            expect(appController.taskController).toBeTruthy();
            expect(appController.summaryView).toBeTruthy();
            
            // Test cross-component communication
            const category = Category.create('Integration Test');
            const task = Task.create(
                'Test cross-component communication',
                category.id,
                'daily'
            );
            
            // Verify data flows between components
            expect(Category.getAll()).toContainEqual(category);
            expect(Task.getByCategory(category.id)).toContainEqual(task);
        });

        test('Error handling integration across components', () => {
            // Test that errors in one component don't crash the entire app
            appController = new AppController(storageService);
            
            // Simulate various error conditions
            expect(() => {
                // Invalid category creation
                Category.create('');
            }).toThrow();
            
            expect(() => {
                // Invalid task creation
                Task.create({
                    categoryId: 'non-existent-id',
                    description: '',
                    type: 'invalid-type'
                });
            }).toThrow();
            
            // Verify app continues to function after errors
            const validCategory = Category.create('Valid Category');
            expect(validCategory).toBeTruthy();
        });
    });
});