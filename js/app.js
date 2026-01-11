/**
 * Main Application Entry Point
 * Initializes the Task Manager application
 */

// Global application instance
let app = null;

/**
 * Initialize the application when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', function() {
    try {
        console.log('Starting Task Manager application...');
        
        // Initialize storage service
        const storageService = new StorageService();
        
        // Check if storage is available
        if (!storageService.isStorageAvailable()) {
            console.warn('localStorage is not available. Data will not persist between sessions.');
            showStorageWarning();
        }
        
        // Initialize the main app controller
        app = new AppController(storageService);
        
        // Make app globally available for debugging
        window.taskManagerApp = app;
        
        console.log('Task Manager application startup completed');
        console.log('Default login credentials: admin');
        
    } catch (error) {
        console.error('Failed to initialize application:', error);
        showApplicationError(error);
    }
});

/**
 * Show storage warning to user
 */
function showStorageWarning() {
    const warningDiv = document.createElement('div');
    warningDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--warning-color, #ffc107);
        color: var(--dark-color, #333);
        padding: 1rem;
        border-radius: var(--border-radius, 4px);
        box-shadow: var(--shadow, 0 2px 4px rgba(0, 0, 0, 0.1));
        z-index: 9998;
        max-width: 300px;
        font-size: 0.875rem;
    `;
    warningDiv.innerHTML = `
        <strong>Storage Warning</strong><br>
        Data will not persist between sessions. Your tasks and categories will be lost when you close the browser.
    `;
    document.body.appendChild(warningDiv);
    
    // Auto-remove after 8 seconds
    setTimeout(() => {
        if (warningDiv.parentNode) {
            warningDiv.parentNode.removeChild(warningDiv);
        }
    }, 8000);
}

/**
 * Show application error to user
 * @param {Error} error - The error that occurred
 */
function showApplicationError(error) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--danger-color, #e74c3c);
        color: white;
        padding: 1.5rem 2rem;
        border-radius: var(--border-radius-lg, 8px);
        box-shadow: var(--shadow-lg, 0 4px 6px rgba(0, 0, 0, 0.1));
        z-index: 9999;
        text-align: center;
        max-width: 500px;
        width: 90%;
    `;
    errorDiv.innerHTML = `
        <h3 style="margin-bottom: 1rem;">Application Startup Error</h3>
        <p style="margin-bottom: 1rem;">Failed to initialize the Task Manager application.</p>
        <details style="margin-bottom: 1rem; text-align: left;">
            <summary style="cursor: pointer; margin-bottom: 0.5rem;">Error Details</summary>
            <pre style="background: rgba(255,255,255,0.1); padding: 0.5rem; border-radius: 4px; font-size: 0.75rem; overflow-x: auto;">${error.message}\n${error.stack}</pre>
        </details>
        <button onclick="window.location.reload()" style="
            background: white;
            color: var(--danger-color, #e74c3c);
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: var(--border-radius, 4px);
            cursor: pointer;
            font-weight: 500;
            margin-right: 0.5rem;
        ">Refresh Page</button>
        <button onclick="this.parentElement.remove()" style="
            background: transparent;
            color: white;
            border: 1px solid white;
            padding: 0.75rem 1.5rem;
            border-radius: var(--border-radius, 4px);
            cursor: pointer;
            font-weight: 500;
        ">Dismiss</button>
    `;
    document.body.appendChild(errorDiv);
}

/**
 * Handle application errors globally
 */
window.addEventListener('error', function(event) {
    console.error('Global error:', event.error);
    
    // Show user-friendly error for critical errors
    if (event.error && event.error.message) {
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: var(--danger-color, #e74c3c);
            color: white;
            padding: 1rem;
            border-radius: var(--border-radius, 4px);
            box-shadow: var(--shadow, 0 2px 4px rgba(0, 0, 0, 0.1));
            z-index: 9997;
            max-width: 300px;
            font-size: 0.875rem;
        `;
        errorDiv.innerHTML = `
            <strong>Error Occurred</strong><br>
            ${event.error.message}
            <button onclick="this.parentElement.remove()" style="
                float: right;
                background: none;
                border: none;
                color: white;
                cursor: pointer;
                font-size: 1.2rem;
                line-height: 1;
                margin-left: 0.5rem;
            ">&times;</button>
        `;
        document.body.appendChild(errorDiv);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 5000);
    }
});

/**
 * Handle unhandled promise rejections
 */
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    
    // Show user-friendly error for promise rejections
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        background: var(--warning-color, #ffc107);
        color: var(--dark-color, #333);
        padding: 1rem;
        border-radius: var(--border-radius, 4px);
        box-shadow: var(--shadow, 0 2px 4px rgba(0, 0, 0, 0.1));
        z-index: 9997;
        max-width: 300px;
        font-size: 0.875rem;
    `;
    errorDiv.innerHTML = `
        <strong>Promise Rejection</strong><br>
        An operation failed to complete properly.
        <button onclick="this.parentElement.remove()" style="
            float: right;
            background: none;
            border: none;
            color: var(--dark-color, #333);
            cursor: pointer;
            font-size: 1.2rem;
            line-height: 1;
            margin-left: 0.5rem;
        ">&times;</button>
    `;
    document.body.appendChild(errorDiv);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        if (errorDiv.parentNode) {
            errorDiv.parentNode.removeChild(errorDiv);
        }
    }, 4000);
});

/**
 * Add keyboard shortcuts for power users
 */
document.addEventListener('keydown', function(event) {
    // Only handle shortcuts when authenticated and app is initialized
    if (!app || !app.getStatus().isAuthenticated || !app.getStatus().isInitialized) {
        return;
    }
    
    // Ctrl/Cmd + R: Force refresh (prevent default browser refresh)
    if ((event.ctrlKey || event.metaKey) && event.key === 'r') {
        event.preventDefault();
        app.forceRefresh();
        console.log('Forced refresh via keyboard shortcut');
    }
    
    // Ctrl/Cmd + Shift + R: Force daily reset
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'R') {
        event.preventDefault();
        const resetCount = app.forceDailyReset();
        console.log(`Forced daily reset via keyboard shortcut. Reset ${resetCount} tasks.`);
    }
    
    // Ctrl/Cmd + L: Logout
    if ((event.ctrlKey || event.metaKey) && event.key === 'l') {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent('auth:logout'));
    }
});

/**
 * Export for testing purposes
 */
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { app, showApplicationError, showStorageWarning };
}