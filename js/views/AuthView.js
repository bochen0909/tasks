/**
 * Authentication View - Handles login UI and interactions
 */
class AuthView {
    constructor() {
        this.loginSection = document.getElementById('login-section');
        this.mainApp = document.getElementById('main-app');
        this.loginForm = document.getElementById('login-form');
        this.passwordInput = document.getElementById('password');
        this.errorMessage = document.getElementById('login-error');
        this.logoutBtn = document.getElementById('logout-btn');
        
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
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthView;
}