/**
 * Authentication Controller - Manages user authentication and session state
 */
class AuthController {
    constructor(storageService) {
        this.storageService = storageService;
        this.authView = new AuthView();
        this.isAuthenticated = false;
        this.sessionTimeout = null;
        
        this.bindEvents();
        this.initializeAuth();
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // Listen for login attempts
        document.addEventListener('auth:login', (e) => {
            this.handleLogin(e.detail.password);
        });

        // Listen for logout requests
        document.addEventListener('auth:logout', () => {
            this.handleLogout();
        });

        // Listen for browser session events
        window.addEventListener('beforeunload', () => {
            this.handleSessionEnd();
        });

        // Listen for visibility changes (tab switching)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.startSessionTimeout();
            } else {
                this.clearSessionTimeout();
            }
        });
    }

    /**
     * Initialize authentication state
     */
    initializeAuth() {
        // Check if there's a stored password hash (first time setup)
        const appState = this.storageService.getAppState();
        
        if (!appState.settings || !appState.settings.passwordHash) {
            // First time setup - set default password
            this.setupDefaultPassword();
        }

        // Always start with login screen (session-based auth)
        this.showLogin();
    }

    /**
     * Set up default password for first time use
     */
    setupDefaultPassword() {
        const defaultPassword = 'admin'; // Default password
        const passwordHash = CryptoUtils.hashPassword(defaultPassword);
        
        const appState = this.storageService.getAppState();
        appState.settings = appState.settings || {};
        appState.settings.passwordHash = passwordHash;
        
        this.storageService.saveAppState(appState);
        
        console.log('Default password set to: admin');
    }

    /**
     * Handle login attempt
     * @param {string} password - The entered password
     */
    handleLogin(password) {
        const appState = this.storageService.getAppState();
        const storedHash = appState.settings?.passwordHash;

        if (!storedHash) {
            this.authView.showError('Authentication system not initialized');
            return;
        }

        if (CryptoUtils.verifyPassword(password, storedHash)) {
            // Successful login
            this.isAuthenticated = true;
            appState.isAuthenticated = true;
            this.storageService.saveAppState(appState);
            
            this.showMainApp();
            this.startSessionTimeout();
            
            // Dispatch authentication success event
            const event = new CustomEvent('auth:success');
            document.dispatchEvent(event);
        } else {
            // Failed login
            this.authView.showError('Incorrect password. Please try again.');
            this.authView.focusPasswordInput();
        }
    }

    /**
     * Handle logout request
     */
    handleLogout() {
        this.isAuthenticated = false;
        
        const appState = this.storageService.getAppState();
        appState.isAuthenticated = false;
        this.storageService.saveAppState(appState);
        
        this.clearSessionTimeout();
        this.showLogin();
        
        // Dispatch logout event
        const event = new CustomEvent('auth:logout-complete');
        document.dispatchEvent(event);
    }

    /**
     * Handle session end (browser close)
     */
    handleSessionEnd() {
        if (this.isAuthenticated) {
            const appState = this.storageService.getAppState();
            appState.isAuthenticated = false;
            this.storageService.saveAppState(appState);
        }
    }

    /**
     * Start session timeout (auto-logout after inactivity)
     */
    startSessionTimeout() {
        this.clearSessionTimeout();
        
        // Auto-logout after 30 minutes of inactivity
        this.sessionTimeout = setTimeout(() => {
            if (this.isAuthenticated) {
                this.handleLogout();
                this.authView.showError('Session expired due to inactivity');
            }
        }, 30 * 60 * 1000); // 30 minutes
    }

    /**
     * Clear session timeout
     */
    clearSessionTimeout() {
        if (this.sessionTimeout) {
            clearTimeout(this.sessionTimeout);
            this.sessionTimeout = null;
        }
    }

    /**
     * Show login screen
     */
    showLogin() {
        this.authView.showLogin();
    }

    /**
     * Show main application
     */
    showMainApp() {
        this.authView.showMainApp();
    }

    /**
     * Check if user is authenticated
     * @returns {boolean}
     */
    isUserAuthenticated() {
        return this.isAuthenticated;
    }

    /**
     * Require authentication for protected actions
     * @returns {boolean} - True if authenticated, false otherwise
     */
    requireAuth() {
        if (!this.isAuthenticated) {
            this.showLogin();
            this.authView.showError('Please log in to access this feature');
            return false;
        }
        return true;
    }

    /**
     * Change password (for future use)
     * @param {string} currentPassword - Current password
     * @param {string} newPassword - New password
     * @returns {boolean} - True if password changed successfully
     */
    changePassword(currentPassword, newPassword) {
        const appState = this.storageService.getAppState();
        const storedHash = appState.settings?.passwordHash;

        if (!CryptoUtils.verifyPassword(currentPassword, storedHash)) {
            return false;
        }

        const newHash = CryptoUtils.hashPassword(newPassword);
        appState.settings.passwordHash = newHash;
        this.storageService.saveAppState(appState);
        
        return true;
    }
}

// Export for Node.js compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthController;
}