/**
 * Authentication View - Handles login UI and password change interactions
 */
class AuthView {
    constructor() {
        this.loginSection = document.getElementById('login-section');
        this.mainApp = document.getElementById('main-app');
        this.loginForm = document.getElementById('login-form');
        this.passwordInput = document.getElementById('password');
        this.errorMessage = document.getElementById('login-error');
        this.logoutBtn = document.getElementById('logout-btn');
        
        // Password change elements
        this.passwordChangeContainer = document.getElementById('password-change-container');
        this.passwordChangeForm = document.getElementById('password-change-form');
        this.currentPasswordInput = document.getElementById('current-password');
        this.newPasswordInput = document.getElementById('new-password');
        this.confirmPasswordInput = document.getElementById('confirm-password');
        this.passwordChangeError = document.getElementById('password-change-error');
        this.passwordChangeSuccess = document.getElementById('password-change-success');
        this.cancelPasswordChangeBtn = document.getElementById('cancel-password-change');
        
        this.bindEvents();
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        if (this.loginForm) {
            this.loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.onLoginSubmit();
            });
        }

        if (this.logoutBtn) {
            this.logoutBtn.addEventListener('click', () => {
                this.onLogoutClick();
            });
        }

        if (this.passwordChangeForm) {
            this.passwordChangeForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.onPasswordChangeSubmit();
            });
        }

        if (this.cancelPasswordChangeBtn) {
            this.cancelPasswordChangeBtn.addEventListener('click', () => {
                this.onCancelPasswordChange();
            });
        }
    }

    /**
     * Handle login form submission
     */
    onLoginSubmit() {
        const password = this.passwordInput.value.trim();
        if (password) {
            // Dispatch custom event for controller to handle
            const event = new CustomEvent('auth:login', {
                detail: { password }
            });
            document.dispatchEvent(event);
        }
    }

    /**
     * Handle logout button click
     */
    onLogoutClick() {
        // Dispatch custom event for controller to handle
        const event = new CustomEvent('auth:logout');
        document.dispatchEvent(event);
    }

    /**
     * Handle password change form submission
     */
    onPasswordChangeSubmit() {
        const currentPassword = this.currentPasswordInput.value.trim();
        const newPassword = this.newPasswordInput.value.trim();
        const confirmPassword = this.confirmPasswordInput.value.trim();

        // Clear previous messages
        this.clearPasswordChangeMessages();

        // Validate form inputs
        if (!currentPassword || !newPassword || !confirmPassword) {
            this.showPasswordChangeError('All fields are required');
            return;
        }

        if (newPassword !== confirmPassword) {
            this.showPasswordChangeError('New passwords do not match');
            return;
        }

        if (newPassword.length === 0) {
            this.showPasswordChangeError('New password cannot be empty');
            return;
        }

        // Dispatch custom event for controller to handle
        const event = new CustomEvent('auth:changePassword', {
            detail: { 
                currentPassword,
                newPassword 
            }
        });
        document.dispatchEvent(event);
    }

    /**
     * Handle cancel password change button click
     */
    onCancelPasswordChange() {
        // Dispatch custom event for controller to handle
        const event = new CustomEvent('auth:cancelPasswordChange');
        document.dispatchEvent(event);
    }

    /**
     * Show login screen
     */
    showLogin() {
        this.loginSection.style.display = 'flex';
        this.mainApp.style.display = 'none';
        this.clearError();
        this.passwordInput.value = '';
        this.passwordInput.focus();
    }

    /**
     * Show main application
     */
    showMainApp() {
        this.loginSection.style.display = 'none';
        this.mainApp.style.display = 'block';
        this.clearError();
    }

    /**
     * Show password change interface
     */
    showPasswordChange() {
        // Hide other views and show password change
        const tasksContainer = document.getElementById('tasks-container');
        const historyContainer = document.getElementById('history-container');
        
        if (tasksContainer) tasksContainer.style.display = 'none';
        if (historyContainer) historyContainer.style.display = 'none';
        
        if (this.passwordChangeContainer) {
            this.passwordChangeContainer.style.display = 'flex';
        }
        this.clearPasswordChangeMessages();
        this.clearPasswordChangeForm();
        
        // Focus on current password input
        if (this.currentPasswordInput) {
            this.currentPasswordInput.focus();
        }
    }

    /**
     * Hide password change interface
     */
    hidePasswordChange() {
        if (this.passwordChangeContainer) {
            this.passwordChangeContainer.style.display = 'none';
        }
        this.clearPasswordChangeMessages();
        this.clearPasswordChangeForm();
    }

    /**
     * Display error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        this.errorMessage.textContent = message;
        this.errorMessage.style.display = 'block';
        
        // Clear error after 5 seconds
        setTimeout(() => {
            this.clearError();
        }, 5000);
    }

    /**
     * Clear error message
     */
    clearError() {
        this.errorMessage.textContent = '';
        this.errorMessage.style.display = 'none';
    }

    /**
     * Check if currently showing login screen
     * @returns {boolean}
     */
    isShowingLogin() {
        return this.loginSection.style.display !== 'none';
    }

    /**
     * Focus password input
     */
    focusPasswordInput() {
        if (this.passwordInput) {
            this.passwordInput.focus();
        }
    }

    /**
     * Display password change error message
     * @param {string} message - Error message to display
     */
    showPasswordChangeError(message) {
        this.passwordChangeError.textContent = message;
        this.passwordChangeError.style.display = 'block';
        this.passwordChangeSuccess.style.display = 'none';
        
        // Clear error after 5 seconds
        setTimeout(() => {
            this.clearPasswordChangeMessages();
        }, 5000);
    }

    /**
     * Display password change success message
     * @param {string} message - Success message to display
     */
    showPasswordChangeSuccess(message) {
        this.passwordChangeSuccess.textContent = message;
        this.passwordChangeSuccess.style.display = 'block';
        this.passwordChangeError.style.display = 'none';
        
        // Clear success message after 3 seconds
        setTimeout(() => {
            this.clearPasswordChangeMessages();
        }, 3000);
    }

    /**
     * Clear password change messages
     */
    clearPasswordChangeMessages() {
        if (this.passwordChangeError) {
            this.passwordChangeError.textContent = '';
            this.passwordChangeError.style.display = 'none';
        }
        if (this.passwordChangeSuccess) {
            this.passwordChangeSuccess.textContent = '';
            this.passwordChangeSuccess.style.display = 'none';
        }
    }

    /**
     * Clear password change form inputs
     */
    clearPasswordChangeForm() {
        if (this.currentPasswordInput) this.currentPasswordInput.value = '';
        if (this.newPasswordInput) this.newPasswordInput.value = '';
        if (this.confirmPasswordInput) this.confirmPasswordInput.value = '';
    }

    /**
     * Check if currently showing password change interface
     * @returns {boolean}
     */
    isShowingPasswordChange() {
        return this.passwordChangeContainer && this.passwordChangeContainer.style.display !== 'none';
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthView;
}