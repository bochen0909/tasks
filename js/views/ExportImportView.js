/**
 * Export/Import View - Handles export/import UI rendering and user interactions
 * Provides interface for data backup and restore operations
 */
class ExportImportView {
    constructor() {
        this.exportImportContainer = null;
        this.exportButton = null;
        this.importButton = null;
        this.fileInput = null;
        this.progressContainer = null;
        this.statusMessage = null;
        this.confirmationDialog = null;
        
        this.initializeElements();
        this.bindEvents();
    }

    /**
     * Initialize UI elements
     */
    initializeElements() {
        // Create main container if it doesn't exist
        this.exportImportContainer = document.getElementById('export-import-container');
        if (!this.exportImportContainer) {
            this.createExportImportContainer();
        }
        
        this.findElements();
    }

    /**
     * Create the export/import container and controls
     */
    createExportImportContainer() {
        // Find the export-import-view container
        const viewContainer = document.getElementById('export-import-view');
        if (!viewContainer) {
            console.error('Export/Import view container not found');
            return;
        }

        const container = document.createElement('div');
        container.id = 'export-import-container';
        container.className = 'export-import-container';
        
        container.innerHTML = `
            <div class="export-import-section">
                <h3>Data Backup & Restore</h3>
                <div class="export-import-controls">
                    <div class="export-section">
                        <button id="export-data-btn" class="btn-primary export-btn">
                            <span class="btn-icon">📥</span>
                            Export Data
                        </button>
                        <p class="help-text">Download all your tasks and categories as a backup file</p>
                    </div>
                    
                    <div class="import-section">
                        <input type="file" id="import-file-input" accept=".json" style="display: none;">
                        <button id="import-data-btn" class="btn-secondary import-btn">
                            <span class="btn-icon">📤</span>
                            Import Data
                        </button>
                        <p class="help-text">Restore data from a previously exported backup file</p>
                    </div>
                </div>
                
                <div id="export-import-progress" class="progress-container" style="display: none;">
                    <div class="progress-bar">
                        <div class="progress-fill"></div>
                    </div>
                    <div class="progress-text">Processing...</div>
                </div>
                
                <div id="export-import-status" class="status-message" style="display: none;"></div>
            </div>
            
            <div id="import-confirmation-dialog" class="confirmation-dialog" style="display: none;">
                <div class="dialog-overlay"></div>
                <div class="dialog-content">
                    <h4>Import Data</h4>
                    <div class="dialog-body">
                        <div id="import-preview" class="import-preview"></div>
                        <div class="import-options">
                            <label class="radio-option">
                                <input type="radio" name="import-strategy" value="replace" checked>
                                <span class="radio-label">Replace all existing data</span>
                                <small class="radio-help">This will completely replace your current data with the imported data</small>
                            </label>
                            <label class="radio-option">
                                <input type="radio" name="import-strategy" value="merge">
                                <span class="radio-label">Merge with existing data</span>
                                <small class="radio-help">This will add new items while preserving your existing data</small>
                            </label>
                        </div>
                    </div>
                    <div class="dialog-actions">
                        <button id="confirm-import-btn" class="btn-primary">Import</button>
                        <button id="cancel-import-btn" class="btn-secondary">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        
        // Insert into the export-import-view container
        viewContainer.appendChild(container);
        this.exportImportContainer = container;
    }

    /**
     * Find and cache DOM elements
     */
    findElements() {
        this.exportButton = document.getElementById('export-data-btn');
        this.importButton = document.getElementById('import-data-btn');
        this.fileInput = document.getElementById('import-file-input');
        this.progressContainer = document.getElementById('export-import-progress');
        this.statusMessage = document.getElementById('export-import-status');
        this.confirmationDialog = document.getElementById('import-confirmation-dialog');
        this.importPreview = document.getElementById('import-preview');
        this.confirmImportBtn = document.getElementById('confirm-import-btn');
        this.cancelImportBtn = document.getElementById('cancel-import-btn');
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        if (this.exportButton) {
            this.exportButton.addEventListener('click', () => {
                this.handleExportClick();
            });
        }

        if (this.importButton) {
            this.importButton.addEventListener('click', () => {
                this.handleImportClick();
            });
        }

        if (this.fileInput) {
            this.fileInput.addEventListener('change', (e) => {
                this.handleFileSelection(e);
            });
        }

        if (this.confirmImportBtn) {
            this.confirmImportBtn.addEventListener('click', () => {
                this.handleConfirmImport();
            });
        }

        if (this.cancelImportBtn) {
            this.cancelImportBtn.addEventListener('click', () => {
                this.handleCancelImport();
            });
        }

        // Close dialog when clicking overlay
        if (this.confirmationDialog) {
            this.confirmationDialog.addEventListener('click', (e) => {
                if (e.target.classList.contains('dialog-overlay')) {
                    this.handleCancelImport();
                }
            });
            
            // Handle strategy selection changes
            this.confirmationDialog.addEventListener('change', (e) => {
                if (e.target.name === 'import-strategy') {
                    this.handleStrategyChange(e.target.value);
                }
            });
        }
    }

    /**
     * Handle export button click
     */
    handleExportClick() {
        this.onExportData();
    }

    /**
     * Handle import button click
     */
    handleImportClick() {
        if (this.fileInput) {
            this.fileInput.click();
        }
    }

    /**
     * Handle file selection for import
     * @param {Event} event - File input change event
     */
    handleFileSelection(event) {
        const file = event.target.files[0];
        if (file) {
            this.onFileSelected(file);
        }
    }

    /**
     * Handle import strategy change
     * @param {string} strategy - Selected strategy
     */
    handleStrategyChange(strategy) {
        const replaceOption = document.querySelector('input[name="import-strategy"][value="replace"]');
        const mergeOption = document.querySelector('input[name="import-strategy"][value="merge"]');
        
        if (replaceOption && mergeOption) {
            const replaceLabel = replaceOption.closest('.radio-option');
            const mergeLabel = mergeOption.closest('.radio-option');
            
            if (strategy === 'replace') {
                // Highlight replace option as potentially destructive
                replaceLabel.style.borderColor = 'var(--warning-color)';
                replaceLabel.style.backgroundColor = 'rgba(255, 193, 7, 0.1)';
                mergeLabel.style.borderColor = 'var(--border-light)';
                mergeLabel.style.backgroundColor = 'white';
                
                // Update confirm button text
                if (this.confirmImportBtn) {
                    this.confirmImportBtn.textContent = 'Replace Data';
                    this.confirmImportBtn.style.backgroundColor = 'var(--warning-color)';
                }
            } else {
                // Reset styling for merge option
                replaceLabel.style.borderColor = 'var(--border-light)';
                replaceLabel.style.backgroundColor = 'white';
                mergeLabel.style.borderColor = 'var(--primary-color)';
                mergeLabel.style.backgroundColor = 'rgba(102, 126, 234, 0.1)';
                
                // Reset confirm button
                if (this.confirmImportBtn) {
                    this.confirmImportBtn.textContent = 'Merge Data';
                    this.confirmImportBtn.style.backgroundColor = 'var(--primary-color)';
                }
            }
        }
    }

    /**
     * Handle import confirmation
     */
    handleConfirmImport() {
        const strategyRadio = document.querySelector('input[name="import-strategy"]:checked');
        const strategy = strategyRadio ? strategyRadio.value : 'replace';
        
        this.hideConfirmationDialog();
        this.onImportConfirmed(strategy);
    }

    /**
     * Handle import cancellation
     */
    handleCancelImport() {
        this.hideConfirmationDialog();
        this.clearFileInput();
        this.onImportCancelled();
    }

    /**
     * Show export/import controls
     */
    show() {
        if (this.exportImportContainer) {
            this.exportImportContainer.style.display = 'block';
        }
    }

    /**
     * Hide export/import controls
     */
    hide() {
        if (this.exportImportContainer) {
            this.exportImportContainer.style.display = 'none';
        }
        this.hideConfirmationDialog();
        this.hideProgress();
        this.clearStatus();
    }

    /**
     * Show progress indicator
     * @param {string} message - Progress message
     * @param {number} percentage - Progress percentage (0-100)
     */
    showProgress(message = 'Processing...', percentage = 0) {
        if (this.progressContainer) {
            this.progressContainer.style.display = 'block';
            
            const progressText = this.progressContainer.querySelector('.progress-text');
            const progressFill = this.progressContainer.querySelector('.progress-fill');
            
            if (progressText) {
                progressText.textContent = message;
            }
            
            if (progressFill) {
                progressFill.style.width = `${Math.min(100, Math.max(0, percentage))}%`;
            }
        }
    }

    /**
     * Hide progress indicator
     */
    hideProgress() {
        if (this.progressContainer) {
            this.progressContainer.style.display = 'none';
        }
    }

    /**
     * Show status message
     * @param {string} message - Status message
     * @param {string} type - Message type ('success', 'error', 'info')
     */
    showStatus(message, type = 'info') {
        if (this.statusMessage) {
            this.statusMessage.textContent = message;
            this.statusMessage.className = `status-message ${type}`;
            this.statusMessage.style.display = 'block';
            
            // Auto-hide success messages after 5 seconds
            if (type === 'success') {
                setTimeout(() => {
                    this.clearStatus();
                }, 5000);
            }
        }
    }

    /**
     * Clear status message
     */
    clearStatus() {
        if (this.statusMessage) {
            this.statusMessage.style.display = 'none';
            this.statusMessage.textContent = '';
            this.statusMessage.className = 'status-message';
        }
    }

    /**
     * Show import confirmation dialog with destructive operation warning
     * @param {Object} preview - Import preview data
     */
    showImportConfirmation(preview) {
        if (!this.confirmationDialog || !this.importPreview) {
            return;
        }

        // Populate preview information
        this.importPreview.innerHTML = this.generatePreviewHTML(preview);
        
        // Add warning for replace strategy
        const replaceOption = document.querySelector('input[name="import-strategy"][value="replace"]');
        if (replaceOption) {
            const replaceLabel = replaceOption.closest('.radio-option');
            if (replaceLabel) {
                replaceLabel.style.borderColor = 'var(--warning-color)';
                replaceLabel.style.backgroundColor = 'rgba(255, 193, 7, 0.1)';
            }
        }
        
        // Show dialog
        this.confirmationDialog.style.display = 'flex';
        
        // Focus on confirm button
        if (this.confirmImportBtn) {
            this.confirmImportBtn.focus();
        }
    }

    /**
     * Hide import confirmation dialog
     */
    hideConfirmationDialog() {
        if (this.confirmationDialog) {
            this.confirmationDialog.style.display = 'none';
        }
    }

    /**
     * Generate HTML for import preview
     * @param {Object} preview - Preview data
     * @returns {string} HTML string
     */
    generatePreviewHTML(preview) {
        if (!preview || !preview.success) {
            return `
                <div class="preview-error">
                    <h5>Import Preview Failed</h5>
                    <ul class="error-list">
                        ${(preview?.errors || ['Unknown error']).map(error => 
                            `<li>${this.escapeHtml(error)}</li>`
                        ).join('')}
                    </ul>
                </div>
            `;
        }

        const { metadata, stats, categories, taskCount, historyCount } = preview.preview;
        
        return `
            <div class="preview-success">
                <h5>Import Preview</h5>
                <div class="preview-metadata">
                    <p><strong>Export Date:</strong> ${new Date(metadata.exportDate).toLocaleString()}</p>
                    <p><strong>Version:</strong> ${this.escapeHtml(metadata.version)}</p>
                </div>
                <div class="preview-stats">
                    <div class="stat-item">
                        <span class="stat-number">${stats.categoriesCount}</span>
                        <span class="stat-label">Categories</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number">${taskCount}</span>
                        <span class="stat-label">Tasks</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number">${historyCount}</span>
                        <span class="stat-label">History Entries</span>
                    </div>
                </div>
                ${categories.length > 0 ? `
                    <div class="preview-categories">
                        <h6>Categories to import:</h6>
                        <ul class="category-list">
                            ${categories.slice(0, 5).map(cat => 
                                `<li>${this.escapeHtml(cat.name)}</li>`
                            ).join('')}
                            ${categories.length > 5 ? `<li>... and ${categories.length - 5} more</li>` : ''}
                        </ul>
                    </div>
                ` : ''}
            </div>
        `;
    }

    /**
     * Clear file input
     */
    clearFileInput() {
        if (this.fileInput) {
            this.fileInput.value = '';
        }
    }

    /**
     * Disable export/import controls
     */
    disableControls() {
        if (this.exportButton) this.exportButton.disabled = true;
        if (this.importButton) this.importButton.disabled = true;
    }

    /**
     * Enable export/import controls
     */
    enableControls() {
        if (this.exportButton) this.exportButton.disabled = false;
        if (this.importButton) this.importButton.disabled = false;
    }

    /**
     * Show export success message with filename
     * @param {string} filename - Generated filename
     * @param {Object} stats - Export statistics
     */
    showExportSuccess(filename, stats) {
        const message = `Export successful! Downloaded: ${filename}`;
        this.showStatus(message, 'success');
        
        // Show additional stats if available
        if (stats) {
            const statsMessage = `Exported ${stats.categoriesCount} categories, ${stats.tasksCount} tasks, and ${stats.historyEntriesCount} history entries.`;
            setTimeout(() => {
                this.showStatus(statsMessage, 'info');
            }, 2000);
        }
    }

    /**
     * Show import success message
     * @param {Object} result - Import result
     */
    showImportSuccess(result) {
        const { stats, message } = result;
        this.showStatus(message, 'success');
        
        // Show additional stats if available
        if (stats) {
            const statsMessage = `Imported ${stats.categoriesImported || 0} categories, ${stats.tasksImported || 0} tasks, and ${stats.historyEntriesImported || 0} history entries.`;
            setTimeout(() => {
                this.showStatus(statsMessage, 'info');
            }, 2000);
        }
    }

    /**
     * Show error message
     * @param {string} message - Error message
     * @param {Array} errors - Detailed error list
     */
    showError(message, errors = []) {
        let fullMessage = message;
        if (errors.length > 0) {
            fullMessage += '\n\nDetails:\n' + errors.join('\n');
        }
        this.showStatus(fullMessage, 'error');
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
    onExportData() {
        // To be implemented by controller
        console.log('Export data requested');
    }

    onFileSelected(file) {
        // To be implemented by controller
        console.log('File selected for import:', file.name);
    }

    onImportConfirmed(strategy) {
        // To be implemented by controller
        console.log('Import confirmed with strategy:', strategy);
    }

    onImportCancelled() {
        // To be implemented by controller
        console.log('Import cancelled');
    }
}

// Export for Node.js/Jest testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExportImportView;
}