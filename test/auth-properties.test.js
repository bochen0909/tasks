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
});