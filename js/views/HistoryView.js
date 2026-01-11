/**
 * History View - Handles task history UI rendering and user interactions
 */
class HistoryView {
    constructor() {
        this.historyListElement = document.getElementById('history-list');
        this.historyFiltersElement = document.getElementById('history-filters');
        this.historyEntries = [];
        this.categories = [];
        
        this.initializeHistoryUI();
    }

    /**
     * Initialize history UI elements
     */
    initializeHistoryUI() {
        // History UI will be dynamically created
        this.createHistoryContainer();
    }

    /**
     * Create the main history container if it doesn't exist
     */
    createHistoryContainer() {
        if (!this.historyListElement) {
            // Create history container if it doesn't exist
            const mainContent = document.querySelector('.main-content') || document.body;
            
            const historyContainer = document.createElement('div');
            historyContainer.id = 'history-container';
            historyContainer.className = 'history-container';
            historyContainer.style.display = 'none'; // Initially hidden
            
            historyContainer.innerHTML = `
                <div class="history-header">
                    <h2>Task Execution History</h2>
                    <button id="back-to-tasks" class="back-btn">← Back to Tasks</button>
                </div>
                <div id="history-filters" class="history-filters">
                    <!-- Filters will be added here -->
                </div>
                <div id="history-list" class="history-list">
                    <!-- History entries will be added here -->
                </div>
            `;
            
            mainContent.appendChild(historyContainer);
            
            // Update references
            this.historyListElement = document.getElementById('history-list');
            this.historyFiltersElement = document.getElementById('history-filters');
            
            // Bind back button
            const backButton = document.getElementById('back-to-tasks');
            if (backButton) {
                backButton.addEventListener('click', () => {
                    this.onBackToTasks();
                });
            }
        }
    }

    /**
     * Show the history view
     */
    show() {
        const historyContainer = document.getElementById('history-container');
        const tasksContainer = document.getElementById('tasks-container') || document.querySelector('.main-content');
        
        if (historyContainer) {
            historyContainer.style.display = 'block';
        }
        
        // Hide other views
        if (tasksContainer && tasksContainer.id !== 'history-container') {
            tasksContainer.style.display = 'none';
        }
    }

    /**
     * Hide the history view
     */
    hide() {
        const historyContainer = document.getElementById('history-container');
        const tasksContainer = document.getElementById('tasks-container') || document.querySelector('.main-content');
        
        if (historyContainer) {
            historyContainer.style.display = 'none';
        }
        
        // Show main tasks view
        if (tasksContainer && tasksContainer.id !== 'history-container') {
            tasksContainer.style.display = 'block';
        }
    }

    /**
     * Render history entries with filters
     * @param {Array<TaskHistory>} historyEntries - Array of history instances
     * @param {Array<Category>} categories - Array of category instances
     */
    render(historyEntries, categories) {
        this.historyEntries = historyEntries;
        this.categories = categories;

        if (!this.historyListElement || !this.historyFiltersElement) {
            console.error('History elements not found');
            return;
        }

        // Render filters
        this.renderFilters(categories);
        
        // Render history entries
        this.renderHistoryEntries(historyEntries);
    }

    /**
     * Render filter controls
     * @param {Array<Category>} categories - Array of category instances
     */
    renderFilters(categories) {
        const filtersHTML = `
            <div class="filter-group">
                <label for="date-range-start">From:</label>
                <input type="date" id="date-range-start" class="date-filter">
                
                <label for="date-range-end">To:</label>
                <input type="date" id="date-range-end" class="date-filter">
                
                <label for="category-filter">Category:</label>
                <select id="category-filter" class="category-filter">
                    <option value="">All Categories</option>
                    ${categories.map(cat => 
                        `<option value="${cat.id}">${this.escapeHtml(cat.name)}</option>`
                    ).join('')}
                </select>
                
                <label for="action-filter">Action:</label>
                <select id="action-filter" class="action-filter">
                    <option value="">All Actions</option>
                    <option value="completed">Completed</option>
                    <option value="uncompleted">Uncompleted</option>
                </select>
                
                <button id="apply-filters" class="apply-filters-btn">Apply Filters</button>
                <button id="clear-filters" class="clear-filters-btn">Clear</button>
            </div>
        `;
        
        this.historyFiltersElement.innerHTML = filtersHTML;
        
        // Bind filter events
        this.bindFilterEvents();
    }

    /**
     * Render history entries
     * @param {Array<TaskHistory>} historyEntries - Array of history instances
     */
    renderHistoryEntries(historyEntries) {
        if (historyEntries.length === 0) {
            this.historyListElement.innerHTML = '<p class="no-history">No history entries found.</p>';
            return;
        }

        // Group entries by date for better organization
        const groupedEntries = this.groupEntriesByDate(historyEntries);
        
        let historyHTML = '';
        
        Object.keys(groupedEntries).sort((a, b) => new Date(b) - new Date(a)).forEach(date => {
            const entries = groupedEntries[date];
            const formattedDate = this.formatDate(date);
            
            historyHTML += `
                <div class="history-date-group">
                    <h3 class="history-date">${formattedDate}</h3>
                    <div class="history-entries">
                        ${entries.map(entry => this.createHistoryEntryElement(entry)).join('')}
                    </div>
                </div>
            `;
        });
        
        this.historyListElement.innerHTML = historyHTML;
    }

    /**
     * Group history entries by date
     * @param {Array<TaskHistory>} entries - History entries
     * @returns {Object} - Entries grouped by date
     */
    groupEntriesByDate(entries) {
        const grouped = {};
        
        entries.forEach(entry => {
            const date = entry.timestamp.split('T')[0]; // Get date part only
            
            if (!grouped[date]) {
                grouped[date] = [];
            }
            
            grouped[date].push(entry);
        });
        
        // Sort entries within each date by timestamp (newest first)
        Object.keys(grouped).forEach(date => {
            grouped[date].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        });
        
        return grouped;
    }

    /**
     * Create a history entry element
     * @param {TaskHistory} entry - History entry instance
     * @returns {string} - HTML string for history entry
     */
    createHistoryEntryElement(entry) {
        const actionClass = entry.action === 'completed' ? 'completed' : 'uncompleted';
        const actionIcon = entry.action === 'completed' ? '✓' : '✗';
        const time = this.formatTime(entry.timestamp);
        
        return `
            <div class="history-entry ${actionClass}" data-entry-id="${entry.id}">
                <div class="history-entry-icon">
                    <span class="action-icon">${actionIcon}</span>
                </div>
                <div class="history-entry-content">
                    <div class="history-entry-main">
                        <span class="task-description">${this.escapeHtml(entry.taskDescription)}</span>
                        <span class="action-text">${entry.action}</span>
                    </div>
                    <div class="history-entry-meta">
                        <span class="category-name">${this.escapeHtml(entry.categoryName)}</span>
                        <span class="timestamp">${time}</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * Bind filter event handlers
     */
    bindFilterEvents() {
        const applyFiltersBtn = document.getElementById('apply-filters');
        const clearFiltersBtn = document.getElementById('clear-filters');
        
        if (applyFiltersBtn) {
            applyFiltersBtn.addEventListener('click', () => {
                this.handleApplyFilters();
            });
        }
        
        if (clearFiltersBtn) {
            clearFiltersBtn.addEventListener('click', () => {
                this.handleClearFilters();
            });
        }
        
        // Apply filters on Enter key in date inputs
        const dateInputs = this.historyFiltersElement.querySelectorAll('.date-filter');
        dateInputs.forEach(input => {
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handleApplyFilters();
                }
            });
        });
    }

    /**
     * Handle apply filters action
     */
    handleApplyFilters() {
        const startDate = document.getElementById('date-range-start')?.value;
        const endDate = document.getElementById('date-range-end')?.value;
        const categoryId = document.getElementById('category-filter')?.value;
        const action = document.getElementById('action-filter')?.value;
        
        const filters = {
            startDate: startDate || null,
            endDate: endDate || null,
            categoryId: categoryId || null,
            action: action || null
        };
        
        this.onApplyFilters(filters);
    }

    /**
     * Handle clear filters action
     */
    handleClearFilters() {
        document.getElementById('date-range-start').value = '';
        document.getElementById('date-range-end').value = '';
        document.getElementById('category-filter').value = '';
        document.getElementById('action-filter').value = '';
        
        this.onClearFilters();
    }

    /**
     * Show daily task completion patterns
     * @param {Object} patterns - Daily task patterns data
     */
    showDailyTaskPatterns(patterns) {
        // Create patterns section if it doesn't exist
        let patternsSection = document.getElementById('daily-patterns');
        if (!patternsSection) {
            patternsSection = document.createElement('div');
            patternsSection.id = 'daily-patterns';
            patternsSection.className = 'daily-patterns';
            this.historyListElement.parentNode.insertBefore(patternsSection, this.historyListElement);
        }
        
        if (Object.keys(patterns).length === 0) {
            patternsSection.innerHTML = '<p class="no-patterns">No daily task patterns found.</p>';
            return;
        }
        
        let patternsHTML = '<h3>Daily Task Completion Patterns</h3>';
        
        Object.keys(patterns).forEach(taskId => {
            const pattern = patterns[taskId];
            const dates = Object.keys(pattern.dates).sort();
            
            patternsHTML += `
                <div class="pattern-item">
                    <h4>${this.escapeHtml(pattern.taskDescription)} (${this.escapeHtml(pattern.categoryName)})</h4>
                    <div class="pattern-timeline">
                        ${dates.map(date => {
                            const dayActions = pattern.dates[date];
                            const lastAction = dayActions[dayActions.length - 1];
                            const isCompleted = lastAction.action === 'completed';
                            const statusClass = isCompleted ? 'completed' : 'uncompleted';
                            
                            return `
                                <div class="pattern-day ${statusClass}" title="${date}: ${lastAction.action}">
                                    <span class="day-date">${this.formatShortDate(date)}</span>
                                    <span class="day-status">${isCompleted ? '✓' : '✗'}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        });
        
        patternsSection.innerHTML = patternsHTML;
    }

    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        let errorElement = document.getElementById('history-error');
        if (!errorElement) {
            errorElement = document.createElement('div');
            errorElement.id = 'history-error';
            errorElement.className = 'error-message';
            this.historyListElement.parentNode.insertBefore(errorElement, this.historyListElement);
        }

        errorElement.textContent = message;
        errorElement.style.display = 'block';

        setTimeout(() => {
            errorElement.style.display = 'none';
        }, 3000);
    }

    /**
     * Clear any error messages
     */
    clearError() {
        const errorElement = document.getElementById('history-error');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
    }

    /**
     * Format date for display
     * @param {string} dateString - ISO date string
     * @returns {string} - Formatted date
     */
    formatDate(dateString) {
        const date = new Date(dateString);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        if (dateString === today.toISOString().split('T')[0]) {
            return 'Today';
        } else if (dateString === yesterday.toISOString().split('T')[0]) {
            return 'Yesterday';
        } else {
            return date.toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            });
        }
    }

    /**
     * Format time for display
     * @param {string} timestamp - ISO timestamp string
     * @returns {string} - Formatted time
     */
    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true
        });
    }

    /**
     * Format short date for patterns
     * @param {string} dateString - ISO date string
     * @returns {string} - Short formatted date
     */
    formatShortDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric' 
        });
    }

    /**
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} - Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Event handlers - to be set by controller
     */
    onApplyFilters(filters) {
        console.log('Apply filters:', filters);
    }

    onClearFilters() {
        console.log('Clear filters');
    }

    onBackToTasks() {
        console.log('Back to tasks');
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HistoryView;
}