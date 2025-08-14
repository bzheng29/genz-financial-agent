/**
 * Modern Finance App
 * Clean, modern UI with smooth transitions
 */

class ModernFinanceApp {
    constructor() {
        this.currentScreen = 'landing';
        this.sessionId = null;
        this.socket = null;
        this.profile = null;
        this.budget = null;
        this.advisorState = null;
        
        this.init();
    }
    
    async init() {
        // Initialize API connection
        await this.initAPI();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Show landing screen
        this.showScreen('landing');
    }
    
    async initAPI() {
        try {
            const response = await fetch('/api/flow/init', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            
            const data = await response.json();
            if (data.success) {
                this.sessionId = data.sessionId;
                this.initSocket();
            }
        } catch (error) {
            console.error('Failed to initialize:', error);
        }
    }
    
    initSocket() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            this.updateConnectionStatus(true);
            this.socket.emit('join-session', this.sessionId);
        });
        
        this.socket.on('disconnect', () => {
            this.updateConnectionStatus(false);
        });
        
        this.socket.on('processing-state', (event) => {
            this.handleProcessingState(event);
        });
    }
    
    setupEventListeners() {
        // File upload
        const fileInput = document.getElementById('fileInput');
        const uploadCard = document.getElementById('fileUpload');
        
        uploadCard?.addEventListener('click', () => fileInput?.click());
        
        fileInput?.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleFileUpload(e.target.files[0]);
            }
        });
        
        // Drag and drop
        uploadCard?.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadCard.classList.add('dragover');
        });
        
        uploadCard?.addEventListener('dragleave', () => {
            uploadCard.classList.remove('dragover');
        });
        
        uploadCard?.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadCard.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                this.handleFileUpload(e.dataTransfer.files[0]);
            }
        });
    }
    
    // Screen Management
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('screen-active');
        });
        
        const screen = document.getElementById(`${screenId}Screen`);
        if (screen) {
            screen.classList.add('screen-active');
        }
        
        this.currentScreen = screenId;
    }
    
    // Flow Control
    startFlow() {
        this.showScreen('upload');
    }
    
    async loadDemo() {
        this.showScreen('processing');
        this.updateProcessingStep('parse');
        
        try {
            const response = await fetch(`/api/upload/demo/${this.sessionId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Socket-ID': this.socket?.id || 'demo'
                }
            });
            
            if (response.ok) {
                // Wait for processing
                setTimeout(() => {
                    this.updateProcessingStep('analyze');
                }, 2000);
                
                setTimeout(() => {
                    this.updateProcessingStep('ai');
                }, 8000);
                
                setTimeout(() => {
                    this.startAdvisorFlow();
                }, 15000);
            }
        } catch (error) {
            this.showToast('Failed to load demo data', 'error');
            this.showScreen('upload');
        }
    }
    
    async handleFileUpload(file) {
        // Validate file
        const validTypes = ['.json', '.csv', '.xlsx'];
        const fileExt = '.' + file.name.split('.').pop().toLowerCase();
        
        if (!validTypes.includes(fileExt)) {
            this.showToast('Please use JSON, CSV, or Excel files', 'error');
            return;
        }
        
        if (file.size > 10 * 1024 * 1024) {
            this.showToast('File too large. Maximum size is 10MB', 'error');
            return;
        }
        
        // Upload file
        this.showScreen('processing');
        this.updateProcessingStep('parse');
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            const response = await fetch(`/api/upload/file/${this.sessionId}`, {
                method: 'POST',
                headers: {
                    'X-Socket-ID': this.socket?.id || 'upload'
                },
                body: formData
            });
            
            if (response.ok) {
                const result = await response.json();
                console.log('Upload response:', result); // Debug log
                
                // Store the full profile
                this.profile = result.profile;
                this.profileSummary = result.summary;
                
                // Send full profile to debug panel
                if (window.setDebugProfile) {
                    console.log('Sending full profile to debug panel');
                    window.setDebugProfile(result.profile);
                }
                
                setTimeout(() => {
                    this.updateProcessingStep('analyze');
                }, 2000);
                
                setTimeout(() => {
                    this.updateProcessingStep('ai');
                }, 8000);
                
                setTimeout(() => {
                    this.startAdvisorFlow();
                }, 15000);
            } else {
                throw new Error('Upload failed');
            }
        } catch (error) {
            this.showToast('Upload failed. Please try again.', 'error');
            this.showScreen('upload');
        }
    }
    
    // Advisor Flow - Redirect to V2
    async startAdvisorFlow() {
        // Create redirect screen in the app container
        const appContainer = document.getElementById('app');
        if (appContainer) {
            appContainer.innerHTML = `
                <div class="screen active" id="redirecting">
                    <div class="redirect-container">
                        <div class="redirect-icon">🎯</div>
                        <h2>Profile Complete!</h2>
                        <p>Redirecting to your personalized budget setup...</p>
                        <div class="loading-spinner"></div>
                    </div>
                </div>
            `;
        }
        
        // Redirect to V2 advisor
        setTimeout(() => {
            window.location.href = `/advisor-v2.html?session=${this.sessionId}`;
        }, 1500);
    }
    
    async loadAdvisorState() {
        try {
            console.log('Loading advisor state for session:', this.sessionId);
            
            const response = await fetch(`/api/advisor-flow/${this.sessionId}/state`);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const result = await response.json();
            console.log('Advisor state result:', result);
            
            if (result.success && result.data) {
                this.advisorState = result.data;
                
                // Send advisor state to debug panel
                if (window.setDebugCalculations) {
                    window.setDebugCalculations(result.data);
                }
                
                this.renderAdvisorState(result.data);
            } else {
                throw new Error(result.error || 'No advisor data');
            }
        } catch (error) {
            console.error('Failed to load advisor flow:', error);
            this.showToast(`Failed to load advisor flow: ${error.message}`, 'error');
            
            // Fallback to upload screen
            setTimeout(() => {
                this.showScreen('upload');
            }, 2000);
        }
    }
    
    renderAdvisorState(state) {
        const container = document.getElementById('advisorContainer');
        if (!container) return;
        
        let content = '';
        
        switch(state.type) {
            case 'welcome':
                content = this.renderWelcomeState(state);
                break;
            case 'single-choice':
                content = this.renderSingleChoice(state);
                break;
            case 'number-input':
                content = this.renderNumberInput(state);
                break;
            case 'yes-no-amount':
                content = this.renderYesNoAmount(state);
                break;
            case 'confirm-edit':
                content = this.renderConfirmEdit(state);
                break;
            case 'multi-input':
                content = this.renderMultiInput(state);
                break;
            case 'debt-collection':
                content = this.renderDebtCollection(state);
                break;
            case 'multi-select-amounts':
                content = this.renderMultiSelectAmounts(state);
                break;
            case 'savings-setup':
                content = this.renderSavingsSetup(state);
                break;
            case 'time-range':
                content = this.renderTimeRange(state);
                break;
            case 'toggle':
                content = this.renderToggle(state);
                break;
            case 'day-time':
                content = this.renderDayTime(state);
                break;
            case 'review':
                content = this.renderReview(state);
                break;
            default:
                // For debugging - this shouldn't normally show
                console.warn('Unknown state type:', state.type);
                content = this.renderGenericState(state);
        }
        
        container.innerHTML = content;
        this.attachAdvisorListeners();
    }
    
    renderWelcomeState(state) {
        return `
            <div class="advisor-card">
                <div class="welcome-content">
                    <h1 class="gradient-text">${state.title}</h1>
                    
                    <div class="welcome-bullets">
                        ${state.bullets.map(bullet => `
                            <div class="bullet-item">
                                <span class="bullet-icon">✓</span>
                                <span>${bullet}</span>
                            </div>
                        `).join('')}
                    </div>
                    
                    <div class="time-estimate">
                        <span>⏱️ ${state.timeEstimate}</span>
                    </div>
                    
                    <button class="btn btn-primary btn-large" onclick="app.submitAdvisorResponse({action: 'continue'})">
                        ${state.action.label}
                        <svg class="btn-icon" width="20" height="20" viewBox="0 0 20 20" fill="none">
                            <path d="M7 10h6m0 0l-3-3m3 3l-3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }
    
    renderSingleChoice(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                ${state.subtitle ? `<p class="question-subtitle">${state.subtitle}</p>` : ''}
                
                <div class="choice-grid">
                    ${state.options.map(option => `
                        <label class="choice-item" data-choice="${option.id}">
                            <input type="radio" name="choice" value="${option.id}">
                            ${option.icon ? `<span class="choice-icon">${option.icon}</span>` : ''}
                            <div class="choice-content">
                                <div class="choice-label">${option.label}</div>
                                ${option.description ? `<div class="choice-description">${option.description}</div>` : ''}
                            </div>
                        </label>
                    `).join('')}
                </div>
                
                ${state.microExplainer ? `
                    <div class="micro-explainer">
                        <span>💡</span>
                        <span>${state.microExplainer}</span>
                    </div>
                ` : ''}
                
                <button class="btn btn-primary" id="continueBtn" onclick="app.submitChoice()" disabled>
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderNumberInput(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                
                ${state.detected ? `
                    <div class="detected-value">
                        <span>We detected:</span>
                        <strong>¥${state.detected.value.toFixed(2)}</strong>
                        <span class="confidence-badge ${state.detected.confidence < 0.7 ? 'low' : 'high'}">
                            ${state.detected.confidence < 0.7 ? 'Low confidence' : 'High confidence'}
                        </span>
                    </div>
                ` : ''}
                
                <div class="input-field">
                    <div class="input-wrapper">
                        <span class="input-prefix">¥</span>
                        <input type="number" 
                               class="input-control with-prefix" 
                               id="amountInput"
                               placeholder="0"
                               value="${state.detected ? state.detected.value : ''}">
                    </div>
                    
                    ${state.input?.presets ? `
                        <div class="preset-buttons">
                            ${state.input.presets.map(preset => `
                                <button class="btn btn-secondary" onclick="app.adjustAmount('${preset}')">
                                    ${preset}
                                </button>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>
                
                ${state.alternatives ? `
                    <div class="alternatives">
                        ${state.alternatives.map(alt => `
                            <button class="btn btn-ghost" onclick="app.useAlternative('${alt.type}')">
                                ${alt.label}
                            </button>
                        `).join('')}
                    </div>
                ` : ''}
                
                ${state.transparency ? `
                    <div class="transparency-note">
                        <span>🔒</span>
                        <span>${state.transparency}</span>
                    </div>
                ` : ''}
                
                <button class="btn btn-primary" onclick="app.submitAmount()">
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderSavingsSetup(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                
                <div class="range-slider">
                    <div class="range-label">
                        <span>${state.savingsFloor.label}</span>
                        <span class="range-value">¥<span id="savingsValue">${state.savingsFloor.default}</span></span>
                    </div>
                    <input type="range" 
                           class="range-track"
                           id="savingsSlider"
                           min="${state.savingsFloor.min}"
                           max="${state.savingsFloor.max}"
                           value="${state.savingsFloor.default}"
                           step="${state.savingsFloor.step}">
                </div>
                
                ${state.topGoal ? `
                    <div class="goal-section">
                        <label class="input-label">
                            ${state.topGoal.label}
                            ${state.topGoal.optional ? '<span class="optional">(Optional)</span>' : ''}
                        </label>
                        <div class="choice-grid">
                            ${state.topGoal.options.map(goal => `
                                <label class="choice-item compact">
                                    <input type="radio" name="goal" value="${goal.id}">
                                    <span class="choice-icon">${goal.icon}</span>
                                    <span class="choice-label">${goal.label}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
                
                ${state.explainer ? `
                    <div class="explainer-note">
                        <span>💡</span>
                        <span>${state.explainer}</span>
                    </div>
                ` : ''}
                
                <button class="btn btn-primary" onclick="app.submitSavings()">
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderReview(state) {
        // Helper function to format currency
        const formatCurrency = (num) => {
            const value = parseFloat(num) || 0;
            return Math.round(value).toLocaleString();
        };
        
        const budget = state.monthlyPlan.formula;
        const weeklyAmount = parseFloat(state.weeklyNumber.amount) || 0;
        const hasPositiveBudget = parseFloat(budget.wants) > 0;
        
        // Calculate percentages
        const total = parseFloat(budget.income) || 1;
        const savingsPercent = Math.round((parseFloat(budget.savings) / total) * 100);
        const essentialsPercent = Math.round((parseFloat(budget.essentials) / total) * 100);
        const wantsPercent = Math.round((parseFloat(budget.wants) / total) * 100);
        
        return `
            <div class="advisor-card review-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h1 class="question-title">${state.title}</h1>
                
                <div class="budget-visual">
                    <!-- Monthly Income Display -->
                    <div class="income-header">
                        <div class="income-label">Monthly Income</div>
                        <div class="income-amount">¥${formatCurrency(budget.income)}</div>
                    </div>
                    
                    <!-- Visual Budget Breakdown -->
                    <div class="budget-breakdown">
                        ${parseFloat(budget.savings) > 0 ? `
                        <div class="budget-category savings">
                            <div class="category-header">
                                <span class="category-icon">💰</span>
                                <span class="category-name">Savings</span>
                                <span class="category-percent">${savingsPercent}%</span>
                            </div>
                            <div class="category-amount">¥${formatCurrency(budget.savings)}</div>
                            <div class="category-bar">
                                <div class="bar-fill savings-fill" style="width: ${savingsPercent}%"></div>
                            </div>
                        </div>
                        ` : ''}
                        
                        ${parseFloat(budget.essentials) > 0 ? `
                        <div class="budget-category essentials">
                            <div class="category-header">
                                <span class="category-icon">🏠</span>
                                <span class="category-name">Essentials</span>
                                <span class="category-percent">${essentialsPercent}%</span>
                            </div>
                            <div class="category-amount">¥${formatCurrency(budget.essentials)}</div>
                            <div class="category-bar">
                                <div class="bar-fill essentials-fill" style="width: ${essentialsPercent}%"></div>
                            </div>
                        </div>
                        ` : ''}
                        
                        ${parseFloat(budget.wants) > 0 ? `
                        <div class="budget-category wants">
                            <div class="category-header">
                                <span class="category-icon">🎯</span>
                                <span class="category-name">Flexible Spending</span>
                                <span class="category-percent">${wantsPercent}%</span>
                            </div>
                            <div class="category-amount">¥${formatCurrency(budget.wants)}</div>
                            <div class="category-bar">
                                <div class="bar-fill wants-fill" style="width: ${wantsPercent}%"></div>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                    
                    <!-- Weekly Safe to Spend Highlight -->
                    <div class="weekly-card ${hasPositiveBudget ? 'positive' : 'warning'}">
                        <div class="weekly-header">
                            <span class="weekly-icon">${hasPositiveBudget ? '✨' : '⚠️'}</span>
                            <span class="weekly-label">${state.weeklyNumber.label}</span>
                        </div>
                        <div class="weekly-amount">¥${formatCurrency(weeklyAmount)}</div>
                        <div class="weekly-note">${state.weeklyNumber.note}</div>
                    </div>
                    
                    ${!hasPositiveBudget ? `
                    <div class="budget-warning">
                        <div class="warning-icon">💡</div>
                        <div class="warning-text">
                            <strong>Budget needs adjustment</strong>
                            <p>Your expenses exceed your income. Consider reducing non-essential spending or finding ways to increase income.</p>
                        </div>
                    </div>
                    ` : ''}
                </div>
                
                <div class="review-actions">
                    <button class="btn btn-primary btn-large" onclick="app.commitBudget()">
                        ${state.actions[0].label}
                    </button>
                    <button class="btn btn-ghost" onclick="app.adjustBudget()">
                        ${state.actions[1].label}
                    </button>
                </div>
            </div>
        `;
    }
    
    renderYesNoAmount(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                
                <div class="choice-grid">
                    <button class="choice-item" onclick="app.selectYesNo('yes')">
                        <span class="choice-label">Yes</span>
                    </button>
                    <button class="choice-item" onclick="app.selectYesNo('no')">
                        <span class="choice-label">No</span>
                    </button>
                </div>
                
                <div id="amountFollowUp" style="display: none;">
                    <div class="input-field">
                        <label class="input-label">${state.ifYes?.followUp || 'Amount'}</label>
                        <div class="input-wrapper">
                            <span class="input-prefix">¥</span>
                            <input type="number" class="input-control with-prefix" id="yesAmount" placeholder="0">
                        </div>
                    </div>
                </div>
                
                <button class="btn btn-primary" id="yesNoContinue" disabled>
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderMultiSelectAmounts(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                ${state.subtitle ? `<p class="question-subtitle">${state.subtitle}</p>` : ''}
                
                <div class="multi-select-grid">
                    ${state.options.map(option => `
                        <div class="select-item">
                            <label class="checkbox-label">
                                <input type="checkbox" value="${option.id}" ${option.preSelected ? 'checked' : ''}>
                                <span class="option-icon">${option.icon}</span>
                                <span class="option-label">${option.label}</span>
                            </label>
                        </div>
                    `).join('')}
                </div>
                
                ${state.note ? `
                    <div class="info-note">
                        <span>💡</span>
                        <span>${state.note}</span>
                    </div>
                ` : ''}
                
                <button class="btn btn-primary" onclick="app.submitMultiSelect()">
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderToggle(state) {
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title}</h2>
                ${state.description ? `<p class="question-subtitle">${state.description}</p>` : ''}
                
                <div class="toggle-container">
                    <label class="toggle-switch">
                        <input type="checkbox" id="toggleInput" ${state.recommended ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                    <span class="toggle-label">${state.recommended ? 'Recommended' : 'Optional'}</span>
                </div>
                
                <button class="btn btn-primary" onclick="app.submitToggle()">
                    ${state.action.label}
                </button>
            </div>
        `;
    }
    
    renderGenericState(state) {
        // Fallback for unimplemented states - render basic UI instead of JSON
        return `
            <div class="advisor-card">
                ${state.progress ? this.renderProgress(state.progress) : ''}
                
                <h2 class="question-title">${state.title || 'Question'}</h2>
                ${state.subtitle ? `<p class="question-subtitle">${state.subtitle}</p>` : ''}
                
                <div class="info-note">
                    <span>ℹ️</span>
                    <span>This step is being processed. Click continue to proceed.</span>
                </div>
                
                <button class="btn btn-primary" onclick="app.submitAdvisorResponse({action: 'continue'})">
                    Continue
                </button>
            </div>
        `;
    }
    
    renderProgress(progress) {
        return `
            <div class="advisor-progress">
                <div class="advisor-progress-bar">
                    <div class="advisor-progress-fill" style="width: ${progress.percentage}%"></div>
                </div>
                <div class="advisor-progress-text">
                    <span>Step ${progress.current} of ${progress.total}</span>
                    <span class="time-left">${progress.timeLeft}</span>
                </div>
            </div>
        `;
    }
    
    attachAdvisorListeners() {
        // Choice selection
        document.querySelectorAll('.choice-item').forEach(item => {
            item.addEventListener('click', (e) => {
                // Don't trigger if clicking the radio button itself
                if (e.target.type !== 'radio') {
                    const radio = item.querySelector('input[type="radio"]');
                    if (radio) {
                        radio.checked = true;
                    }
                }
                
                // Update visual selection
                document.querySelectorAll('.choice-item').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
                
                // Enable continue button
                const continueBtn = document.getElementById('continueBtn');
                if (continueBtn) {
                    continueBtn.disabled = false;
                }
            });
        });
        
        // Also handle direct radio button clicks
        document.querySelectorAll('input[name="choice"]').forEach(radio => {
            radio.addEventListener('change', () => {
                const parent = radio.closest('.choice-item');
                if (parent) {
                    document.querySelectorAll('.choice-item').forEach(i => i.classList.remove('selected'));
                    parent.classList.add('selected');
                }
                
                const continueBtn = document.getElementById('continueBtn');
                if (continueBtn) {
                    continueBtn.disabled = false;
                }
            });
        });
        
        // Range slider
        const savingsSlider = document.getElementById('savingsSlider');
        if (savingsSlider) {
            savingsSlider.addEventListener('input', (e) => {
                const valueDisplay = document.getElementById('savingsValue');
                if (valueDisplay) {
                    valueDisplay.textContent = e.target.value;
                }
            });
        }
    }
    
    submitChoice() {
        const selected = document.querySelector('input[name="choice"]:checked');
        if (selected) {
            this.submitAdvisorResponse({ choice: selected.value });
        } else {
            this.showToast('Please select an option', 'error');
        }
    }
    
    async submitAdvisorResponse(response) {
        try {
            // Show loading state
            const btn = document.querySelector('.btn-primary');
            if (btn) {
                btn.disabled = true;
                btn.textContent = 'Processing...';
            }
            
            const res = await fetch(`/api/advisor-flow/${this.sessionId}/response`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    state: this.advisorState.state, 
                    response 
                })
            });
            
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            
            const result = await res.json();
            if (result.success) {
                if (result.nextState === 'S10' && result.data && result.data.type === 'review') {
                    // Last step - show review
                    this.advisorState = result.data;
                    this.renderAdvisorState(result.data);
                } else if (result.data) {
                    this.advisorState = result.data;
                    this.renderAdvisorState(result.data);
                } else {
                    // Flow complete
                    this.showSuccessScreen();
                }
            } else {
                throw new Error(result.error || 'Failed to process');
            }
        } catch (error) {
            console.error('Advisor response error:', error);
            this.showToast(`Failed to process response: ${error.message}`, 'error');
            
            // Re-enable button
            const btn = document.querySelector('.btn-primary');
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Continue';
            }
        }
    }
    
    submitAmount() {
        const amount = document.getElementById('amountInput')?.value;
        if (amount) {
            this.submitAdvisorResponse({ amount: parseFloat(amount) });
        }
    }
    
    adjustAmount(adjustment) {
        const input = document.getElementById('amountInput');
        if (input) {
            const current = parseFloat(input.value) || 0;
            const adjust = parseFloat(adjustment);
            input.value = Math.max(0, current + adjust);
        }
    }
    
    submitSavings() {
        const savings = document.getElementById('savingsSlider')?.value;
        const goal = document.querySelector('input[name="goal"]:checked')?.value;
        
        this.submitAdvisorResponse({
            savings_floor: parseFloat(savings),
            top_goal: goal || null
        });
    }
    
    selectYesNo(answer) {
        this.selectedYesNo = answer;
        document.querySelectorAll('.choice-item').forEach(btn => {
            btn.classList.remove('selected');
        });
        event.target.closest('.choice-item').classList.add('selected');
        
        const followUp = document.getElementById('amountFollowUp');
        const continueBtn = document.getElementById('yesNoContinue');
        
        if (answer === 'yes' && followUp) {
            followUp.style.display = 'block';
            continueBtn.disabled = false;
            continueBtn.onclick = () => {
                const amount = document.getElementById('yesAmount')?.value;
                this.submitAdvisorResponse({ 
                    answer: 'yes', 
                    amount: amount ? parseFloat(amount) : 0 
                });
            };
        } else {
            if (followUp) followUp.style.display = 'none';
            continueBtn.disabled = false;
            continueBtn.onclick = () => {
                this.submitAdvisorResponse({ answer: 'no' });
            };
        }
    }
    
    submitMultiSelect() {
        const selected = [];
        document.querySelectorAll('.multi-select-grid input[type="checkbox"]:checked').forEach(cb => {
            selected.push(cb.value);
        });
        this.submitAdvisorResponse({ selected: selected, amounts: {} });
    }
    
    submitToggle() {
        const enabled = document.getElementById('toggleInput')?.checked;
        this.submitAdvisorResponse({ enabled });
    }
    
    commitBudget() {
        this.showSuccessScreen();
    }
    
    showSuccessScreen() {
        this.showScreen('success');
        
        // Update values
        document.getElementById('weeklySafeAmount').textContent = '¥531';
        document.getElementById('monthlySavings').textContent = '¥500';
    }
    
    goToDashboard() {
        this.showToast('Dashboard coming soon!', 'info');
    }
    
    adjustPlan() {
        this.startAdvisorFlow();
    }
    
    // Processing Updates
    handleProcessingState(event) {
        const { state, data } = event;
        
        if (data) {
            document.getElementById('processingTitle').textContent = data.title || 'Processing...';
            document.getElementById('processingSubtitle').textContent = data.subtitle || '';
            
            if (data.progress && data.progress !== 'indeterminate') {
                document.getElementById('progressFill').style.width = `${data.progress}%`;
            }
        }
    }
    
    updateProcessingStep(step) {
        document.querySelectorAll('.step-item').forEach(item => {
            if (item.dataset.step === step) {
                item.classList.add('complete');
                item.querySelector('.step-icon').textContent = '✓';
            }
        });
        
        // Update progress bar
        const progress = step === 'parse' ? 33 : step === 'analyze' ? 66 : 100;
        document.getElementById('progressFill').style.width = `${progress}%`;
    }
    
    // Utilities
    updateConnectionStatus(connected) {
        const statusDot = document.querySelector('.status-dot');
        const statusText = document.querySelector('.status-text');
        
        if (connected) {
            statusDot?.classList.add('connected');
            if (statusText) statusText.textContent = 'Connected';
        } else {
            statusDot?.classList.remove('connected');
            if (statusText) statusText.textContent = 'Disconnected';
        }
    }
    
    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
            success: '✅',
            error: '❌',
            info: 'ℹ️'
        };
        
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
            <span class="toast-message">${message}</span>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
    
    connectBank() {
        this.showToast('Bank connection coming soon!', 'info');
    }
    
    useAlternative(type) {
        if (type === 'auto') {
            this.submitAdvisorResponse({ useEstimate: true });
        } else if (type === 'range') {
            this.showToast('Range input coming soon!', 'info');
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ModernFinanceApp();
});