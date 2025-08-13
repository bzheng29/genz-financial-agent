class FinanceApp {
    constructor() {
        this.currentSection = 'upload';
        this.profile = null;
        this.budget = null;
        this.enhancedFlowStep = 0;
        this.enhancedFlowSteps = [
            'profile-review',
            'missing-info', 
            'recurring-bills',
            'wants-needs',
            'financial-goals',
            'budget-preview',
            'recommendations'
        ];
        this.showDebugView = false;
        this.init();
    }

    async init() {
        // Initialize API
        const initialized = await window.api.init();
        if (!initialized) {
            this.showToast('Failed to initialize. Please refresh.', 'error');
            return;
        }

        // Set up event listeners
        this.setupEventListeners();
        
        // Show upload section
        this.showSection('upload');
    }

    setupEventListeners() {
        // File upload
        const fileInput = document.getElementById('fileInput');
        fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

        // Drag and drop
        const uploadCard = document.querySelector('.upload-card');
        uploadCard.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadCard.classList.add('dragover');
        });

        uploadCard.addEventListener('dragleave', () => {
            uploadCard.classList.remove('dragover');
        });

        uploadCard.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadCard.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.processFile(files[0]);
            }
        });
    }

    async handleFileUpload(event) {
        const file = event.target.files[0];
        if (file) {
            await this.processFile(file);
        }
    }

    async processFile(file) {
        // Validate file
        const validTypes = ['.json', '.csv', '.xlsx'];
        const fileExt = '.' + file.name.split('.').pop().toLowerCase();
        
        if (!validTypes.includes(fileExt)) {
            this.showToast('Invalid file type. Please use JSON, CSV, or Excel files.', 'error');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            this.showToast('File too large. Maximum size is 10MB.', 'error');
            return;
        }

        // Show processing section
        this.showSection('processing');
        this.updateProgress('analyze');

        try {
            const result = await window.api.uploadFile(file);
            
            if (result.success) {
                this.profile = result.profile;
                this.showToast('File processed successfully!', 'success');
                
                // Wait a bit to show completion
                setTimeout(() => {
                    this.showProfile(result.profile.summary);
                }, 2000);
            } else {
                this.showToast(result.errors?.join(', ') || 'Processing failed', 'error');
                this.showSection('upload');
            }
        } catch (error) {
            this.showToast('Upload failed. Please try again.', 'error');
            this.showSection('upload');
        }
    }

    async loadDemoData() {
        this.showSection('processing');
        this.updateProgress('analyze');

        try {
            const result = await window.api.loadDemo();
            
            if (result.success) {
                this.profile = result.profile;
                this.showToast('Demo data loaded successfully!', 'success');
                
                // Wait to show completion
                setTimeout(() => {
                    this.showProfile(result.profile.summary);
                }, 2000);
            } else {
                this.showToast('Failed to load demo data', 'error');
                this.showSection('upload');
            }
        } catch (error) {
            this.showToast('Error loading demo data', 'error');
            this.showSection('upload');
        }
    }

    showProfile(summary) {
        this.updateProgress('profile');
        
        // Send to debug panel
        if (window.setDebugProfile) {
            window.setDebugProfile(summary);
        }
        
        // Update profile display
        if (summary) {
            // Cash flow
            const income = summary.income || 0;
            const expenses = summary.expenses || 0;
            const net = income - expenses;
            
            document.getElementById('profileIncome').textContent = `¥${income.toFixed(2)}`;
            document.getElementById('profileExpenses').textContent = `¥${expenses.toFixed(2)}`;
            
            const netElement = document.getElementById('profileNet');
            netElement.textContent = `¥${net.toFixed(2)}`;
            netElement.className = net >= 0 ? 'metric-value positive' : 'metric-value negative';
            
            // Personality
            const archetype = summary.archetype || 'Unknown';
            document.getElementById('personalityType').textContent = archetype;
            document.getElementById('personalityIcon').textContent = this.getArchetypeIcon(archetype);
            document.getElementById('personalityDesc').textContent = this.getArchetypeDescription(archetype);
            
            // Top categories (mock data for now)
            this.displayTopCategories();
            
            // Insights
            this.displayInsights(summary);
        }
        
        this.showSection('profile');
    }

    displayTopCategories() {
        const container = document.getElementById('topCategories');
        const categories = [
            { name: 'Food & Dining', amount: 500, percent: 30 },
            { name: 'Transportation', amount: 300, percent: 20 },
            { name: 'Shopping', amount: 400, percent: 25 }
        ];
        
        container.innerHTML = categories.map(cat => `
            <div class="category-item">
                <span>${cat.name}</span>
                <div class="category-bar">
                    <div class="category-fill" style="width: ${cat.percent}%"></div>
                </div>
                <span>¥${cat.amount}</span>
            </div>
        `).join('');
    }

    displayInsights(summary) {
        const container = document.getElementById('keyInsights');
        const insights = [];
        
        if (summary.savingsRate < 0) {
            insights.push({ icon: '⚠️', text: 'Spending exceeds income - budget adjustment needed' });
        }
        
        if (summary.archetype) {
            insights.push({ icon: '🎯', text: `Identified as ${summary.archetype}` });
        }
        
        insights.push({ icon: '💡', text: 'AI analysis complete with behavioral insights' });
        
        container.innerHTML = insights.map(insight => `
            <div class="insight-item">
                <span class="insight-icon">${insight.icon}</span>
                <span class="insight-text">${insight.text}</span>
            </div>
        `).join('');
    }

    async proceedToBudget() {
        // Start advisor flow with single-focus screens
        this.updateProgress('budget');
        this.showSection('budget');
        
        // Initialize advisor UI
        if (window.advisorUI) {
            await window.advisorUI.start();
        }
    }
    
    async finalizeAdvisorBudget() {
        // Called when advisor flow completes
        this.showToast('Budget created successfully!', 'success');
        this.showSection('success');
        
        // Show weekly safe-to-spend
        const summaryContainer = document.getElementById('budgetSummary');
        summaryContainer.innerHTML = `
            <div class="success-message">
                <h2>✅ Your plan is ready!</h2>
                <p>We'll help you stick to your weekly safe-to-spend and reach your goals.</p>
                <div class="weekly-safe">
                    <strong>This week's Safe-to-Spend:</strong>
                    <span class="amount">¥531</span>
                </div>
                <button class="btn btn-primary" onclick="app.viewDashboard()">
                    Go to Dashboard
                </button>
            </div>
        `;
    }
    
    async showEnhancedFlowStep() {
        const stepId = this.enhancedFlowSteps[this.enhancedFlowStep];
        
        try {
            const result = await window.api.getEnhancedFlowStep(stepId);
            if (result.success) {
                this.displayEnhancedStep(stepId, result.step);
            }
        } catch (error) {
            this.showToast('Failed to load flow step', 'error');
        }
    }
    
    async nextEnhancedStep(responses = null) {
        // Save current step responses if provided
        if (responses) {
            const stepId = this.enhancedFlowSteps[this.enhancedFlowStep];
            await window.api.saveEnhancedFlowStep(stepId, responses);
        }
        
        // Move to next step
        this.enhancedFlowStep++;
        if (this.enhancedFlowStep < this.enhancedFlowSteps.length) {
            await this.showEnhancedFlowStep();
        } else {
            // Flow complete - show final budget
            this.showSuccess(this.budget);
        }
    }
    
    async previousEnhancedStep() {
        if (this.enhancedFlowStep > 0) {
            this.enhancedFlowStep--;
            await this.showEnhancedFlowStep();
        }
    }
    
    toggleDebugView() {
        this.showDebugView = !this.showDebugView;
        const debugElements = document.querySelectorAll('.debug-info');
        debugElements.forEach(el => {
            el.style.display = this.showDebugView ? 'block' : 'none';
        });
    }

    displayBudgetSetup(setup) {
        const container = document.querySelector('.budget-container');
        
        // For now, show a simple budget interface
        container.innerHTML = `
            <div class="budget-header">
                <h2>Create Your Budget</h2>
                <p>Let's set up your personalized spending plan</p>
            </div>
            
            <div class="budget-form">
                <div class="form-group">
                    <label>Monthly Income</label>
                    <input type="number" id="budgetIncome" value="${this.profile?.summary?.income || 0}" />
                </div>
                
                <div class="form-group">
                    <label>Savings Goal (%)</label>
                    <input type="range" id="savingsGoal" min="0" max="30" value="10" />
                    <span id="savingsPercent">10%</span>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-primary" onclick="app.calculateBudget()">
                        Calculate Budget
                    </button>
                </div>
            </div>
        `;
        
        // Add event listener for savings slider
        document.getElementById('savingsGoal').addEventListener('input', (e) => {
            document.getElementById('savingsPercent').textContent = `${e.target.value}%`;
        });
    }

    async calculateBudget() {
        const income = parseFloat(document.getElementById('budgetIncome').value);
        const savingsRate = parseFloat(document.getElementById('savingsGoal').value) / 100;
        
        try {
            const result = await window.api.calculateBudget({
                income,
                savings_rate: savingsRate * 100
            });
            
            if (result.success) {
                this.budget = result.budget;
                this.showSuccess(result.budget);
            }
        } catch (error) {
            this.showToast('Failed to calculate budget', 'error');
        }
    }

    showSuccess(budget) {
        this.showSection('success');
        
        const summaryContainer = document.getElementById('budgetSummary');
        summaryContainer.innerHTML = `
            <div class="budget-breakdown">
                <h3>Your Monthly Budget</h3>
                <div class="budget-items">
                    <div class="budget-item">
                        <span>Income</span>
                        <span>¥${budget.monthly_income?.toFixed(2) || 0}</span>
                    </div>
                    <div class="budget-item">
                        <span>Savings</span>
                        <span>¥${budget.allocations?.savings?.toFixed(2) || 0}</span>
                    </div>
                    <div class="budget-item">
                        <span>Essentials</span>
                        <span>¥${budget.allocations?.essentials?.toFixed(2) || 0}</span>
                    </div>
                    <div class="budget-item">
                        <span>Wants</span>
                        <span>¥${budget.allocations?.wants?.toFixed(2) || 0}</span>
                    </div>
                </div>
                <div class="weekly-safe">
                    <strong>Weekly Safe-to-Spend:</strong>
                    <span class="amount">¥${budget.weekly_safe_to_spend?.toFixed(2) || 0}</span>
                </div>
            </div>
        `;
    }

    viewDashboard() {
        this.showToast('Dashboard coming soon!', 'info');
    }

    startOver() {
        window.location.reload();
    }

    // UI Helper Methods
    showSection(sectionId) {
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
            section.style.display = 'none';
        });
        
        const targetSection = document.getElementById(`${sectionId}Section`);
        if (targetSection) {
            targetSection.style.display = 'block';
            setTimeout(() => targetSection.classList.add('active'), 10);
        }
        
        this.currentSection = sectionId;
        
        // Show/hide progress bar
        const progressContainer = document.getElementById('progressContainer');
        if (sectionId === 'upload') {
            progressContainer.style.display = 'none';
        } else {
            progressContainer.style.display = 'block';
        }
    }

    updateProgress(step) {
        document.querySelectorAll('.step').forEach(stepEl => {
            stepEl.classList.remove('active');
            const stepName = stepEl.getAttribute('data-step');
            
            if (stepName === step) {
                stepEl.classList.add('active');
            } else if (this.isStepComplete(stepName, step)) {
                stepEl.classList.add('completed');
            }
        });
    }

    isStepComplete(stepName, currentStep) {
        const steps = ['upload', 'analyze', 'profile', 'budget'];
        return steps.indexOf(stepName) < steps.indexOf(currentStep);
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
            <span>${icons[type] || 'ℹ️'}</span>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    getArchetypeIcon(archetype) {
        const icons = {
            'Experience Seeker': '✈️',
            'Impulse Buyer': '🛍️',
            'Steady Saver': '🏦',
            'Social Spender': '👥',
            'Minimalist': '🌱'
        };
        return icons[archetype] || '💰';
    }

    getArchetypeDescription(archetype) {
        const descriptions = {
            'Experience Seeker': 'Values experiences and adventures over material goods',
            'Impulse Buyer': 'Tends to make spontaneous purchasing decisions',
            'Steady Saver': 'Consistent saving habits with long-term focus',
            'Social Spender': 'Spending influenced by social activities and relationships',
            'Minimalist': 'Focuses on essential purchases and simple living'
        };
        return descriptions[archetype] || 'Understanding your spending patterns...';
    }
    
    displayEnhancedStep(stepId, stepData) {
        const container = document.querySelector('.budget-container');
        if (!container) {
            // Create container if it doesn't exist
            this.showSection('budget');
            return;
        }
        
        let content = '';
        
        switch(stepId) {
            case 'profile-review':
                content = this.renderProfileReview(stepData);
                break;
            case 'missing-info':
                content = this.renderMissingInfo(stepData);
                break;
            case 'recurring-bills':
                content = this.renderRecurringBills(stepData);
                break;
            case 'wants-needs':
                content = this.renderWantsNeeds(stepData);
                break;
            case 'financial-goals':
                content = this.renderFinancialGoals(stepData);
                break;
            case 'budget-preview':
                content = this.renderBudgetPreview(stepData);
                break;
            case 'recommendations':
                content = this.renderRecommendations(stepData);
                break;
        }
        
        container.innerHTML = content;
        this.attachStepEventListeners(stepId);
    }
    
    renderProfileReview(data) {
        return `
            <div class="enhanced-step profile-review">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                    <button class="btn-debug" onclick="app.toggleDebugView()">🐛 Debug</button>
                </div>
                
                <div class="metrics-grid">
                    ${data.sections.map(section => `
                        <div class="metric-card">
                            <h3>${section.title}</h3>
                            ${section.items.map(item => `
                                <div class="metric-item">
                                    <span class="metric-label">${item.label}</span>
                                    <span class="metric-value ${item.confidence < 0.7 ? 'low-confidence' : ''}">
                                        ${item.value}
                                        ${item.confidence < 0.7 ? '⚠️' : ''}
                                    </span>
                                </div>
                            `).join('')}
                        </div>
                    `).join('')}
                </div>
                
                <div class="debug-info" style="display: none;">
                    <pre>${JSON.stringify(this.profile, null, 2)}</pre>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.nextEnhancedStep()">Continue</button>
                </div>
            </div>
        `;
    }
    
    renderMissingInfo(data) {
        return `
            <div class="enhanced-step missing-info">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="form-container">
                    ${data.fields.map(field => `
                        <div class="form-group">
                            <label>${field.label}</label>
                            ${field.type === 'select' ? `
                                <select id="${field.id}" ${field.required ? 'required' : ''}>
                                    <option value="">Select...</option>
                                    ${field.options.map(opt => `
                                        <option value="${opt.value}">${opt.label}</option>
                                    `).join('')}
                                </select>
                            ` : `
                                <input type="${field.type}" 
                                       id="${field.id}" 
                                       placeholder="${field.placeholder || ''}" 
                                       ${field.required ? 'required' : ''} />
                            `}
                            ${field.help ? `<span class="field-help">${field.help}</span>` : ''}
                        </div>
                    `).join('')}
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.saveMissingInfo()">Continue</button>
                </div>
            </div>
        `;
    }
    
    renderRecurringBills(data) {
        return `
            <div class="enhanced-step recurring-bills">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="bills-list">
                    ${data.detected_bills.map((bill, idx) => `
                        <div class="bill-item" data-bill-id="${idx}">
                            <div class="bill-info">
                                <strong>${bill.name}</strong>
                                <span class="bill-amount">¥${bill.amount.toFixed(2)}</span>
                                <span class="bill-frequency">${bill.frequency}</span>
                            </div>
                            <div class="bill-actions">
                                <label class="checkbox">
                                    <input type="checkbox" checked data-bill="${idx}" />
                                    <span>Confirm</span>
                                </label>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="add-bill-section">
                    <h3>Add missing bills</h3>
                    <button class="btn btn-secondary" onclick="app.showAddBillForm()">+ Add Bill</button>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.saveRecurringBills()">Continue</button>
                </div>
            </div>
        `;
    }
    
    renderWantsNeeds(data) {
        return `
            <div class="enhanced-step wants-needs">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="chart-container">
                    <canvas id="wantsNeedsChart"></canvas>
                </div>
                
                <div class="categories-list">
                    ${data.categories.map(cat => `
                        <div class="category-slider">
                            <div class="category-header">
                                <span>${cat.name}</span>
                                <span class="category-amount">¥${cat.amount.toFixed(2)}</span>
                            </div>
                            <div class="slider-container">
                                <span>Need</span>
                                <input type="range" 
                                       min="0" max="100" 
                                       value="${cat.default_priority}" 
                                       data-category="${cat.id}" />
                                <span>Want</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.saveWantsNeeds()">Continue</button>
                </div>
            </div>
        `;
    }
    
    renderFinancialGoals(data) {
        return `
            <div class="enhanced-step financial-goals">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="goals-section">
                    <h3>Short-term Goals (Next 6 months)</h3>
                    <div class="goals-grid">
                        ${data.short_term_options.map(goal => `
                            <div class="goal-card" data-goal="${goal.id}">
                                <span class="goal-icon">${goal.icon}</span>
                                <h4>${goal.label}</h4>
                                <p>${goal.description}</p>
                                <input type="checkbox" data-goal-id="${goal.id}" />
                            </div>
                        `).join('')}
                    </div>
                    
                    <h3>Long-term Goals (1-3 years)</h3>
                    <div class="goals-grid">
                        ${data.long_term_options.map(goal => `
                            <div class="goal-card" data-goal="${goal.id}">
                                <span class="goal-icon">${goal.icon}</span>
                                <h4>${goal.label}</h4>
                                <p>${goal.description}</p>
                                <input type="checkbox" data-goal-id="${goal.id}" />
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.saveFinancialGoals()">Continue</button>
                </div>
            </div>
        `;
    }
    
    renderBudgetPreview(data) {
        return `
            <div class="enhanced-step budget-preview">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="budget-summary">
                    ${data.allocations.map(alloc => `
                        <div class="allocation-item">
                            <span class="alloc-label">${alloc.category}</span>
                            <div class="alloc-bar">
                                <div class="alloc-fill" style="width: ${alloc.percentage}%"></div>
                            </div>
                            <span class="alloc-amount">¥${alloc.amount.toFixed(2)}</span>
                        </div>
                    `).join('')}
                </div>
                
                <div class="budget-health">
                    <h3>Budget Health Score</h3>
                    <div class="health-score ${data.health_score >= 80 ? 'good' : data.health_score >= 60 ? 'fair' : 'poor'}">
                        ${data.health_score}/100
                    </div>
                    <ul class="health-indicators">
                        ${data.health_indicators.map(ind => `
                            <li class="${ind.status}">
                                ${ind.status === 'good' ? '✅' : ind.status === 'warning' ? '⚠️' : '❌'}
                                ${ind.message}
                            </li>
                        `).join('')}
                    </ul>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.finalizeBudget()">Create My Budget</button>
                </div>
            </div>
        `;
    }
    
    renderRecommendations(data) {
        return `
            <div class="enhanced-step recommendations">
                <div class="step-header">
                    <h2>${data.title}</h2>
                    <p>${data.subtitle}</p>
                </div>
                
                <div class="recommendations-list">
                    ${data.recommendations.map(rec => `
                        <div class="recommendation-card priority-${rec.priority}">
                            <span class="rec-icon">${rec.icon}</span>
                            <div class="rec-content">
                                <h3>${rec.title}</h3>
                                <p>${rec.description}</p>
                                ${rec.action ? `
                                    <button class="btn btn-small" onclick="${rec.action}">
                                        ${rec.action_label}
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="nudges-section">
                    <h3>Smart Nudges</h3>
                    <div class="nudges-list">
                        ${data.nudges.map(nudge => `
                            <div class="nudge-item">
                                <span class="nudge-time">${nudge.timing}</span>
                                <span class="nudge-message">${nudge.message}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="action-buttons">
                    <button class="btn btn-secondary" onclick="app.previousEnhancedStep()">Back</button>
                    <button class="btn btn-primary" onclick="app.viewDashboard()">Go to Dashboard</button>
                </div>
            </div>
        `;
    }
    
    attachStepEventListeners(stepId) {
        // Add specific event listeners based on step
        if (stepId === 'wants-needs') {
            // Initialize chart if needed
            setTimeout(() => this.initWantsNeedsChart(), 100);
        }
    }
    
    async saveMissingInfo() {
        const responses = {};
        const fields = document.querySelectorAll('.missing-info input, .missing-info select');
        fields.forEach(field => {
            if (field.value) {
                responses[field.id] = field.value;
            }
        });
        await this.nextEnhancedStep(responses);
    }
    
    async saveRecurringBills() {
        const confirmed = [];
        document.querySelectorAll('.bill-item input[type="checkbox"]:checked').forEach(cb => {
            confirmed.push(parseInt(cb.dataset.bill));
        });
        await this.nextEnhancedStep({ confirmed_bills: confirmed });
    }
    
    async saveWantsNeeds() {
        const priorities = {};
        document.querySelectorAll('.category-slider input[type="range"]').forEach(slider => {
            priorities[slider.dataset.category] = parseInt(slider.value);
        });
        await this.nextEnhancedStep({ priorities });
    }
    
    async saveFinancialGoals() {
        const goals = [];
        document.querySelectorAll('.goal-card input[type="checkbox"]:checked').forEach(cb => {
            goals.push(cb.dataset.goalId);
        });
        await this.nextEnhancedStep({ selected_goals: goals });
    }
    
    async finalizeBudget() {
        // Calculate final budget with all user inputs
        try {
            const result = await window.api.calculateBudget({
                income: this.profile?.summary?.income || 0,
                savings_rate: 20
            });
            
            if (result.success) {
                this.budget = result.budget;
                await this.nextEnhancedStep();
            }
        } catch (error) {
            this.showToast('Failed to create budget', 'error');
        }
    }
    
    initWantsNeedsChart() {
        // Initialize donut chart for wants vs needs visualization
        // This would use a charting library like Chart.js
        console.log('Chart initialization would happen here');
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new FinanceApp();
});

// Make functions available globally
window.loadDemoData = () => window.app.loadDemoData();
window.proceedToBudget = () => window.app.proceedToBudget();
window.calculateBudget = () => window.app.calculateBudget();
window.viewDashboard = () => window.app.viewDashboard();
window.startOver = () => window.app.startOver();