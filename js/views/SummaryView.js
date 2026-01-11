/**
 * Summary View - Displays progress statistics and completion tracking
 * Handles rendering of completion percentages, category statistics, and streaks
 */
class SummaryView {
    constructor(containerId = 'summary-content') {
        // For testing, allow skipping DOM element requirement
        if (containerId === 'test-mode') {
            this.container = { innerHTML: '' };
        } else {
            this.container = document.getElementById(containerId);
            if (!this.container) {
                throw new Error(`Summary container with ID '${containerId}' not found`);
            }
        }
        
        this.storageService = new StorageService();
    }

    /**
     * Calculate completion percentage for daily tasks
     * @returns {number} - Percentage (0-100)
     */
    calculateDailyTaskCompletionPercentage() {
        const dailyTasks = Task.getByType('daily');
        if (dailyTasks.length === 0) {
            return 0;
        }
        
        const completedDaily = dailyTasks.filter(task => task.completed).length;
        return Math.round((completedDaily / dailyTasks.length) * 100);
    }

    /**
     * Get statistics for each category
     * @returns {Array} - Array of category statistics
     */
    getCategoryStatistics() {
        const categories = Category.getAll();
        
        return categories.map(category => {
            const tasks = Task.getByCategory(category.id);
            const completedTasks = tasks.filter(task => task.completed);
            const dailyTasks = tasks.filter(task => task.type === 'daily');
            const temporaryTasks = tasks.filter(task => task.type === 'temporary');
            const completedDaily = dailyTasks.filter(task => task.completed);
            const completedTemporary = temporaryTasks.filter(task => task.completed);
            
            const completionPercentage = tasks.length > 0 
                ? Math.round((completedTasks.length / tasks.length) * 100)
                : 0;

            return {
                id: category.id,
                name: category.name,
                totalTasks: tasks.length,
                completedTasks: completedTasks.length,
                dailyTasks: {
                    total: dailyTasks.length,
                    completed: completedDaily.length
                },
                temporaryTasks: {
                    total: temporaryTasks.length,
                    completed: completedTemporary.length
                },
                completionPercentage
            };
        });
    }

    /**
     * Get today's progress summary
     * @returns {Object} - Today's progress data
     */
    getTodaysProgress() {
        const allTasks = Task.getAll();
        const completedTasks = allTasks.filter(task => task.completed);
        const dailyTasks = Task.getByType('daily');
        const completedDaily = dailyTasks.filter(task => task.completed);
        const temporaryTasks = Task.getByType('temporary');
        const completedTemporary = temporaryTasks.filter(task => task.completed);

        const overallPercentage = allTasks.length > 0 
            ? Math.round((completedTasks.length / allTasks.length) * 100)
            : 0;

        const dailyPercentage = dailyTasks.length > 0 
            ? Math.round((completedDaily.length / dailyTasks.length) * 100)
            : 0;

        return {
            totalTasks: allTasks.length,
            completedTasks: completedTasks.length,
            overallPercentage,
            dailyTasks: {
                total: dailyTasks.length,
                completed: completedDaily.length,
                percentage: dailyPercentage
            },
            temporaryTasks: {
                total: temporaryTasks.length,
                completed: completedTemporary.length,
                percentage: temporaryTasks.length > 0 
                    ? Math.round((completedTemporary.length / temporaryTasks.length) * 100)
                    : 0
            }
        };
    }

    /**
     * Calculate completion streak for daily tasks
     * @returns {Object} - Streak information
     */
    calculateCompletionStreak() {
        const dailyTasks = Task.getByType('daily');
        if (dailyTasks.length === 0) {
            return { currentStreak: 0, longestStreak: 0, streakActive: false };
        }

        // Get completion history from storage
        const completionHistory = this.storageService.getCompletionHistory() || {};
        const today = new Date().toISOString().split('T')[0];
        
        // Check if today is complete
        const todayComplete = dailyTasks.every(task => task.completed);
        
        // Calculate current streak
        let currentStreak = 0;
        let checkDate = new Date();
        
        // If today is complete, start from today, otherwise start from yesterday
        if (!todayComplete) {
            checkDate.setDate(checkDate.getDate() - 1);
        }
        
        while (true) {
            const dateStr = checkDate.toISOString().split('T')[0];
            const dayData = completionHistory[dateStr];
            
            if (dayData && dayData.allDailyTasksCompleted) {
                currentStreak++;
                checkDate.setDate(checkDate.getDate() - 1);
            } else {
                break;
            }
        }
        
        // If today is complete, add 1 to current streak
        if (todayComplete) {
            currentStreak++;
        }

        // Calculate longest streak from history
        let longestStreak = 0;
        let tempStreak = 0;
        
        const sortedDates = Object.keys(completionHistory).sort();
        for (const date of sortedDates) {
            if (completionHistory[date].allDailyTasksCompleted) {
                tempStreak++;
                longestStreak = Math.max(longestStreak, tempStreak);
            } else {
                tempStreak = 0;
            }
        }
        
        // Consider current streak for longest
        longestStreak = Math.max(longestStreak, currentStreak);

        return {
            currentStreak,
            longestStreak,
            streakActive: todayComplete
        };
    }

    /**
     * Update completion history for streak tracking
     */
    updateCompletionHistory() {
        const today = new Date().toISOString().split('T')[0];
        const dailyTasks = Task.getByType('daily');
        const allDailyTasksCompleted = dailyTasks.length > 0 && dailyTasks.every(task => task.completed);
        
        const completionHistory = this.storageService.getCompletionHistory() || {};
        completionHistory[today] = {
            allDailyTasksCompleted,
            totalDailyTasks: dailyTasks.length,
            completedDailyTasks: dailyTasks.filter(task => task.completed).length,
            timestamp: new Date().toISOString()
        };
        
        this.storageService.saveCompletionHistory(completionHistory);
    }

    /**
     * Render the complete summary view
     */
    render() {
        if (!this.container) {
            console.error('Summary container not found');
            return;
        }

        // Update completion history before rendering
        this.updateCompletionHistory();

        const todaysProgress = this.getTodaysProgress();
        const categoryStats = this.getCategoryStatistics();
        const streakInfo = this.calculateCompletionStreak();

        this.container.innerHTML = `
            <div class="summary-section">
                <h3>Today's Progress</h3>
                <div class="progress-overview">
                    <div class="summary-stat">
                        <span class="stat-label">Overall Progress</span>
                        <span class="stat-value">${todaysProgress.completedTasks}/${todaysProgress.totalTasks} (${todaysProgress.overallPercentage}%)</span>
                    </div>
                    <div class="summary-stat">
                        <span class="stat-label">Daily Tasks</span>
                        <span class="stat-value">${todaysProgress.dailyTasks.completed}/${todaysProgress.dailyTasks.total} (${todaysProgress.dailyTasks.percentage}%)</span>
                    </div>
                    <div class="summary-stat">
                        <span class="stat-label">Temporary Tasks</span>
                        <span class="stat-value">${todaysProgress.temporaryTasks.completed}/${todaysProgress.temporaryTasks.total} (${todaysProgress.temporaryTasks.percentage}%)</span>
                    </div>
                </div>
            </div>

            <div class="summary-section">
                <h3>Completion Streak</h3>
                <div class="streak-info">
                    <div class="summary-stat">
                        <span class="stat-label">Current Streak</span>
                        <span class="stat-value ${streakInfo.streakActive ? 'streak-active' : ''}">${streakInfo.currentStreak} days</span>
                    </div>
                    <div class="summary-stat">
                        <span class="stat-label">Longest Streak</span>
                        <span class="stat-value">${streakInfo.longestStreak} days</span>
                    </div>
                    <div class="summary-stat">
                        <span class="stat-label">Today's Status</span>
                        <span class="stat-value ${streakInfo.streakActive ? 'status-complete' : 'status-incomplete'}">
                            ${streakInfo.streakActive ? '✓ Complete' : '○ In Progress'}
                        </span>
                    </div>
                </div>
            </div>

            <div class="summary-section">
                <h3>Category Statistics</h3>
                <div class="category-stats">
                    ${categoryStats.length > 0 ? categoryStats.map(stat => `
                        <div class="category-stat-item">
                            <div class="category-stat-header">
                                <span class="category-stat-name">${stat.name}</span>
                                <span class="category-stat-percentage">${stat.completionPercentage}%</span>
                            </div>
                            <div class="category-stat-details">
                                <div class="stat-detail">
                                    <span class="stat-detail-label">Total:</span>
                                    <span class="stat-detail-value">${stat.completedTasks}/${stat.totalTasks}</span>
                                </div>
                                <div class="stat-detail">
                                    <span class="stat-detail-label">Daily:</span>
                                    <span class="stat-detail-value">${stat.dailyTasks.completed}/${stat.dailyTasks.total}</span>
                                </div>
                                <div class="stat-detail">
                                    <span class="stat-detail-label">Temporary:</span>
                                    <span class="stat-detail-value">${stat.temporaryTasks.completed}/${stat.temporaryTasks.total}</span>
                                </div>
                            </div>
                            <div class="progress-bar">
                                <div class="progress-fill" style="width: ${stat.completionPercentage}%"></div>
                            </div>
                        </div>
                    `).join('') : '<div class="no-categories">No categories created yet</div>'}
                </div>
            </div>
        `;
    }

    /**
     * Refresh the summary view with current data
     */
    refresh() {
        this.render();
    }

    /**
     * Get summary data for external use
     * @returns {Object} - Complete summary data
     */
    getSummaryData() {
        this.updateCompletionHistory();
        
        return {
            todaysProgress: this.getTodaysProgress(),
            categoryStatistics: this.getCategoryStatistics(),
            completionStreak: this.calculateCompletionStreak(),
            dailyTaskCompletionPercentage: this.calculateDailyTaskCompletionPercentage()
        };
    }
}
// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SummaryView;
}