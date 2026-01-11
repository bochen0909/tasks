/**
 * App Controller - Main application coordinator
 * Manages authentication flow, component integration, and application state
 */
class AppController {
    constructor(storageService) {
        this.storageService = storageService;
        this.isInitialized = false;
        
        // Initialize services
        this.dailyResetService = new DailyResetService(storageService);
        
        // Initialize controllers
        this.authController = new AuthController(storageService);
        this.categoryController = null;
        this.taskController = null;
        this.historyController = null;
        this.exportImportController = null;
        this.summaryView = null;
        
        // Current view state
        this.currentView = 'tasks'; // 'tasks', 'history', 'export-import', or 'password-change'
        
        // Bind events
        this.bindEvents();
        
        // Initialize the application
        this.initialize();
    }

    /**
     * Bind application-wide event listeners
     */
    bindEvents() {
        // Authentication events
        document.addEventListener('auth:success', () => {
            this.handleAuthenticationSuccess();
        });

        document.addEventListener('auth:logout-complete', () => {
            this.handleLogout();
        });

        // Handle return to tasks from password change
        document.addEventListener('auth:returnToTasks', () => {
            this.showTasksView();
        });

        // Handle browser refresh/reload
        window.addEventListener('beforeunload', () => {
            this.handleBeforeUnload();
        });

        // Handle visibility changes (tab switching, minimizing)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.isInitialized) {
                this.handleVisibilityChange();
            }
        });

        // Handle window focus (returning to the app)
        window.addEventListener('focus', () => {
            if (this.isInitialized) {
                this.handleWindowFocus();
            }
        });

        // Handle data import events
        document.addEventListener('data:imported', () => {
            if (this.isInitialized) {
                this.handleDataImported();
            }
        });

        document.addEventListener('app:refresh', (e) => {
            if (this.isInitialized && e.detail?.reason === 'data-import') {
                this.handleDataImported();
            }
        });

        // Navigation events
        document.addEventListener('click', (e) => {
            if (e.target.id === 'view-tasks-btn') {
                this.showTasksView();
            } else if (e.target.id === 'view-history-btn') {
                this.showHistoryView();
            } else if (e.target.id === 'view-export-import-btn') {
                this.showExportImportView();
            } else if (e.target.id === 'change-password-btn') {
                this.showPasswordChangeView();
            }
        });
    }

    /**
     * Initialize the application
     */
    initialize() {
        try {
            console.log('Initializing Task Manager application...');
            
            // Check for daily reset on startup
            this.performStartupChecks();
            
            // The auth controller will handle showing login or main app
            console.log('Task Manager application initialized successfully');
            
        } catch (error) {
            console.error('Failed to initialize application:', error);
            this.showApplicationError('Failed to initialize the application. Please refresh the page.');
        }
    }

    /**
     * Perform startup checks (daily reset, data integrity, etc.)
     */
    performStartupChecks() {
        try {
            // Check and perform daily reset if needed
            const resetPerformed = this.dailyResetService.checkAndPerformDailyReset();
            
            if (resetPerformed) {
                console.log('Daily reset performed on startup');
            }
            
            // Validate data integrity
            this.validateDataIntegrity();
            
        } catch (error) {
            console.error('Error during startup checks:', error);
        }
    }

    /**
     * Validate data integrity and fix common issues
     */
    validateDataIntegrity() {
        try {
            // Check for orphaned tasks (tasks without valid categories)
            const categories = Category.getAll();
            const tasks = Task.getAll();
            const categoryIds = new Set(categories.map(cat => cat.id));
            
            let orphanedTasks = 0;
            tasks.forEach(task => {
                if (!categoryIds.has(task.categoryId)) {
                    console.warn(`Found orphaned task: ${task.id} (category: ${task.categoryId})`);
                    Task.deleteById(task.id);
                    orphanedTasks++;
                }
            });
            
            if (orphanedTasks > 0) {
                console.log(`Cleaned up ${orphanedTasks} orphaned tasks`);
            }
            
        } catch (error) {
            console.error('Error validating data integrity:', error);
        }
    }

    /**
     * Handle successful authentication
     */
    handleAuthenticationSuccess() {
        try {
            console.log('Authentication successful, initializing main application...');
            
            // Initialize main application controllers
            this.initializeMainApplication();
            
            // Mark as initialized
            this.isInitialized = true;
            
            console.log('Main application initialized successfully');
            
        } catch (error) {
            console.error('Error initializing main application:', error);
            this.showApplicationError('Failed to initialize the main application.');
        }
    }

    /**
     * Initialize the main application components
     */
    initializeMainApplication() {
        // Initialize controllers
        this.categoryController = new CategoryController();
        this.taskController = new TaskController();
        this.historyController = new HistoryController();
        this.exportImportController = new ExportImportController(this.storageService);
        this.summaryView = new SummaryView();
        
        // Set up cross-controller communication
        this.setupControllerCallbacks();
        
        // Initial render of all components
        this.refreshAllComponents();
        
        // Set up periodic refresh for time-sensitive data
        this.setupPeriodicRefresh();
        
        // Show initial view
        this.showTasksView();
    }

    /**
     * Set up callbacks between controllers for data synchronization
     */
    setupControllerCallbacks() {
        // When categories change, update tasks and summary
        this.categoryController.setCategoryChangeCallback(() => {
            this.taskController.refresh();
            this.summaryView.refresh();
            if (this.currentView === 'history') {
                this.historyController.refresh();
            }
        });
        
        // When tasks change, update summary and category stats
        this.taskController.setTaskChangeCallback(() => {
            this.summaryView.refresh();
            this.categoryController.refresh(); // Updates task counts in categories
            if (this.currentView === 'history') {
                this.historyController.refresh();
            }
        });
        
        // Set up history controller navigation
        this.historyController.setNavigationCallback(() => {
            this.showTasksView();
        });
    }

    /**
     * Refresh all application components
     */
    refreshAllComponents() {
        if (!this.isInitialized) return;
        
        try {
            if (this.currentView === 'tasks') {
                this.categoryController.refresh();
                this.taskController.refresh();
                this.summaryView.refresh();
            } else if (this.currentView === 'history') {
                this.historyController.refresh();
            }
            // Password change view doesn't need refreshing as it's form-based
        } catch (error) {
            console.error('Error refreshing components:', error);
        }
    }

    /**
     * Set up periodic refresh for time-sensitive data
     */
    setupPeriodicRefresh() {
        // Check for daily reset every 5 minutes
        setInterval(() => {
            if (this.isInitialized && this.authController.isUserAuthenticated()) {
                const resetPerformed = this.dailyResetService.checkAndPerformDailyReset();
                if (resetPerformed) {
                    console.log('Daily reset performed during periodic check');
                    this.refreshAllComponents();
                }
            }
        }, 5 * 60 * 1000); // 5 minutes
        
        // Refresh summary every minute to keep streak info current
        setInterval(() => {
            if (this.isInitialized && this.authController.isUserAuthenticated()) {
                this.summaryView.refresh();
            }
        }, 60 * 1000); // 1 minute
    }

    /**
     * Show the tasks view
     */
    showTasksView() {
        if (!this.isInitialized) return;
        
        this.currentView = 'tasks';
        
        // Update navigation buttons
        const tasksBtn = document.getElementById('view-tasks-btn');
        const historyBtn = document.getElementById('view-history-btn');
        const exportImportBtn = document.getElementById('view-export-import-btn');
        const passwordBtn = document.getElementById('change-password-btn');
        
        if (tasksBtn && historyBtn && exportImportBtn && passwordBtn) {
            tasksBtn.classList.add('active');
            historyBtn.classList.remove('active');
            exportImportBtn.classList.remove('active');
            passwordBtn.classList.remove('active');
        }
        
        // Show tasks container, hide others
        const tasksContainer = document.getElementById('tasks-container');
        const exportImportView = document.getElementById('export-import-view');
        
        if (tasksContainer) {
            tasksContainer.style.display = 'block';
        }
        if (exportImportView) {
            exportImportView.style.display = 'none';
        }
        
        this.historyController.hide();
        this.exportImportController.hide();
        this.authController.authView.hidePasswordChange();
        this.refreshAllComponents();
    }

    /**
     * Show the history view
     */
    showHistoryView() {
        if (!this.isInitialized) return;
        
        this.currentView = 'history';
        
        // Update navigation buttons
        const tasksBtn = document.getElementById('view-tasks-btn');
        const historyBtn = document.getElementById('view-history-btn');
        const exportImportBtn = document.getElementById('view-export-import-btn');
        const passwordBtn = document.getElementById('change-password-btn');
        
        if (tasksBtn && historyBtn && exportImportBtn && passwordBtn) {
            tasksBtn.classList.remove('active');
            historyBtn.classList.add('active');
            exportImportBtn.classList.remove('active');
            passwordBtn.classList.remove('active');
        }
        
        // Hide tasks container, show history
        const tasksContainer = document.getElementById('tasks-container');
        const exportImportView = document.getElementById('export-import-view');
        
        if (tasksContainer) {
            tasksContainer.style.display = 'none';
        }
        if (exportImportView) {
            exportImportView.style.display = 'none';
        }
        
        this.historyController.show();
        this.exportImportController.hide();
        this.authController.authView.hidePasswordChange();
    }

    /**
     * Show the export/import view
     */
    showExportImportView() {
        if (!this.isInitialized) return;
        
        this.currentView = 'export-import';
        
        // Update navigation buttons
        const tasksBtn = document.getElementById('view-tasks-btn');
        const historyBtn = document.getElementById('view-history-btn');
        const exportImportBtn = document.getElementById('view-export-import-btn');
        const passwordBtn = document.getElementById('change-password-btn');
        
        if (tasksBtn && historyBtn && exportImportBtn && passwordBtn) {
            tasksBtn.classList.remove('active');
            historyBtn.classList.remove('active');
            exportImportBtn.classList.add('active');
            passwordBtn.classList.remove('active');
        }
        
        // Hide other views, show export/import
        const tasksContainer = document.getElementById('tasks-container');
        const exportImportView = document.getElementById('export-import-view');
        
        if (tasksContainer) {
            tasksContainer.style.display = 'none';
        }
        if (exportImportView) {
            exportImportView.style.display = 'block';
        }
        
        this.historyController.hide();
        this.exportImportController.show();
        this.authController.authView.hidePasswordChange();
    }

    /**
     * Show the password change view
     */
    showPasswordChangeView() {
        if (!this.isInitialized) return;
        
        this.currentView = 'password-change';
        
        // Update navigation buttons
        const tasksBtn = document.getElementById('view-tasks-btn');
        const historyBtn = document.getElementById('view-history-btn');
        const exportImportBtn = document.getElementById('view-export-import-btn');
        const passwordBtn = document.getElementById('change-password-btn');
        
        if (tasksBtn && historyBtn && exportImportBtn && passwordBtn) {
            tasksBtn.classList.remove('active');
            historyBtn.classList.remove('active');
            exportImportBtn.classList.remove('active');
            passwordBtn.classList.add('active');
        }
        
        // Hide other views
        const tasksContainer = document.getElementById('tasks-container');
        const exportImportView = document.getElementById('export-import-view');
        
        if (tasksContainer) {
            tasksContainer.style.display = 'none';
        }
        if (exportImportView) {
            exportImportView.style.display = 'none';
        }
        
        this.historyController.hide();
        this.exportImportController.hide();
        this.authController.showPasswordChange();
    }

    /**
     * Handle logout
     */
    handleLogout() {
        try {
            console.log('Handling logout...');
            
            // Clear initialized state
            this.isInitialized = false;
            
            // Clear controller references
            this.categoryController = null;
            this.taskController = null;
            this.historyController = null;
            this.exportImportController = null;
            this.summaryView = null;
            
            console.log('Logout handled successfully');
            
        } catch (error) {
            console.error('Error during logout:', error);
        }
    }

    /**
     * Handle before unload (browser close/refresh)
     */
    handleBeforeUnload() {
        try {
            // Ensure all data is saved
            if (this.isInitialized) {
                // Force save any pending changes
                this.storageService.forceSave();
            }
        } catch (error) {
            console.error('Error during before unload:', error);
        }
    }

    /**
     * Handle visibility change (tab switching)
     */
    handleVisibilityChange() {
        try {
            // Check for daily reset when returning to the tab
            const resetPerformed = this.dailyResetService.checkAndPerformDailyReset();
            if (resetPerformed) {
                console.log('Daily reset performed on visibility change');
                this.refreshAllComponents();
            }
        } catch (error) {
            console.error('Error handling visibility change:', error);
        }
    }

    /**
     * Handle window focus (returning to the app)
     */
    handleWindowFocus() {
        try {
            // Refresh components when returning to the app
            this.refreshAllComponents();
        } catch (error) {
            console.error('Error handling window focus:', error);
        }
    }

    /**
     * Handle data imported event
     */
    handleDataImported() {
        try {
            console.log('Data imported, refreshing application...');
            
            // Perform data integrity validation after import
            this.validateDataIntegrity();
            
            // Refresh all components to show imported data
            this.refreshAllComponents();
            
            // Check if daily reset is needed after import
            const resetPerformed = this.dailyResetService.checkAndPerformDailyReset();
            if (resetPerformed) {
                console.log('Daily reset performed after data import');
                this.refreshAllComponents();
            }
            
        } catch (error) {
            console.error('Error handling data import:', error);
        }
    }

    /**
     * Show application error to user
     * @param {string} message - Error message to display
     */
    showApplicationError(message) {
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
            max-width: 400px;
            width: 90%;
        `;
        errorDiv.innerHTML = `
            <h3 style="margin-bottom: 1rem;">Application Error</h3>
            <p style="margin-bottom: 1rem;">${message}</p>
            <button onclick="window.location.reload()" style="
                background: white;
                color: var(--danger-color, #e74c3c);
                border: none;
                padding: 0.5rem 1rem;
                border-radius: var(--border-radius, 4px);
                cursor: pointer;
                font-weight: 500;
            ">Refresh Page</button>
        `;
        document.body.appendChild(errorDiv);
        
        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 10000);
    }

    /**
     * Get application status
     * @returns {Object} - Application status information
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            isAuthenticated: this.authController.isUserAuthenticated(),
            lastResetDate: this.dailyResetService.getLastResetDate(),
            daysSinceLastReset: this.dailyResetService.getDaysSinceLastReset(),
            storageAvailable: this.storageService.isStorageAvailable()
        };
    }

    /**
     * Force refresh all components (for debugging/admin use)
     */
    forceRefresh() {
        if (this.isInitialized) {
            this.refreshAllComponents();
            console.log('Forced refresh of all components');
        }
    }

    /**
     * Force daily reset (for debugging/admin use)
     */
    forceDailyReset() {
        if (this.isInitialized) {
            const resetCount = this.dailyResetService.forceReset();
            this.refreshAllComponents();
            console.log(`Forced daily reset completed. Reset ${resetCount} tasks.`);
            return resetCount;
        }
        return 0;
    }

    /**
     * Get comprehensive application data (for debugging/export)
     */
    getApplicationData() {
        if (!this.isInitialized) {
            return null;
        }
        
        return {
            categories: Category.getAll(),
            tasks: Task.getAll(),
            history: TaskHistory.getAll(),
            summary: this.summaryView.getSummaryData(),
            status: this.getStatus()
        };
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppController;
}