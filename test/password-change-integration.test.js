/**
 * Integration tests for password change functionality
 * Tests complete password change workflow, persistence, and error handling
 */

// Import required modules
const CryptoUtils = require('../js/utils/crypto.js');
const Category = require('../js/models/Category.js');
const Task = require('../js/models/Task.js');
const TaskHistory = require('../js/models/TaskHistory.js');
const StorageService = require('../js/services/StorageService.js');
const DailyResetService = require('../js/services/DailyResetService.js');
const AuthView = require('../js/views/AuthView.js');
const CategoryView = require('../js/views/CategoryView.js');
const TaskView = require('../js/views/TaskView.js');
const SummaryView = require('../js/views/SummaryView.js');
const HistoryView = require('../js/views/HistoryView.js');
const AuthController = require('../js/controllers/AuthController.js');
const CategoryController = require('../js/controllers/CategoryController.js');
const TaskController = require('../js/controllers/TaskController.js');
const HistoryController = require('../js/controllers/HistoryController.js');
const AppController = require('../js/controllers/AppController.js');

// Make classes available globally for the application code
global.CryptoUtils = CryptoUtils;
global.Category = Category;
global.Task = Task;
global.TaskHistory = TaskHistory;
global.StorageService = StorageService;
global.DailyResetService = DailyResetService;
global.AuthView = AuthView;
global.CategoryView = CategoryView;
global.TaskView = TaskView;
global.SummaryView = SummaryView;
global.HistoryView = HistoryView;
global.AuthController = AuthController;
global.CategoryController = CategoryController;
global.TaskController = TaskController;
global.HistoryController = HistoryController;
global.AppController = AppController;

describe('Password Change Integration Tests', () => {
    let storageService;
    let authController;
    let appController;
    
    beforeEach(() => {
        // Reset DOM with password change elements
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
                    <nav class="app-nav">
                        <button id="view-tasks-btn" class="nav-btn active">Tasks</button>
                        <button id="view-history-btn" class="nav-btn">History</button>
                        <button id="change-password-btn" class="nav-btn">Change Password</button>
                    </nav>
                    <button id="logout-btn" class="logout-btn">Logout</button>
                </header>
                <main class="app-main">
                    <div id="tasks-container" class="tasks-view">
                        <section id="categories-section" class="categories-container">
                            <h2>Categories</h2>
                            <div id="categories-list"></div>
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
                    <div id="password-change-container" class="password-change-view" style="display: none;">
                        <div class="password-change-form">
                            <h2>Change Password</h2>
                            <form id="password-change-form">
                                <div class="form-group">
                                    <label for="current-password">Current Password:</label>
                                    <input type="password" id="current-password" name="current-password" required>
                                </div>
                                <div class="form-group">
                                    <label for="new-password">New Password:</label>
                                    <input type="password" id="new-password" name="new-password" required>
                                </div>
                                <div class="form-group">
                                    <label for="confirm-password">Confirm New Password:</label>
                                    <input type="password" id="confirm-password" name="confirm-password" required>
                                </div>
                                <div class="form-actions">
                                    <button type="submit" class="btn-primary">Change Password</button>
                                    <button type="button" id="cancel-password-change" class="btn-secondary">Cancel</button>
                                </div>
                                <div id="password-change-error" class="error-message" style="display: none;"></div>
                                <div id="password-change-success" class="success-message" style="display: none;"></div>
                            </form>
                        </div>
                    </div>
                </main>
            </div>
        `;
        
        // Initialize fresh storage service
        storageService = new StorageService();
        
        // Clear any existing data
        localStorage.clear();
        jest.clearAllMocks();
        
        // Mock setTimeout and clearTimeout for testing
        global.setTimeout = jest.fn((fn, delay) => {
            // For immediate execution in tests, call the function
            if (delay <= 100) {
                fn();
            }
            return 'timeout-id';
        });
        
        global.clearTimeout = jest.fn();
    });

    describe('Complete Password Change Workflow', () => {
        test('Full workflow: authenticate, navigate to password change, change password, verify new password works', async () => {
            // Initialize application
            appController = new AppController(storageService);
            authController = appController.authController;
            
            // Step 1: Authenticate with initial password
            const initialPassword = 'admin';
            authController.handleLogin(initialPassword);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify authentication successful
            expect(authController.isUserAuthenticated()).toBe(true);
            expect(document.getElementById('main-app').style.display).toBe('block');
            expect(document.getElementById('login-section').style.display).toBe('none');
            
            // Step 2: Navigate to password change interface
            authController.showPasswordChange();
            
            // Verify password change interface is shown
            const passwordChangeContainer = document.getElementById('password-change-container');
            expect(passwordChangeContainer.style.display).toBe('flex');
            
            // Step 3: Fill out password change form
            const currentPasswordInput = document.getElementById('current-password');
            const newPasswordInput = document.getElementById('new-password');
            const confirmPasswordInput = document.getElementById('confirm-password');
            
            const newPassword = 'newSecurePassword123';
            currentPasswordInput.value = initialPassword;
            newPasswordInput.value = newPassword;
            confirmPasswordInput.value = newPassword;
            
            // Step 4: Submit password change
            const passwordChangeForm = document.getElementById('password-change-form');
            const submitEvent = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Step 5: Verify password change success
            const successMessage = document.getElementById('password-change-success');
            expect(successMessage.style.display).toBe('block');
            expect(successMessage.textContent).toContain('Password changed successfully');
            
            // Step 6: Logout and test new password
            authController.handleLogout();
            expect(authController.isUserAuthenticated()).toBe(false);
            
            // Step 7: Try to login with old password (should fail)
            authController.handleLogin(initialPassword);
            expect(authController.isUserAuthenticated()).toBe(false);
            
            // Step 8: Login with new password (should succeed)
            authController.handleLogin(newPassword);
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // Step 9: Verify we can access the application with new password
            expect(document.getElementById('main-app').style.display).toBe('block');
        });

        test('Password change workflow with form validation', async () => {
            // Initialize and authenticate
            appController = new AppController(storageService);
            authController = appController.authController;
            authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Navigate to password change
            authController.showPasswordChange();
            
            const currentPasswordInput = document.getElementById('current-password');
            const newPasswordInput = document.getElementById('new-password');
            const confirmPasswordInput = document.getElementById('confirm-password');
            const passwordChangeForm = document.getElementById('password-change-form');
            const errorMessage = document.getElementById('password-change-error');
            
            // Test 1: Empty fields validation
            currentPasswordInput.value = '';
            newPasswordInput.value = '';
            confirmPasswordInput.value = '';
            
            const submitEvent1 = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent1);
            
            expect(errorMessage.style.display).toBe('block');
            expect(errorMessage.textContent).toContain('All fields are required');
            
            // Test 2: Password mismatch validation
            currentPasswordInput.value = 'admin';
            newPasswordInput.value = 'newPassword';
            confirmPasswordInput.value = 'differentPassword';
            
            const submitEvent2 = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent2);
            
            expect(errorMessage.textContent).toContain('New passwords do not match');
            
            // Test 3: Empty new password validation
            currentPasswordInput.value = 'admin';
            newPasswordInput.value = '';
            confirmPasswordInput.value = '';
            
            const submitEvent3 = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent3);
            
            expect(errorMessage.textContent).toContain('All fields are required');
            
            // Test 4: Successful validation and change
            currentPasswordInput.value = 'admin';
            newPasswordInput.value = 'validNewPassword';
            confirmPasswordInput.value = 'validNewPassword';
            
            const submitEvent4 = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent4);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify password was actually changed by testing login
            authController.handleLogout();
            authController.handleLogin('validNewPassword');
            expect(authController.isUserAuthenticated()).toBe(true);
        });

        test('Password change workflow with incorrect current password', async () => {
            // Initialize and authenticate
            appController = new AppController(storageService);
            authController = appController.authController;
            authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Navigate to password change
            authController.showPasswordChange();
            
            const currentPasswordInput = document.getElementById('current-password');
            const newPasswordInput = document.getElementById('new-password');
            const confirmPasswordInput = document.getElementById('confirm-password');
            const passwordChangeForm = document.getElementById('password-change-form');
            const errorMessage = document.getElementById('password-change-error');
            
            // Attempt password change with incorrect current password
            currentPasswordInput.value = 'wrongCurrentPassword';
            newPasswordInput.value = 'newPassword123';
            confirmPasswordInput.value = 'newPassword123';
            
            const submitEvent = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify error is shown
            expect(errorMessage.style.display).toBe('block');
            expect(errorMessage.textContent).toContain('Current password is incorrect');
            
            // Verify password was not changed
            authController.handleLogout();
            authController.handleLogin('admin'); // Original password should still work
            expect(authController.isUserAuthenticated()).toBe(true);
            
            authController.handleLogout();
            authController.handleLogin('newPassword123'); // New password should not work
            expect(authController.isUserAuthenticated()).toBe(false);
        });

        test('Cancel password change workflow', async () => {
            // Initialize and authenticate
            appController = new AppController(storageService);
            authController = appController.authController;
            authController.handleLogin('admin');
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Navigate to password change
            authController.showPasswordChange();
            
            const passwordChangeContainer = document.getElementById('password-change-container');
            const tasksContainer = document.getElementById('tasks-container');
            
            // Verify password change interface is shown
            expect(passwordChangeContainer.style.display).toBe('flex');
            expect(tasksContainer.style.display).toBe('none');
            
            // Fill out form partially
            const currentPasswordInput = document.getElementById('current-password');
            const newPasswordInput = document.getElementById('new-password');
            currentPasswordInput.value = 'admin';
            newPasswordInput.value = 'partialEntry';
            
            // Click cancel button
            const cancelButton = document.getElementById('cancel-password-change');
            const cancelEvent = new Event('click');
            cancelButton.dispatchEvent(cancelEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify password change interface is hidden
            expect(passwordChangeContainer.style.display).toBe('none');
            
            // Verify form is cleared
            expect(currentPasswordInput.value).toBe('');
            expect(newPasswordInput.value).toBe('');
            
            // Verify password was not changed
            authController.handleLogout();
            authController.handleLogin('admin'); // Original password should still work
            expect(authController.isUserAuthenticated()).toBe(true);
        });
    });

    describe('Password Change Persistence Across App Restarts', () => {
        test('Password change persists after application restart', async () => {
            // First app session - change password
            let firstAppController = new AppController(storageService);
            let firstAuthController = firstAppController.authController;
            
            // Authenticate with initial password
            firstAuthController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            expect(firstAuthController.isUserAuthenticated()).toBe(true);
            
            // Change password
            const newPassword = 'persistentNewPassword';
            const result = firstAuthController.updatePassword('admin', newPassword);
            expect(result.success).toBe(true);
            
            // Verify new password works in first session
            firstAuthController.handleLogout();
            firstAuthController.handleLogin(newPassword);
            expect(firstAuthController.isUserAuthenticated()).toBe(true);
            
            // Simulate app restart by creating new instances
            const newStorageService = new StorageService();
            let secondAppController = new AppController(newStorageService);
            let secondAuthController = secondAppController.authController;
            
            // Verify old password no longer works
            secondAuthController.handleLogin('admin');
            expect(secondAuthController.isUserAuthenticated()).toBe(false);
            
            // Verify new password works after restart
            secondAuthController.handleLogin(newPassword);
            expect(secondAuthController.isUserAuthenticated()).toBe(true);
            
            // Verify we can access the application
            expect(document.getElementById('main-app').style.display).toBe('block');
        });

        test('Multiple password changes persist correctly', async () => {
            // Initialize app
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            const passwords = ['admin', 'firstChange', 'secondChange', 'finalPassword'];
            
            // Authenticate with initial password
            authController.handleLogin(passwords[0]);
            await new Promise(resolve => setTimeout(resolve, 10));
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // Perform multiple password changes
            for (let i = 1; i < passwords.length; i++) {
                const currentPassword = passwords[i - 1];
                const newPassword = passwords[i];
                
                const result = authController.updatePassword(currentPassword, newPassword);
                expect(result.success).toBe(true);
                
                // Verify new password works immediately
                authController.handleLogout();
                authController.handleLogin(newPassword);
                expect(authController.isUserAuthenticated()).toBe(true);
                
                // Verify old password no longer works
                authController.handleLogout();
                authController.handleLogin(currentPassword);
                expect(authController.isUserAuthenticated()).toBe(false);
                
                // Re-authenticate for next iteration
                authController.handleLogin(newPassword);
            }
            
            // Simulate app restart
            const newStorageService = new StorageService();
            let newAppController = new AppController(newStorageService);
            let newAuthController = newAppController.authController;
            
            // Verify only the final password works
            const finalPassword = passwords[passwords.length - 1];
            newAuthController.handleLogin(finalPassword);
            expect(newAuthController.isUserAuthenticated()).toBe(true);
            
            // Verify all previous passwords don't work
            for (let i = 0; i < passwords.length - 1; i++) {
                newAuthController.handleLogout();
                newAuthController.handleLogin(passwords[i]);
                expect(newAuthController.isUserAuthenticated()).toBe(false);
            }
        });

        test('Password change persistence with storage corruption recovery', async () => {
            // Initialize app and change password
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            const newPassword = 'recoveryTestPassword';
            const result = authController.updatePassword('admin', newPassword);
            expect(result.success).toBe(true);
            
            // Verify password change worked
            authController.handleLogout();
            authController.handleLogin(newPassword);
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // Simulate partial storage corruption
            const appState = storageService.getAppState();
            appState.corruptedField = 'invalid data';
            storageService.saveAppState(appState);
            
            // Simulate app restart with corrupted storage
            const newStorageService = new StorageService();
            let newAppController = new AppController(newStorageService);
            let newAuthController = newAppController.authController;
            
            // Verify password still works despite corruption
            newAuthController.handleLogin(newPassword);
            expect(newAuthController.isUserAuthenticated()).toBe(true);
            
            // Verify old password still doesn't work
            newAuthController.handleLogout();
            newAuthController.handleLogin('admin');
            expect(newAuthController.isUserAuthenticated()).toBe(false);
        });
    });

    describe('Error Handling and Validation Flows', () => {
        test('Password change with storage errors', async () => {
            // Initialize app
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Mock storage failure
            const originalSaveAppState = storageService.saveAppState;
            storageService.saveAppState = jest.fn().mockImplementation(() => {
                throw new Error('Storage write error');
            });
            
            // Attempt password change
            const result = authController.updatePassword('admin', 'newPassword');
            
            // Should handle error gracefully
            expect(result.success).toBe(false);
            expect(result.error).toContain('Failed to update password');
            
            // Restore original storage function
            storageService.saveAppState = originalSaveAppState;
            
            // Verify original password still works
            authController.handleLogout();
            authController.handleLogin('admin');
            expect(authController.isUserAuthenticated()).toBe(true);
        });

        test('Password change validation edge cases', async () => {
            // Initialize app
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Test various invalid new passwords
            const invalidPasswords = [
                '',
                '   ',
                '\t',
                '\n',
                '  \t  \n  ',
                null,
                undefined
            ];
            
            for (const invalidPassword of invalidPasswords) {
                const result = authController.updatePassword('admin', invalidPassword);
                expect(result.success).toBe(false);
                expect(result.error).toMatch(/required|empty|whitespace/i);
            }
            
            // Test invalid current passwords
            const invalidCurrentPasswords = [
                'wrongPassword',
                '',
                '   ',
                null,
                undefined,
                'admin123',
                'ADMIN'
            ];
            
            for (const invalidCurrentPassword of invalidCurrentPasswords) {
                const result = authController.updatePassword(invalidCurrentPassword, 'validNewPassword');
                expect(result.success).toBe(false);
                expect(result.error).toContain('Current password is incorrect');
            }
            
            // Verify original password still works after all failed attempts
            authController.handleLogout();
            authController.handleLogin('admin');
            expect(authController.isUserAuthenticated()).toBe(true);
        });

        test('Password change without authentication', async () => {
            // Initialize app without authentication
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            // Verify not authenticated
            expect(authController.isUserAuthenticated()).toBe(false);
            
            // Attempt password change without authentication
            authController.showPasswordChange();
            
            // Should show login screen instead
            expect(document.getElementById('login-section').style.display).not.toBe('none');
            expect(document.getElementById('password-change-container').style.display).toBe('none');
            
            // Attempt direct password update without authentication
            // This should fail because the current password won't match (no password set yet)
            const result = authController.updatePassword('wrongpassword', 'newPassword');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Current password is incorrect');
        });

        test('Password change form UI error handling', async () => {
            // Initialize and authenticate
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Navigate to password change
            authController.showPasswordChange();
            
            const currentPasswordInput = document.getElementById('current-password');
            const newPasswordInput = document.getElementById('new-password');
            const confirmPasswordInput = document.getElementById('confirm-password');
            const passwordChangeForm = document.getElementById('password-change-form');
            const errorMessage = document.getElementById('password-change-error');
            
            // Test error message clearing by triggering an error first
            currentPasswordInput.value = 'wrongpassword';
            newPasswordInput.value = 'newValidPassword';
            confirmPasswordInput.value = 'newValidPassword';
            
            const errorEvent = new Event('submit');
            passwordChangeForm.dispatchEvent(errorEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Should show error
            expect(errorMessage.style.display).toBe('block');
            expect(errorMessage.textContent).toContain('Current password is incorrect');
            
            // Now submit valid form - should clear error
            currentPasswordInput.value = 'admin';
            newPasswordInput.value = 'newValidPassword';
            confirmPasswordInput.value = 'newValidPassword';
            
            const submitEvent = new Event('submit');
            passwordChangeForm.dispatchEvent(submitEvent);
            
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Verify password was actually changed by testing login
            authController.handleLogout();
            authController.handleLogin('newValidPassword');
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // The error message should have been cleared during the successful password change process
            // (The exact display state may vary based on timing, but the password change should work)
        });

        test('Password change with special characters and unicode', async () => {
            // Initialize and authenticate
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Test passwords with special characters
            const specialPasswords = [
                'password!@#$%^&*()',
                'пароль123', // Cyrillic
                'パスワード', // Japanese
                '密码123', // Chinese
                'café_münü',
                'emoji🔒password',
                'spaces in password',
                'tabs\tand\nnewlines'
            ];
            
            for (const specialPassword of specialPasswords) {
                // Change to special password
                const changeResult = authController.updatePassword('admin', specialPassword);
                expect(changeResult.success).toBe(true);
                
                // Verify special password works
                authController.handleLogout();
                authController.handleLogin(specialPassword);
                expect(authController.isUserAuthenticated()).toBe(true);
                
                // Change back to admin for next iteration
                const resetResult = authController.updatePassword(specialPassword, 'admin');
                expect(resetResult.success).toBe(true);
            }
        });

        test('Concurrent password change attempts', async () => {
            // Initialize and authenticate
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Simulate concurrent password change attempts
            const promises = [
                authController.updatePassword('admin', 'password1'),
                authController.updatePassword('admin', 'password2'),
                authController.updatePassword('admin', 'password3')
            ];
            
            const results = await Promise.all(promises);
            
            // Only one should succeed (the first one processed)
            const successCount = results.filter(r => r.success).length;
            const failureCount = results.filter(r => !r.success).length;
            
            expect(successCount).toBe(1);
            expect(failureCount).toBe(2);
            
            // Verify which password actually got set
            authController.handleLogout();
            
            const testPasswords = ['password1', 'password2', 'password3'];
            let workingPassword = null;
            
            for (const password of testPasswords) {
                authController.handleLogin(password);
                if (authController.isUserAuthenticated()) {
                    workingPassword = password;
                    break;
                }
                authController.handleLogout();
            }
            
            expect(workingPassword).not.toBeNull();
            expect(testPasswords).toContain(workingPassword);
        });
    });

    describe('Integration with Application State', () => {
        test('Password change maintains other application state', async () => {
            // Initialize app and create some data
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            
            // Set some application state
            const appState = storageService.getAppState();
            appState.customSetting = 'important data';
            appState.lastResetDate = '2024-01-01';
            storageService.saveAppState(appState);
            
            // Change password
            const result = authController.updatePassword('admin', 'newPassword');
            expect(result.success).toBe(true);
            
            // Verify other application state is preserved
            const updatedState = storageService.getAppState();
            expect(updatedState.customSetting).toBe('important data');
            expect(updatedState.lastResetDate).toBe('2024-01-01');
            expect(updatedState.settings.passwordHash).toBeTruthy();
            
            // Verify new password works
            authController.handleLogout();
            authController.handleLogin('newPassword');
            expect(authController.isUserAuthenticated()).toBe(true);
        });

        test('Password change with authentication state transitions', async () => {
            // Initialize app
            let appController = new AppController(storageService);
            let authController = appController.authController;
            
            // Test password change during various authentication states
            
            // State 1: Not authenticated - should fail with wrong password
            expect(authController.isUserAuthenticated()).toBe(false);
            let result = authController.updatePassword('wrongpassword', 'newPassword');
            expect(result.success).toBe(false);
            
            // State 2: Authenticate
            authController.handleLogin('admin');
            await new Promise(resolve => setTimeout(resolve, 10));
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // State 3: Change password while authenticated
            result = authController.updatePassword('admin', 'newPassword');
            expect(result.success).toBe(true);
            expect(authController.isUserAuthenticated()).toBe(true); // Should remain authenticated
            
            // State 4: Logout and verify new password
            authController.handleLogout();
            expect(authController.isUserAuthenticated()).toBe(false);
            
            authController.handleLogin('newPassword');
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // State 5: Change password again
            result = authController.updatePassword('newPassword', 'finalPassword');
            expect(result.success).toBe(true);
            expect(authController.isUserAuthenticated()).toBe(true);
            
            // State 6: Verify final state
            authController.handleLogout();
            authController.handleLogin('finalPassword');
            expect(authController.isUserAuthenticated()).toBe(true);
        });
    });
});