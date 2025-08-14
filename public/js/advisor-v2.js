/**
 * Advisor V2 - Minimalist, Intelligent UI
 * One-ask-per-screen with profile-powered intelligence
 */

class AdvisorV2 {
    constructor(containerId, sessionId) {
        this.container = document.getElementById(containerId);
        this.sessionId = sessionId;
        this.currentStep = 0;
        this.responses = {};
        this.engine = null;
        this.autoSkipEnabled = true;
        this.state = {
            selectedChoice: null
        };
        
        this.init();
    }
    
    async init() {
        console.log('=== ADVISOR V2 INITIALIZATION ===');
        console.log('Session ID:', this.sessionId);
        // Load the advisor engine with profile
        await this.loadEngine();
        this.render();
    }
    
    async loadEngine() {
        try {
            console.log('Loading advisor engine...');
            const response = await fetch(`/api/advisor-v2/init/${this.sessionId}`, {
                method: 'POST'
            });
            const data = await response.json();
            
            console.log('=== PROFILE DATA LOADED ===');
            console.log('Intelligence data:', data.intelligence);
            console.log('Number of steps:', data.steps?.length);
            console.log('Steps overview:', data.steps?.map(s => ({type: s.type, id: s.id, title: s.title})));
            
            this.steps = data.steps;
            this.intelligence = data.intelligence;
            this.currentStep = 0;
        } catch (error) {
            console.error('Failed to initialize advisor:', error);
        }
    }
    
    render() {
        const step = this.steps[this.currentStep];
        if (!step) return;
        
        console.log(`\n=== RENDERING STEP ${this.currentStep + 1}/${this.steps.length} ===`);
        console.log('Step details:', {
            id: step.id,
            type: step.type,
            title: step.title,
            prefill: step.prefill,
            confidence: step.confidence
        });
        
        // Clear container with fade
        this.container.style.opacity = '0';
        setTimeout(() => {
            this.container.innerHTML = '';
            
            // Render based on step type
            switch(step.type) {
                case 'context':
                    this.renderContextScreen(step);
                    break;
                case 'single_choice':
                    this.renderSingleChoice(step);
                    break;
                case 'number_input':
                    this.renderNumberInput(step);
                    break;
                case 'multi_confirm':
                    this.renderMultiConfirm(step);
                    break;
                case 'multi_number':
                    this.renderMultiNumber(step);
                    break;
                case 'debt_config':
                    this.renderDebtConfig(step);
                    break;
                case 'multi_select':
                    this.renderMultiSelect(step);
                    break;
                case 'slider_with_goal':
                    this.renderSliderWithGoal(step);
                    break;
                case 'guardrail_config':
                    this.renderGuardrailConfig(step);
                    break;
                case 'allocation_view':
                    this.renderAllocationView(step);
                    break;
                case 'commitment':
                    this.renderCommitment(step);
                    break;
                case 'skip':
                    this.autoAdvance(step.skipReason);
                    break;
                default:
                    this.renderGenericStep(step);
            }
            
            // Fade in
            this.container.style.opacity = '1';
            
            // Show detected value notice if applicable
            if (step.autoSkip && step.prefill) {
                this.scheduleAutoSkip(step);
            }
        }, 200);
    }
    
    renderContextScreen(step) {
        const html = `
            <div class="advisor-context">
                <div class="context-header">
                    <h1>${step.title}</h1>
                    ${step.subtitle ? `<p class="subtitle">${step.subtitle}</p>` : ''}
                </div>
                
                ${step.confidence ? this.renderConfidenceBadge(step.confidence) : ''}
                
                <div class="context-action">
                    <button class="primary-btn" onclick="advisor.advance()">
                        ${step.action.primary}
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderSingleChoice(step) {
        const html = `
            <div class="advisor-single-choice">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    ${step.subtitle ? `<p class="subtitle">${step.subtitle}</p>` : ''}
                </div>
                
                ${step.prefill ? this.renderPrefillHeader(step) : ''}
                
                <div class="choice-options">
                    ${step.options.map(opt => `
                        <button class="choice-option ${step.prefill === opt.id ? 'prefilled' : ''} ${this.state.selectedChoice === opt.id ? 'selected' : ''}"
                                data-value="${opt.id}"
                                onclick="advisor.selectChoiceOption('${opt.id}')">
                            ${opt.icon ? `<span class="option-icon">${opt.icon}</span>` : ''}
                            <div class="option-content">
                                <span class="option-label">${opt.label}</span>
                                ${opt.detail ? `<span class="option-detail">${opt.detail}</span>` : ''}
                            </div>
                        </button>
                    `).join('')}
                </div>
                
                ${step.note ? `<p class="step-note">${step.note}</p>` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" id="next-btn" onclick="advisor.confirmChoice()" ${!this.state.selectedChoice && !step.prefill ? 'disabled' : ''}>
                        下一步 →
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderNumberInput(step) {
        const html = `
            <div class="advisor-number-input">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    ${step.subtitle ? `<p class="subtitle">${step.subtitle}</p>` : ''}
                </div>
                
                ${step.prefill ? this.renderPrefillHeader(step) : ''}
                
                <div class="input-container">
                    <div class="currency-input">
                        <span class="currency-symbol">¥</span>
                        <input type="number" 
                               id="number-input"
                               value="${step.prefill || ''}"
                               placeholder="0"
                               class="${step.prefill ? 'prefilled' : ''}"
                               onchange="advisor.updateNumber(this.value)">
                    </div>
                    
                    ${step.allowRange ? `
                        <div class="range-toggle">
                            <label>
                                <input type="checkbox" onchange="advisor.toggleRange(this.checked)">
                                Enter as range
                            </label>
                        </div>
                    ` : ''}
                    
                    ${step.estimateButton ? `
                        <button class="estimate-btn" onclick="advisor.requestEstimate()">
                            I'm not sure—estimate for me
                        </button>
                    ` : ''}
                </div>
                
                ${step.decisionReceipt ? `
                    <div class="decision-receipt">
                        ${step.decisionReceipt}
                    </div>
                ` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.confirmNumber()">
                        ${step.prefill && step.autoSkip ? 'Use detected value →' : '下一步 →'}
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderMultiNumber(step) {
        const html = `
            <div class="advisor-multi-number">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    ${step.subtitle ? `<p class="subtitle">${step.subtitle}</p>` : ''}
                </div>
                
                <div class="number-items">
                    ${step.items.map(item => `
                        <div class="number-item">
                            <div class="item-header">
                                ${item.icon ? `<span class="item-icon">${item.icon}</span>` : ''}
                                <div class="item-info">
                                    <span class="item-label">${item.label}</span>
                                    ${item.becauseTag ? `<span class="because-tag">${item.becauseTag}</span>` : ''}
                                </div>
                            </div>
                            <div class="number-input-wrapper">
                                <span class="currency">¥</span>
                                <input type="number" 
                                       value="${item.prefill || ''}"
                                       data-id="${item.id}"
                                       class="${item.prefill ? 'prefilled' : ''}"
                                       onchange="advisor.updateEssential('${item.id}', this.value)">
                                ${item.confidence ? this.renderConfidenceChip(item.confidence) : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                ${step.note ? `<p class="step-note">${step.note}</p>` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.confirmEssentials()">
                        Continue
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderMultiConfirm(step) {
        const html = `
            <div class="advisor-multi-confirm">
                <div class="step-header">
                    <h2>${step.title}</h2>
                </div>
                
                <div class="confirm-list">
                    ${step.items.map((item, idx) => `
                        <div class="confirm-item ${item.confidence > 0.8 ? 'high-confidence' : ''}">
                            <div class="item-header">
                                <span class="item-label">${item.label}</span>
                                ${this.renderConfidenceChip(item.confidence)}
                            </div>
                            
                            <div class="item-amount">
                                <span class="currency">¥</span>
                                <input type="number" 
                                       value="${item.amount}"
                                       data-id="${item.id}"
                                       onchange="advisor.updateBill('${item.id}', this.value)">
                            </div>
                            
                            ${item.becauseTag ? `
                                <span class="because-tag">${item.becauseTag}</span>
                            ` : ''}
                            
                            ${item.mergeSuggestion ? `
                                <div class="merge-suggestion">
                                    ⚠️ ${item.mergeSuggestion}
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
                
                ${step.subscriptionFlag ? `
                    <div class="subscription-flag">
                        💡 ${step.subscriptionFlag}
                    </div>
                ` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.confirmBills()">
                        确认账单 →
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderDebtConfig(step) {
        const html = `
            <div class="advisor-debt-config">
                <div class="step-header">
                    <h2>${step.title}</h2>
                </div>
                
                ${step.items.length === 0 ? `
                    <div class="no-debts">
                        <p>No debts detected. Great job!</p>
                    </div>
                ` : `
                    <div class="debt-list">
                        ${step.items.map(debt => `
                            <div class="debt-item">
                                <div class="debt-header">
                                    <span class="debt-name">${debt.name}</span>
                                    ${debt.highAPR ? `<span class="high-apr-badge">High APR</span>` : ''}
                                </div>
                                <div class="debt-payment">
                                    <label>最低还款额：</label>
                                    <div class="payment-input">
                                        <span class="currency">¥</span>
                                        <input type="number" 
                                               value="${debt.minPayment}"
                                               data-id="${debt.id}"
                                               onchange="advisor.updateDebt('${debt.id}', this.value)">
                                    </div>
                                </div>
                                ${debt.becauseTag ? `<span class="because-tag">${debt.becauseTag}</span>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `}
                
                ${step.decisionReceipt ? `
                    <div class="decision-receipt">${step.decisionReceipt}</div>
                ` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.advance()">
                        Next Step →
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderMultiSelect(step) {
        const html = `
            <div class="advisor-multi-select">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    ${step.subtitle ? `<p class="subtitle">${step.subtitle}</p>` : ''}
                </div>
                
                <div class="select-options">
                    ${step.options.map(opt => `
                        <label class="select-option ${step.preselected?.includes(opt.id) ? 'selected' : ''}">
                            <input type="checkbox" 
                                   value="${opt.id}"
                                   ${step.preselected?.includes(opt.id) ? 'checked' : ''}
                                   onchange="advisor.toggleIrregular('${opt.id}', this.checked)">
                            <span class="option-content">
                                ${opt.icon ? `<span class="option-icon">${opt.icon}</span>` : ''}
                                <span class="option-label">${opt.label}</span>
                            </span>
                        </label>
                    `).join('')}
                </div>
                
                ${step.becauseTag ? `
                    <div class="because-tag">${step.becauseTag}</div>
                ` : ''}
                
                <div class="action-buttons">
                    ${step.skipButton ? `
                        <button class="secondary-btn" onclick="advisor.skipIrregulars()">
                            Skip this
                        </button>
                    ` : ''}
                    <button class="primary-btn" onclick="advisor.advance()">
                        Next Step →
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderSliderWithGoal(step) {
        const html = `
            <div class="advisor-slider-goal">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    <p class="subtitle">${step.subtitle}</p>
                </div>
                
                <div class="slider-container">
                    <div class="slider-value">
                        <span class="currency">¥</span>
                        <span id="slider-display">${step.slider.prefill}</span>
                        <span class="period">/月</span>
                    </div>
                    
                    <input type="range"
                           id="savings-slider"
                           min="${step.slider.min}"
                           max="${step.slider.max}"
                           value="${step.slider.prefill}"
                           oninput="advisor.updateSlider(this.value)">
                    
                    <div class="slider-markers">
                        ${step.slider.markers.map(m => `
                            <div class="marker" style="left: ${((m.value - step.slider.min) / (step.slider.max - step.slider.min)) * 100}%">
                                <span class="marker-label">${m.label}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                ${step.becauseTag ? `
                    <div class="because-tag">${step.becauseTag}</div>
                ` : ''}
                
                <div class="goal-section">
                    <p>${step.goal.prompt}</p>
                    <div class="goal-options">
                        ${step.goal.options.map(opt => `
                            <button class="goal-option" 
                                    onclick="advisor.selectGoal('${opt}')">
                                ${opt}
                            </button>
                        `).join('')}
                    </div>
                </div>
                
                ${step.note ? `
                    <div class="step-note">${step.note}</div>
                ` : ''}
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.confirmSavings()">
                        Set savings target
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderGuardrailConfig(step) {
        const html = `
            <div class="advisor-guardrails">
                <div class="step-header">
                    <h2>${step.title}</h2>
                    <p class="subtitle">${step.subtitle}</p>
                </div>
                
                <div class="guardrail-settings">
                    <div class="strictness-setting">
                        <label>Strictness level</label>
                        <div class="strictness-options">
                            ${step.settings.strictness.options.map(opt => `
                                <button class="strictness-option ${step.settings.strictness.prefill === opt ? 'selected' : ''}"
                                        onclick="advisor.setStrictness('${opt}')">
                                    ${opt}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                    
                    ${step.settings.temptationWindows.detected.length > 0 ? `
                        <div class="temptation-setting">
                            <label>
                                <input type="checkbox" checked onchange="advisor.toggleTemptationReminders(this.checked)">
                                ${step.settings.temptationWindows.label}
                            </label>
                            <div class="temptation-times">
                                ${step.settings.temptationWindows.detected.map(w => `
                                    <span class="temptation-window">${w.window}</span>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                    
                    ${step.settings.speedBumps.categories.length > 0 ? `
                        <div class="speedbump-setting">
                            <label>${step.settings.speedBumps.label}</label>
                            <div class="speedbump-categories">
                                ${step.settings.speedBumps.categories.map(cat => `
                                    <label class="category-toggle">
                                        <input type="checkbox" checked value="${cat}">
                                        ${cat}
                                    </label>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                </div>
                
                ${step.becauseTag ? `
                    <div class="because-tag">${step.becauseTag}</div>
                ` : ''}
                
                <div class="transparency-note">
                    ${step.transparency}
                </div>
                
                <div class="action-buttons">
                    <button class="primary-btn" onclick="advisor.confirmGuardrails()">
                        Set guardrails
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderAllocationView(step) {
        const html = `
            <div class="advisor-allocation">
                <div class="step-header">
                    <h1>${step.title}</h1>
                </div>
                
                <div class="math-strip">
                    <div class="math-income">
                        ¥${step.mathStrip.income}
                    </div>
                    ${step.mathStrip.minus.map(item => `
                        <span class="math-operator">−</span>
                        <div class="math-item">
                            <span class="math-label">${item.label}</span>
                            <span class="math-value">¥${item.value}</span>
                        </div>
                    `).join('')}
                    <span class="math-operator">=</span>
                    <div class="math-result">
                        <span class="math-label">${step.mathStrip.equals.label}</span>
                        <span class="math-value">¥${step.mathStrip.equals.value}</span>
                    </div>
                </div>
                
                <div class="weekly-headline">
                    <div class="weekly-amount">¥${step.weeklyPlan.total}</div>
                    <div class="weekly-label">每周可支配金额</div>
                    ${step.weeklyPlan.frontLoad ? `
                        <div class="front-load-note">前置以缓解月末压力</div>
                    ` : ''}
                </div>
                
                <div class="category-cards">
                    <h3>每周类别预算</h3>
                    ${step.categories.map(cat => `
                        <div class="category-card ${cat.adjustment ? 'adjusted' : ''}">
                            <div class="category-header">
                                <span class="category-name">${cat.label}</span>
                                <span class="category-amount">¥${cat.amount}/周</span>
                            </div>
                            ${cat.reason ? `
                                <div class="category-reason">${cat.reason}</div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
                
                <div class="weekly-distribution">
                    <h3>每周分配</h3>
                    <div class="week-bars">
                        ${step.weeklyPlan.distribution.map((amount, idx) => `
                            <div class="week-bar">
                                <div class="bar-fill" style="height: ${(amount / Math.max(...step.weeklyPlan.distribution)) * 100}%"></div>
                                <div class="bar-amount">¥${amount}</div>
                                <div class="bar-label">第${idx + 1}周</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div class="action-buttons">
                    ${step.editable ? `
                        <button class="secondary-btn" onclick="advisor.editAllocation()">
                            调整类别
                        </button>
                    ` : ''}
                    <button class="primary-btn" onclick="advisor.confirmAllocation()">
                        接受计划 →
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    renderCommitment(step) {
        const html = `
            <div class="advisor-commitment">
                <div class="step-header">
                    <h1>${step.title}</h1>
                </div>
                
                <div class="decision-receipt final">
                    <h3>Your decisions</h3>
                    <ul>
                        ${step.decisionReceipt.map(d => `<li>${d}</li>`).join('')}
                    </ul>
                </div>
                
                <div class="first-week-plan">
                    <h3>Week 1 focus</h3>
                    <div class="week-focus">${step.firstWeek.focus}</div>
                    
                    ${step.firstWeek.watchPoints.length > 0 ? `
                        <div class="watch-points">
                            <h4>Watch for</h4>
                            ${step.firstWeek.watchPoints.map(w => `
                                <div class="watch-point">
                                    <span class="watch-time">${w.time}</span>
                                    <span class="watch-tip">${w.tip}</span>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                    
                    <div class="coach-tip">
                        💡 ${step.firstWeek.coachTip}
                    </div>
                </div>
                
                <div class="action-buttons">
                    ${step.action.secondary ? `
                        <button class="secondary-btn" onclick="advisor.adjustMore()">
                            ${step.action.secondary}
                        </button>
                    ` : ''}
                    <button class="primary-btn large" onclick="advisor.startBudget()">
                        ${step.action.primary}
                    </button>
                </div>
            </div>
        `;
        
        this.container.innerHTML = html;
    }
    
    // Helper rendering methods
    renderConfidenceBadge(confidence) {
        const level = confidence > 0.8 ? 'high' : confidence > 0.5 ? 'medium' : 'low';
        const label = confidence > 0.8 ? 'High confidence' : confidence > 0.5 ? 'Medium confidence' : 'Low confidence';
        
        return `
            <div class="confidence-badge ${level}">
                <div class="confidence-bar" style="width: ${confidence * 100}%"></div>
                <span class="confidence-label">${label}</span>
            </div>
        `;
    }
    
    renderConfidenceChip(confidence) {
        const level = confidence > 0.8 ? 'high' : confidence > 0.5 ? 'med' : 'low';
        return `<span class="confidence-chip ${level}">${level}</span>`;
    }
    
    renderPrefillHeader(step) {
        return `
            <div class="prefill-header">
                <div class="prefill-message">
                    What we think we know
                    ${this.renderConfidenceChip(step.confidence)}
                </div>
                ${step.becauseTag ? `
                    <div class="because-tag">Because: ${step.becauseTag}</div>
                ` : ''}
            </div>
        `;
    }
    
    // Auto-skip logic - now just shows a notice without auto-advancing
    scheduleAutoSkip(step) {
        // Instead of auto-advancing, just show a notice that we detected a value
        const notice = document.createElement('div');
        notice.className = 'detected-value-notice';
        notice.innerHTML = `
            <span>✓ We detected a value for this field</span>
        `;
        
        // Find the step header and insert notice after it
        const stepHeader = this.container.querySelector('.step-header');
        if (stepHeader && stepHeader.nextSibling) {
            stepHeader.parentNode.insertBefore(notice, stepHeader.nextSibling);
        } else if (stepHeader) {
            stepHeader.parentNode.appendChild(notice);
        }
    }
    
    cancelAutoSkip() {
        if (this.autoSkipTimer) {
            clearTimeout(this.autoSkipTimer);
            this.autoSkipTimer = null;
        }
        
        // Remove notice
        const notice = document.querySelector('.auto-skip-notice');
        if (notice) notice.remove();
    }
    
    // User actions
    advance() {
        this.cancelAutoSkip();
        
        // Log current step responses before advancing
        const currentStepId = this.steps[this.currentStep]?.id;
        if (currentStepId && this.responses[currentStepId] !== undefined) {
            console.log(`Step '${currentStepId}' response:`, this.responses[currentStepId]);
        }
        
        this.currentStep++;
        this.render();
    }
    
    selectChoice(value) {
        this.responses[this.steps[this.currentStep].id] = value;
        this.advance();
    }
    
    selectChoiceOption(value) {
        // Store selection but don't advance yet
        this.state.selectedChoice = value;
        this.responses[this.steps[this.currentStep].id] = value;
        
        // Update UI to show selection
        document.querySelectorAll('.choice-option').forEach(btn => {
            btn.classList.remove('selected');
            if (btn.dataset.value === value) {
                btn.classList.add('selected');
            }
        });
        
        // Enable next button
        const nextBtn = document.getElementById('next-btn');
        if (nextBtn) {
            nextBtn.disabled = false;
        }
    }
    
    confirmChoice() {
        // Use the selected choice and advance
        if (this.state.selectedChoice || this.steps[this.currentStep].prefill) {
            const value = this.state.selectedChoice || this.steps[this.currentStep].prefill;
            this.responses[this.steps[this.currentStep].id] = value;
            this.state.selectedChoice = null; // Reset for next step
            this.advance();
        }
    }
    
    useDetectedValue(value) {
        this.responses[this.steps[this.currentStep].id] = value;
        this.advance();
    }
    
    updateNumber(value) {
        const stepId = this.steps[this.currentStep].id;
        const numValue = parseFloat(value);
        this.responses[stepId] = numValue;
        console.log(`Updated ${stepId}:`, numValue);
    }
    
    confirmNumber() {
        this.advance();
    }
    
    updateBill(id, value) {
        if (!this.responses.bills) this.responses.bills = {};
        const numValue = parseFloat(value);
        this.responses.bills[id] = numValue;
        console.log(`Updated bill ${id}:`, numValue);
        console.log('All bills:', this.responses.bills);
    }
    
    confirmBills() {
        this.advance();
    }
    
    updateEssential(id, value) {
        if (!this.responses.essentials) this.responses.essentials = {};
        const numValue = parseFloat(value);
        this.responses.essentials[id] = numValue;
        console.log(`Updated essential ${id}:`, numValue);
        console.log('All essentials:', this.responses.essentials);
    }
    
    confirmEssentials() {
        this.advance();
    }
    
    updateSlider(value) {
        document.getElementById('slider-display').textContent = value;
        this.responses.savings = parseFloat(value);
    }
    
    selectGoal(goal) {
        this.responses.savingsGoal = goal;
        document.querySelectorAll('.goal-option').forEach(btn => {
            btn.classList.toggle('selected', btn.textContent === goal);
        });
    }
    
    confirmSavings() {
        this.advance();
    }
    
    setStrictness(level) {
        this.responses.strictness = level;
        document.querySelectorAll('.strictness-option').forEach(btn => {
            btn.classList.toggle('selected', btn.textContent === level);
        });
    }
    
    confirmGuardrails() {
        this.advance();
    }
    
    confirmAllocation() {
        this.advance();
    }
    
    toggleIrregular(id, checked) {
        if (!this.responses.irregulars) this.responses.irregulars = [];
        if (checked) {
            if (!this.responses.irregulars.includes(id)) {
                this.responses.irregulars.push(id);
            }
        } else {
            const index = this.responses.irregulars.indexOf(id);
            if (index > -1) {
                this.responses.irregulars.splice(index, 1);
            }
        }
    }
    
    skipIrregulars() {
        this.responses.irregulars = [];
        this.advance();
    }
    
    updateDebt(id, value) {
        if (!this.responses.debts) this.responses.debts = {};
        this.responses.debts[id] = parseFloat(value);
    }
    
    requestEstimate() {
        // Trigger estimation logic
        console.log('Requesting estimate for current field');
        // You might want to call an API or use some logic here
    }
    
    toggleRange(checked) {
        // Toggle between single value and range input
        console.log('Toggle range input:', checked);
    }
    
    editAllocation() {
        // Allow editing of allocation
        console.log('Edit allocation');
    }
    
    adjustMore() {
        // Allow more adjustments
        console.log('Adjust more');
    }
    
    async startBudget() {
        console.log('\n=== FINALIZING BUDGET ===');
        console.log('All responses collected:', this.responses);
        
        // Calculate totals for verification
        const essentialsTotal = Object.values(this.responses.essentials || {}).reduce((sum, val) => sum + (val || 0), 0);
        const billsTotal = Object.values(this.responses.bills || {}).reduce((sum, val) => sum + (val || 0), 0);
        
        console.log('Essentials total:', essentialsTotal);
        console.log('Bills total:', billsTotal);
        console.log('Savings:', this.responses.savings);
        
        // Send all responses to create final budget
        try {
            const response = await fetch(`/api/advisor-v2/finalize/${this.sessionId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(this.responses)
            });
            
            const result = await response.json();
            
            console.log('=== BUDGET CALCULATION RESULT ===');
            console.log('Server response:', result);
            
            if (result.success) {
                // Show success and redirect
                this.showSuccess(result);
            }
        } catch (error) {
            console.error('Failed to finalize budget:', error);
        }
    }
    
    showSuccess(result) {
        this.container.innerHTML = `
            <div class="success-screen">
                <div class="success-icon">✅</div>
                <h1>您的预算已准备好！</h1>
                <p>每周可支配金额：¥${result.weeklyBudget}</p>
                <button class="primary-btn" onclick="window.location.href='/dashboard'">
                    前往仪表板 →
                </button>
            </div>
        `;
    }
    
    autoAdvance(reason) {
        console.log('Auto-advancing:', reason);
        this.currentStep++;
        setTimeout(() => this.render(), 500);
    }
}

// Initialize when ready
window.advisor = null;
document.addEventListener('DOMContentLoaded', () => {
    const sessionId = window.sessionId || localStorage.getItem('sessionId');
    if (sessionId) {
        window.advisor = new AdvisorV2('advisor-container', sessionId);
    }
});