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

        // Listen for password change attempts
        document.addEventListener('auth:changePassword', (e) => {
            this.handlePasswordChange(e.detail.currentPassword, e.detail.newPassword);
        });

        // Listen for cancel password change requests
        document.addEventListener('auth:cancelPasswordChange', () => {
            this.handleCancelPasswordChange();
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
     * Validate current password
     * @param {string} currentPassword - The password to validate
     * @returns {boolean} - True if current password is correct
     */
    validateCurrentPassword(currentPassword) {
        if (!currentPassword || typeof currentPassword !== 'string') {
            return false;
        }

        const appState = this.storageService.getAppState();
        const storedHash = appState.settings?.passwordHash;

        if (!storedHash) {
            return false;
        }

        return CryptoUtils.verifyPassword(currentPassword, storedHash);
    }

    /**
     * Validate new password
     * @param {string} newPassword - The new password to validate
     * @returns {object} - Validation result with isValid boolean and error message
     */
    validateNewPassword(newPassword) {
        if (!newPassword || typeof newPassword !== 'string') {
            return {
                isValid: false,
                error: 'New password is required'
            };
        }

        // Check if password is empty or only whitespace
        if (newPassword.trim().length === 0) {
            return {
                isValid: false,
                error: 'New password cannot be empty or contain only whitespace'
            };
        }

        return {
            isValid: true,
            error: null
        };
    }

    /**
     * Update password with validation and error handling
     * @param {string} currentPassword - Current password
     * @param {string} newPassword - New password
     * @returns {object} - Result object with success boolean and message
     */
    updatePassword(currentPassword, newPassword) {
        // Validate current password
        if (!this.validateCurrentPassword(currentPassword)) {
            return {
                success: false,
                error: 'Current password is incorrect'
            };
        }

        // Validate new password
        const newPasswordValidation = this.validateNewPassword(newPassword);
        if (!newPasswordValidation.isValid) {
            return {
                success: false,
                error: newPasswordValidation.error
            };
        }

        try {
            // Update password hash
            const newHash = CryptoUtils.hashPassword(newPassword);
            const appState = this.storageService.getAppState();
            
            if (!appState.settings) {
                appState.settings = {};
            }
            
            appState.settings.passwordHash = newHash;
            this.storageService.saveAppState(appState);

            return {
                success: true,
                message: 'Password changed successfully'
            };
        } catch (error) {
            return {
                success: false,
                error: 'Failed to update password. Please try again.'
            };
        }
    }

    /**
     * Handle password change request
     * @param {string} currentPassword - Current password
     * @param {string} newPassword - New password
     */
    handlePasswordChange(currentPassword, newPassword) {
        // Ensure user is authenticated
        if (!this.requireAuth()) {
            return;
        }

        const result = this.updatePassword(currentPassword, newPassword);

        if (result.success) {
            // Show success message
            this.authView.showPasswordChangeSuccess(result.message);
            
            // Clear form after successful change
            setTimeout(() => {
                this.authView.clearPasswordChangeForm();
                // Return to tasks view after successful password change
                const event = new CustomEvent('auth:returnToTasks');
                document.dispatchEvent(event);
            }, 2000); // Wait 2 seconds to show success message
        } else {
            // Show error message
            this.authView.showPasswordChangeError(result.error);
        }
    }

    /**
     * Handle cancel password change request
     */
    handleCancelPasswordChange() {
        this.authView.hidePasswordChange();
        
        // Dispatch event to return to tasks view
        const event = new CustomEvent('auth:returnToTasks');
        document.dispatchEvent(event);
    }

    /**
     * Show password change interface
     */
    showPasswordChange() {
        if (!this.requireAuth()) {
            return;
        }
        
        this.authView.showPasswordChange();
    }

    /**
     * Change password (legacy method for backward compatibility)
     * @param {string} currentPassword - Current password
     * @param {string} newPassword - New password
     * @returns {boolean} - True if password changed successfully
     */
    changePassword(currentPassword, newPassword) {
        const result = this.updatePassword(currentPassword, newPassword);
        return result.success;
    }
}

// Export for Node.js compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthController;
}