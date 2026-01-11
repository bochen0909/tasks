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
        // Initialize storage service
        const storageService = new StorageService();
        
        // Check if storage is available
        if (!storageService.isStorageAvailable()) {
            console.warn('localStorage is not available. Data will not persist between sessions.');
        }
        
        // Initialize authentication controller
        const authController = new AuthController(storageService);
        
        // Initialize the main app controller (will be created in next task)
        // For now, just ensure authentication is working
        
        console.log('Task Manager application initialized successfully');
        console.log('Default login credentials: admin');
        
    } catch (error) {
        console.error('Failed to initialize application:', error);
        
        // Show error message to user
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #e74c3c;
            color: white;
            padding: 1rem 2rem;
            border-radius: 4px;
            z-index: 9999;
            text-align: center;
        `;
        errorDiv.innerHTML = `
            <h3>Application Error</h3>
            <p>Failed to initialize the Task Manager application.</p>
            <p>Please refresh the page and try again.</p>
        `;
        document.body.appendChild(errorDiv);
    }
});

/**
 * Handle application errors globally
 */
window.addEventListener('error', function(event) {
    console.error('Global error:', event.error);
});

/**
 * Handle unhandled promise rejections
 */
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
});

/**
 * Export for testing purposes
 */
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { app };
}