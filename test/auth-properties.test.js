/**
 * Property-based tests for authentication functionality
 * Feature: task-manager
 */

const fc = require('fast-check');
const CryptoUtils = require('../js/utils/crypto.js');

// Mock DOM elements for testing
const mockDOM = () => {
    global.document = {
        getElementById: jest.fn((id) => {
            const elements = {
                'login-section': { style: { display: 'flex' } },
                'main-app': { style: { display: 'none' } },
                'login-form': { addEventListener: jest.fn() },
                'password': { value: '', focus: jest.fn() },
                'login-error': { textContent: '', style: { display: 'none' } },
                'logout-btn': { addEventListener: jest.fn() }
            };
            return elements[id] || { style: {}, addEventListener: jest.fn() };
        }),
        addEventListener: jest.fn(),
        dispatchEvent: jest.fn(() => true), // Mock dispatchEvent to always return true
        hidden: false
    };
    
    global.window = {
        addEventListener: jest.fn()
    };
    
    global.Event = class Event {
        constructor(type, options = {}) {
            this.type = type;
            this.bubbles = options.bubbles || false;
            this.cancelable = options.cancelable || false;
        }
    };
    
    global.CustomEvent = class CustomEvent extends Event {
        constructor(type, options = {}) {
            super(type, options);
            this.detail = options.detail;
        }
    };
    
    global.setTimeout = jest.fn((fn, delay) => {
        return 'timeout-id';
    });
    
    global.clearTimeout = jest.fn();
};

// Mock classes
const mockStorageService = () => ({
    getAppState: jest.fn(() => ({
        settings: { passwordHash: CryptoUtils.hashPassword('admin') },
        isAuthenticated: false
    })),
    saveAppState: jest.fn()
});

const mockAuthView = () => ({
    showLogin: jest.fn(),
    showMainApp: jest.fn(),
    showError: jest.fn(),
    focusPasswordInput: jest.fn(),
    isShowingLogin: jest.fn(() => true)
});

// Import classes after mocking
let AuthController, AuthView;

beforeAll(() => {
    mockDOM();
    
    // Make CryptoUtils available globally
    global.CryptoUtils = CryptoUtils;
    
    // Mock the AuthView class
    global.AuthView = jest.fn(() => mockAuthView());
    
    // Now require the AuthController
    AuthController = require('../js/controllers/AuthController.js');
});

beforeEach(() => {
    jest.clearAllMocks();
    mockDOM();
});

describe('Authentication Property Tests', () => {
    
    /**
     * Property 22: Authentication Required
     * For any unauthenticated user, attempting to access the main application should redirect to the login screen
     * Validates: Requirements 7.1
     */
    test('Property 22: Authentication Required', () => {
        fc.assert(fc.property(
            fc.record({
                hasPasswordHash: fc.boolean(),
                isAuthenticated: fc.boolean()
            }),
            (testData) => {
                // Feature: task-manager, Property 22: Authentication Required
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: testData.hasPasswordHash ? { passwordHash: 'some-hash' } : {},
                    isAuthenticated: testData.isAuthenticated
                });
                
                const authController = new AuthController(storageService);
                
                // When user is not authenticated, requireAuth should return false and show login
                if (!testData.isAuthenticated) {
                    authController.isAuthenticated = false;
                    const result = authController.requireAuth();
                    
                    expect(result).toBe(false);
                    expect(authController.authView.showLogin).toHaveBeenCalled();
                    expect(authController.authView.showError).toHaveBeenCalledWith('Please log in to access this feature');
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 23: Correct Password Access
     * For any correct password entry, the user should gain access to the main application
     * Validates: Requirements 7.2
     */
    test('Property 23: Correct Password Access', () => {
        fc.assert(fc.property(
            fc.string({ minLength: 1, maxLength: 50 }),
            (password) => {
                // Feature: task-manager, Property 23: Correct Password Access
                const passwordHash = CryptoUtils.hashPassword(password);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: false
                });
                
                // Mock document.dispatchEvent to avoid jsdom issues
                const originalDispatchEvent = global.document.dispatchEvent;
                global.document.dispatchEvent = jest.fn(() => true);
                
                const authController = new AuthController(storageService);
                
                // When correct password is entered, user should be authenticated
                authController.handleLogin(password);
                
                expect(authController.isAuthenticated).toBe(true);
                expect(authController.authView.showMainApp).toHaveBeenCalled();
                expect(storageService.saveAppState).toHaveBeenCalledWith(
                    expect.objectContaining({ isAuthenticated: true })
                );
                
                // Restore original dispatchEvent
                global.document.dispatchEvent = originalDispatchEvent;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 24: Incorrect Password Rejection
     * For any incorrect password entry, the user should remain on the login screen with an error message
     * Validates: Requirements 7.3
     */
    test('Property 24: Incorrect Password Rejection', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 })
            ).filter(([correct, incorrect]) => correct !== incorrect),
            ([correctPassword, incorrectPassword]) => {
                // Feature: task-manager, Property 24: Incorrect Password Rejection
                const passwordHash = CryptoUtils.hashPassword(correctPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: false
                });
                
                const authController = new AuthController(storageService);
                
                // When incorrect password is entered, user should remain unauthenticated
                authController.handleLogin(incorrectPassword);
                
                expect(authController.isAuthenticated).toBe(false);
                expect(authController.authView.showError).toHaveBeenCalledWith('Incorrect password. Please try again.');
                expect(authController.authView.focusPasswordInput).toHaveBeenCalled();
                expect(authController.authView.showMainApp).not.toHaveBeenCalled();
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 25: Session Authentication Persistence
     * For any authenticated session, the authentication state should persist until the browser session ends
     * Validates: Requirements 7.4
     */
    test('Property 25: Session Authentication Persistence', () => {
        fc.assert(fc.property(
            fc.string({ minLength: 1, maxLength: 50 }),
            (password) => {
                // Feature: task-manager, Property 25: Session Authentication Persistence
                const passwordHash = CryptoUtils.hashPassword(password);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: false
                });
                
                // Mock document.dispatchEvent to avoid jsdom issues
                const originalDispatchEvent = global.document.dispatchEvent;
                global.document.dispatchEvent = jest.fn(() => true);
                
                const authController = new AuthController(storageService);
                
                // Authenticate user
                authController.handleLogin(password);
                expect(authController.isAuthenticated).toBe(true);
                
                // Authentication state should persist during session
                expect(authController.isUserAuthenticated()).toBe(true);
                expect(authController.requireAuth()).toBe(true);
                
                // State should be saved to storage
                expect(storageService.saveAppState).toHaveBeenCalledWith(
                    expect.objectContaining({ isAuthenticated: true })
                );
                
                // Restore original dispatchEvent
                global.document.dispatchEvent = originalDispatchEvent;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 26: Automatic Session Logout
     * For any browser session end, the user should be automatically logged out and require re-authentication
     * Validates: Requirements 7.5
     */
    test('Property 26: Automatic Session Logout', () => {
        fc.assert(fc.property(
            fc.string({ minLength: 1, maxLength: 50 }),
            (password) => {
                // Feature: task-manager, Property 26: Automatic Session Logout
                const passwordHash = CryptoUtils.hashPassword(password);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: false
                });
                
                // Mock document.dispatchEvent to avoid jsdom issues
                const originalDispatchEvent = global.document.dispatchEvent;
                global.document.dispatchEvent = jest.fn(() => true);
                
                const authController = new AuthController(storageService);
                
                // Authenticate user first
                authController.handleLogin(password);
                expect(authController.isAuthenticated).toBe(true);
                
                // Simulate session end (browser close)
                authController.handleSessionEnd();
                
                // User should be logged out in storage (session-based auth)
                expect(storageService.saveAppState).toHaveBeenCalledWith(
                    expect.objectContaining({ isAuthenticated: false })
                );
                
                // Explicit logout should also work
                authController.handleLogout();
                expect(authController.isAuthenticated).toBe(false);
                expect(authController.authView.showLogin).toHaveBeenCalled();
                
                // Restore original dispatchEvent
                global.document.dispatchEvent = originalDispatchEvent;
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 36: Current Password Validation
     * For any password change attempt, the system should validate the current password before allowing any changes
     * Validates: Requirements 10.2
     */
    test('Property 36: Current Password Validation', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 })
            ),
            ([correctPassword, attemptedCurrentPassword, newPassword]) => {
                // Feature: task-manager, Property 36: Current Password Validation
                const passwordHash = CryptoUtils.hashPassword(correctPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: true
                });
                
                const authController = new AuthController(storageService);
                authController.isAuthenticated = true;
                
                // Test current password validation
                const isCurrentPasswordValid = authController.validateCurrentPassword(attemptedCurrentPassword);
                const expectedValid = (attemptedCurrentPassword === correctPassword);
                
                expect(isCurrentPasswordValid).toBe(expectedValid);
                
                // Test that password change requires correct current password
                const updateResult = authController.updatePassword(attemptedCurrentPassword, newPassword);
                
                if (attemptedCurrentPassword === correctPassword) {
                    // Should succeed with correct current password
                    expect(updateResult.success).toBe(true);
                } else {
                    // Should fail with incorrect current password
                    expect(updateResult.success).toBe(false);
                    expect(updateResult.error).toContain('Current password is incorrect');
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 37: Incorrect Password Rejection
     * For any incorrect current password during password change, the system should display an error message and prevent the change
     * Validates: Requirements 10.3
     */
    test('Property 37: Incorrect Password Rejection', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 })
            ).filter(([correct, incorrect, newPass]) => correct !== incorrect),
            ([correctPassword, incorrectPassword, newPassword]) => {
                // Feature: task-manager, Property 37: Incorrect Password Rejection
                const passwordHash = CryptoUtils.hashPassword(correctPassword);
                const storageService = mockStorageService();
                const originalAppState = {
                    settings: { passwordHash },
                    isAuthenticated: true
                };
                storageService.getAppState.mockReturnValue(originalAppState);
                
                const mockAuthView = {
                    showLogin: jest.fn(),
                    showMainApp: jest.fn(),
                    showError: jest.fn(),
                    focusPasswordInput: jest.fn(),
                    isShowingLogin: jest.fn(() => false),
                    showPasswordChangeSuccess: jest.fn(),
                    showPasswordChangeError: jest.fn(),
                    clearPasswordChangeMessages: jest.fn(),
                    clearPasswordChangeForm: jest.fn()
                };
                
                const authController = new AuthController(storageService);
                authController.authView = mockAuthView;
                authController.isAuthenticated = true;
                
                // Attempt password change with incorrect current password
                authController.handlePasswordChange(incorrectPassword, newPassword);
                
                // Should show error message and not change password
                expect(mockAuthView.showPasswordChangeError).toHaveBeenCalledWith(
                    expect.stringContaining('Current password is incorrect')
                );
                
                // Password should not have been changed in storage
                const saveCallsWithPasswordChange = storageService.saveAppState.mock.calls.filter(call => 
                    call[0].settings && call[0].settings.passwordHash !== passwordHash
                );
                expect(saveCallsWithPasswordChange).toHaveLength(0);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 38: Password Update Success
     * For any correct current password and valid new password, the system should update the stored password hash
     * Validates: Requirements 10.4
     */
    test('Property 38: Password Update Success', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 })
            ),
            ([currentPassword, newPassword]) => {
                // Feature: task-manager, Property 38: Password Update Success
                const originalPasswordHash = CryptoUtils.hashPassword(currentPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash: originalPasswordHash },
                    isAuthenticated: true
                });
                
                const authController = new AuthController(storageService);
                authController.isAuthenticated = true;
                
                // Attempt password change with correct current password
                const updateResult = authController.updatePassword(currentPassword, newPassword);
                
                // Should succeed
                expect(updateResult.success).toBe(true);
                expect(updateResult.message).toContain('Password changed successfully');
                
                // Should have saved new password hash to storage
                expect(storageService.saveAppState).toHaveBeenCalledWith(
                    expect.objectContaining({
                        settings: expect.objectContaining({
                            passwordHash: expect.any(String)
                        })
                    })
                );
                
                // New password hash should be different from original (unless passwords are the same)
                const savedState = storageService.saveAppState.mock.calls[storageService.saveAppState.mock.calls.length - 1][0];
                const newPasswordHash = savedState.settings.passwordHash;
                
                if (currentPassword !== newPassword) {
                    expect(newPasswordHash).not.toBe(originalPasswordHash);
                }
                
                // New password should be verifiable with the new hash
                expect(CryptoUtils.verifyPassword(newPassword, newPasswordHash)).toBe(true);
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 39: Password Change Confirmation
     * For any successful password change, the system should display a confirmation message
     * Validates: Requirements 10.5
     */
    test('Property 39: Password Change Confirmation', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 })
            ),
            ([currentPassword, newPassword]) => {
                // Feature: task-manager, Property 39: Password Change Confirmation
                const passwordHash = CryptoUtils.hashPassword(currentPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: true
                });
                
                const mockAuthView = {
                    showLogin: jest.fn(),
                    showMainApp: jest.fn(),
                    showError: jest.fn(),
                    focusPasswordInput: jest.fn(),
                    isShowingLogin: jest.fn(() => false),
                    showPasswordChangeSuccess: jest.fn(),
                    showPasswordChangeError: jest.fn(),
                    clearPasswordChangeMessages: jest.fn(),
                    clearPasswordChangeForm: jest.fn()
                };
                
                const authController = new AuthController(storageService);
                authController.authView = mockAuthView;
                authController.isAuthenticated = true;
                
                // Attempt password change with correct current password
                authController.handlePasswordChange(currentPassword, newPassword);
                
                // Should show success confirmation message
                expect(mockAuthView.showPasswordChangeSuccess).toHaveBeenCalledWith(
                    expect.stringContaining('Password changed successfully')
                );
                
                // Should clear form after successful change (with timeout)
                expect(mockAuthView.clearPasswordChangeForm).not.toHaveBeenCalled(); // Not called immediately
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 40: New Password Validation
     * For any empty or whitespace-only new password, the system should reject the password change
     * Validates: Requirements 10.6
     */
    test('Property 40: New Password Validation', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.oneof(
                    fc.constant(''),
                    fc.constant('   '),
                    fc.constant('\t'),
                    fc.constant('\n'),
                    fc.constant('  \t  \n  ')
                )
            ),
            ([currentPassword, invalidNewPassword]) => {
                // Feature: task-manager, Property 40: New Password Validation
                const passwordHash = CryptoUtils.hashPassword(currentPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash },
                    isAuthenticated: true
                });
                
                const authController = new AuthController(storageService);
                authController.isAuthenticated = true;
                
                // Test new password validation
                const validation = authController.validateNewPassword(invalidNewPassword);
                expect(validation.isValid).toBe(false);
                
                // Check for appropriate error message based on input type
                if (!invalidNewPassword || invalidNewPassword.length === 0) {
                    expect(validation.error).toContain('required');
                } else {
                    expect(validation.error).toContain('empty');
                }
                
                // Test that password update rejects invalid new passwords
                const updateResult = authController.updatePassword(currentPassword, invalidNewPassword);
                expect(updateResult.success).toBe(false);
                
                // Check for appropriate error message in update result
                if (!invalidNewPassword || invalidNewPassword.length === 0) {
                    expect(updateResult.error).toContain('required');
                } else {
                    expect(updateResult.error).toContain('empty');
                }
                
                // Password should not have been changed in storage
                expect(storageService.saveAppState).not.toHaveBeenCalled();
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 41: Password Change Persistence
     * For any successful password change, the new password hash should be immediately persisted to storage
     * Validates: Requirements 10.7
     */
    test('Property 41: Password Change Persistence', () => {
        fc.assert(fc.property(
            fc.tuple(
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
            ),
            ([currentPassword, newPassword]) => {
                // Feature: task-manager, Property 41: Password Change Persistence
                const originalPasswordHash = CryptoUtils.hashPassword(currentPassword);
                const storageService = mockStorageService();
                storageService.getAppState.mockReturnValue({
                    settings: { passwordHash: originalPasswordHash },
                    isAuthenticated: true
                });
                
                const authController = new AuthController(storageService);
                authController.isAuthenticated = true;
                
                // Clear any previous calls to saveAppState
                storageService.saveAppState.mockClear();
                
                // Attempt password change
                const updateResult = authController.updatePassword(currentPassword, newPassword);
                
                // Should succeed (since we filtered for valid new passwords)
                expect(updateResult.success).toBe(true);
                
                // Should immediately persist to storage
                expect(storageService.saveAppState).toHaveBeenCalledTimes(1);
                expect(storageService.saveAppState).toHaveBeenCalledWith(
                    expect.objectContaining({
                        settings: expect.objectContaining({
                            passwordHash: expect.any(String)
                        })
                    })
                );
                
                // Verify the persisted hash can verify the new password
                const savedState = storageService.saveAppState.mock.calls[0][0];
                const persistedHash = savedState.settings.passwordHash;
                expect(CryptoUtils.verifyPassword(newPassword, persistedHash)).toBe(true);
            }
        ), { numRuns: 100 });
    });
});