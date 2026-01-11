/**
 * Daily Reset Service - Handles daily task reset logic
 * Manages date tracking and resets daily tasks when a new day begins
 */
class DailyResetService {
    constructor(storageService) {
        this.storageService = storageService;
    }

    /**
     * Check if a daily reset is needed and perform it if necessary
     * This should be called when the application starts
     */
    checkAndPerformDailyReset() {
        try {
            const appState = this.storageService.getAppState();
            const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
            const lastResetDate = appState.lastResetDate;

            // If last reset date is different from today, perform reset
            if (lastResetDate !== today) {
                console.log(`Performing daily reset. Last reset: ${lastResetDate}, Today: ${today}`);
                this.performDailyReset();
                
                // Update the last reset date
                appState.lastResetDate = today;
                this.storageService.saveAppState(appState);
                
                return true; // Reset was performed
            }
            
            return false; // No reset needed
        } catch (error) {
            console.error('Error during daily reset check:', error);
            return false;
        }
    }

    /**
     * Perform the actual daily reset by resetting all daily tasks to unfinished
     */
    performDailyReset() {
        try {
            const tasks = this.storageService.loadTasks();
            let resetCount = 0;

            // Reset all daily tasks to unfinished
            const updatedTasks = tasks.map(task => {
                if (task.type === 'daily' && task.completed) {
                    resetCount++;
                    return {
                        ...task,
                        completed: false,
                        completedAt: null
                    };
                }
                return task;
            });

            // Save the updated tasks
            this.storageService.saveTasks(updatedTasks);
            
            console.log(`Daily reset completed. Reset ${resetCount} daily tasks.`);
            return resetCount;
        } catch (error) {
            console.error('Error performing daily reset:', error);
            return 0;
        }
    }

    /**
     * Get the number of days since the last reset
     * Useful for handling cases where the app wasn't opened for multiple days
     */
    getDaysSinceLastReset() {
        try {
            const appState = this.storageService.getAppState();
            const lastResetDate = new Date(appState.lastResetDate);
            const today = new Date();
            
            // Calculate difference in days
            const timeDiff = today.getTime() - lastResetDate.getTime();
            const daysDiff = Math.floor(timeDiff / (1000 * 3600 * 24));
            
            return Math.max(0, daysDiff);
        } catch (error) {
            console.error('Error calculating days since last reset:', error);
            return 0;
        }
    }

    /**
     * Check if today's reset has already been performed
     */
    isResetNeeded() {
        try {
            const appState = this.storageService.getAppState();
            const today = new Date().toISOString().split('T')[0];
            return appState.lastResetDate !== today;
        } catch (error) {
            console.error('Error checking if reset is needed:', error);
            return false;
        }
    }

    /**
     * Get the last reset date
     */
    getLastResetDate() {
        try {
            const appState = this.storageService.getAppState();
            return appState.lastResetDate;
        } catch (error) {
            console.error('Error getting last reset date:', error);
            return new Date().toISOString().split('T')[0];
        }
    }

    /**
     * Manually trigger a daily reset (for testing or admin purposes)
     */
    forceReset() {
        try {
            const resetCount = this.performDailyReset();
            
            // Update the last reset date to today
            const appState = this.storageService.getAppState();
            appState.lastResetDate = new Date().toISOString().split('T')[0];
            this.storageService.saveAppState(appState);
            
            return resetCount;
        } catch (error) {
            console.error('Error during forced reset:', error);
            return 0;
        }
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DailyResetService;
}