/**
 * Advisor Flow UI Components
 * Single-focus screens with adaptive questioning
 */

class AdvisorUI {
    constructor(app) {
        this.app = app;
        this.currentState = null;
        this.responses = {};
    }

    async start() {
        const stateData = await window.api.getAdvisorState();
        if (stateData.success) {
            this.render(stateData.data);
        }
    }

    async submitResponse(response) {
        const result = await window.api.submitAdvisorResponse(this.currentState, response);
        if (result.success) {
            this.render(result.data);
        }
    }

    render(stateData) {
        if (!stateData) return;
        
        // Send to debug panel
        if (window.setDebugCalculations) {
            window.setDebugCalculations(stateData);
        }
        
        this.currentState = stateData.state;
        const container = document.querySelector('.budget-container');
        
        let content = '';
        
        switch(stateData.type) {
            case 'welcome':
                content = this.renderWelcome(stateData);
                break;
            case 'single-choice':
                content = this.renderSingleChoice(stateData);
                break;
            case 'number-input':
                content = this.renderNumberInput(stateData);
                break;
            case 'yes-no-amount':
                content = this.renderYesNoAmount(stateData);
                break;
            case 'confirm-edit':
                content = this.renderConfirmEdit(stateData);
                break;
            case 'multi-input':
                content = this.renderMultiInput(stateData);
                break;
            case 'debt-collection':
                content = this.renderDebtCollection(stateData);
                break;
            case 'multi-select-amounts':
                content = this.renderMultiSelectAmounts(stateData);
                break;
            case 'savings-setup':
                content = this.renderSavingsSetup(stateData);
                break;
            case 'time-range':
                content = this.renderTimeRange(stateData);
                break;
            case 'toggle':
                content = this.renderToggle(stateData);
                break;
            case 'day-time':
                content = this.renderDayTime(stateData);
                break;
            case 'review':
                content = this.renderReview(stateData);
                break;
        }
        
        container.innerHTML = content;
        this.attachEventListeners(stateData);
    }

    renderWelcome(data) {
        return `
            <div class="advisor-screen welcome">
                <div class="welcome-card">
                    <h1 class="welcome-title">${data.title}</h1>
                    
                    <ul class="welcome-bullets">
                        ${data.bullets.map(bullet => `
                            <li><span class="bullet-icon">✓</span> ${bullet}</li>
                        `).join('')}
                    </ul>
                    
                    <div class="time-estimate">
                        <span class="clock-icon">⏱️</span>
                        <span>${data.timeEstimate}</span>
                    </div>
                    
                    <button class="btn btn-primary btn-large" onclick="advisorUI.proceed()">
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderSingleChoice(data) {
        return `
            <div class="advisor-screen single-choice">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    ${data.subtitle ? `<p class="question-subtitle">${data.subtitle}</p>` : ''}
                    
                    <div class="choice-options">
                        ${data.options.map(option => `
                            <label class="choice-option" data-id="${option.id}">
                                <input type="radio" name="choice" value="${option.id}" />
                                <div class="option-content">
                                    ${option.icon ? `<span class="option-icon">${option.icon}</span>` : ''}
                                    <div class="option-text">
                                        <span class="option-label">${option.label}</span>
                                        ${option.description ? `<span class="option-desc">${option.description}</span>` : ''}
                                    </div>
                                </div>
                            </label>
                        `).join('')}
                    </div>
                    
                    ${data.microExplainer ? `
                        <div class="micro-explainer">
                            <span class="info-icon">ℹ️</span>
                            <span>${data.microExplainer}</span>
                        </div>
                    ` : ''}
                    
                    <button class="btn btn-primary" onclick="advisorUI.submitChoice()" disabled>
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderNumberInput(data) {
        return `
            <div class="advisor-screen number-input">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    
                    ${data.detected ? `
                        <div class="detected-value">
                            <span class="detected-label">We detected:</span>
                            <span class="detected-amount">¥${data.detected.value.toFixed(2)}</span>
                            <span class="confidence-badge ${data.detected.confidence < 0.7 ? 'low' : 'high'}">
                                ${data.detected.confidence < 0.7 ? 'Low confidence' : 'High confidence'}
                            </span>
                            <span class="source-note">${data.detected.source}</span>
                        </div>
                    ` : ''}
                    
                    <div class="input-group">
                        <input type="number" 
                               id="amount-input" 
                               placeholder="${data.input.placeholder}"
                               value="${data.detected ? data.detected.value : ''}" />
                        
                        ${data.input.presets ? `
                            <div class="preset-buttons">
                                ${data.input.presets.map(preset => `
                                    <button class="preset-btn" onclick="advisorUI.adjustAmount('${preset}')">
                                        ${preset}
                                    </button>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                    
                    ${data.alternatives ? `
                        <div class="alternatives">
                            ${data.alternatives.map(alt => `
                                <button class="alt-button" onclick="advisorUI.useAlternative('${alt.type}')">
                                    ${alt.label}
                                </button>
                            `).join('')}
                        </div>
                    ` : ''}
                    
                    ${data.transparency ? `
                        <div class="transparency-note">
                            <span class="lock-icon">🔒</span>
                            <span>${data.transparency}</span>
                        </div>
                    ` : ''}
                    
                    <button class="btn btn-primary" onclick="advisorUI.submitAmount()">
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderYesNoAmount(data) {
        return `
            <div class="advisor-screen yes-no-amount">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    
                    <div class="yes-no-buttons">
                        <button class="yes-no-btn" data-answer="yes" onclick="advisorUI.answerYesNo('yes')">
                            Yes
                        </button>
                        <button class="yes-no-btn" data-answer="no" onclick="advisorUI.answerYesNo('no')">
                            No
                        </button>
                    </div>
                    
                    <div id="follow-up-amount" style="display: none;">
                        <label>${data.ifYes.followUp}</label>
                        <input type="number" id="amount-input" placeholder="${data.ifYes.placeholder}" />
                    </div>
                    
                    <button class="btn btn-primary" onclick="advisorUI.submitYesNoAmount()" disabled>
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderConfirmEdit(data) {
        return `
            <div class="advisor-screen confirm-edit">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    
                    <div class="item-card">
                        <div class="item-details">
                            <span class="item-name">${data.item.name}</span>
                            <span class="item-amount">¥${data.item.amount.toFixed(2)}</span>
                            <span class="item-frequency">${data.item.frequency}</span>
                            <span class="confidence-badge ${data.item.confidenceBadge}">
                                ${data.item.confidenceBadge === 'low' ? '⚠️ Low confidence' : '✓ High confidence'}
                            </span>
                        </div>
                    </div>
                    
                    <div class="confirm-options">
                        ${data.options.map(option => `
                            <button class="confirm-btn" onclick="advisorUI.confirmEditChoice('${option.id}')">
                                ${option.label}
                            </button>
                        `).join('')}
                    </div>
                    
                    <div id="edit-amount" style="display: none;">
                        <input type="number" id="edited-amount" placeholder="New amount" />
                    </div>
                </div>
            </div>
        `;
    }

    renderSavingsSetup(data) {
        return `
            <div class="advisor-screen savings-setup">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    
                    <div class="savings-floor">
                        <label>${data.savingsFloor.label}</label>
                        <div class="slider-container">
                            <input type="range" 
                                   id="savings-slider"
                                   min="${data.savingsFloor.min}"
                                   max="${data.savingsFloor.max}"
                                   value="${data.savingsFloor.default}"
                                   step="${data.savingsFloor.step}"
                                   oninput="advisorUI.updateSliderValue(this)" />
                            <span class="slider-value">¥${data.savingsFloor.default}</span>
                        </div>
                    </div>
                    
                    <div class="top-goal">
                        <label>${data.topGoal.label}</label>
                        ${data.topGoal.optional ? '<span class="optional">(Optional)</span>' : ''}
                        
                        <div class="goal-options">
                            ${data.topGoal.options.map(goal => `
                                <label class="goal-option">
                                    <input type="radio" name="goal" value="${goal.id}" />
                                    <span class="goal-icon">${goal.icon}</span>
                                    <span class="goal-label">${goal.label}</span>
                                </label>
                            `).join('')}
                        </div>
                    </div>
                    
                    ${data.explainer ? `
                        <div class="explainer-note">
                            <span>💡</span>
                            <span>${data.explainer}</span>
                        </div>
                    ` : ''}
                    
                    <button class="btn btn-primary" onclick="advisorUI.submitSavings()">
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderToggle(data) {
        return `
            <div class="advisor-screen toggle">
                ${this.renderProgress(data.progress)}
                
                <div class="question-card">
                    <h2 class="question-title">${data.title}</h2>
                    ${data.description ? `<p class="question-desc">${data.description}</p>` : ''}
                    
                    <div class="toggle-container">
                        <label class="toggle-switch">
                            <input type="checkbox" id="toggle-input" ${data.recommended ? 'checked' : ''} />
                            <span class="toggle-slider"></span>
                        </label>
                        <span class="toggle-label">${data.recommended ? 'Recommended for you' : 'Optional'}</span>
                    </div>
                    
                    <button class="btn btn-primary" onclick="advisorUI.submitToggle()">
                        ${data.action.label}
                    </button>
                </div>
            </div>
        `;
    }

    renderReview(data) {
        return `
            <div class="advisor-screen review">
                ${this.renderProgress(data.progress)}
                
                <div class="review-container">
                    <h1 class="review-title">${data.title}</h1>
                    
                    <div class="advisor-reflection">
                        <p>${data.reflection}</p>
                    </div>
                    
                    <div class="monthly-plan card">
                        <h3>Your monthly formula</h3>
                        <div class="formula-display">
                            <code>${data.monthlyPlan.formula.display}</code>
                        </div>
                        <p class="formula-explanation">${data.monthlyPlan.explanation}</p>
                    </div>
                    
                    <div class="category-envelopes card">
                        <h3>Category envelopes (Wants)</h3>
                        ${data.categoryEnvelopes.map(env => `
                            <div class="envelope-item">
                                <span class="env-name">${env.name}</span>
                                <div class="env-bar">
                                    <div class="env-fill" style="width: ${env.percentage}%"></div>
                                </div>
                                <span class="env-amount">¥${env.amount}</span>
                                <span class="env-reason">${env.reason}</span>
                            </div>
                        `).join('')}
                    </div>
                    
                    <div class="weekly-number card highlight">
                        <h3>${data.weeklyNumber.label}</h3>
                        <div class="big-number">¥${data.weeklyNumber.amount}</div>
                        <p class="number-note">${data.weeklyNumber.note}</p>
                    </div>
                    
                    <div class="transparency-controls">
                        ${data.transparencyControls.map(control => `
                            <button class="transparency-btn" onclick="advisorUI.${control.action}()">
                                ${control.label}
                            </button>
                        `).join('')}
                    </div>
                    
                    <div id="math-details" class="math-explainer" style="display: none;">
                        <!-- Math details will be inserted here -->
                    </div>
                    
                    <div class="review-actions">
                        ${data.actions.map(action => `
                            <button class="btn ${action.primary ? 'btn-primary' : 'btn-secondary'}" 
                                    onclick="advisorUI.${action.action}()">
                                ${action.label}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    renderProgress(progress) {
        if (!progress) return '';
        
        return `
            <div class="advisor-progress">
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progress.percentage}%"></div>
                </div>
                <div class="progress-text">
                    <span>Step ${progress.current} of ${progress.total}</span>
                    <span class="time-left">${progress.timeLeft}</span>
                </div>
            </div>
        `;
    }

    // Event handlers
    
    attachEventListeners(stateData) {
        // Enable/disable submit buttons based on input
        if (stateData.type === 'single-choice') {
            document.querySelectorAll('input[name="choice"]').forEach(input => {
                input.addEventListener('change', () => {
                    document.querySelector('.btn-primary').disabled = false;
                });
            });
        }
        
        if (stateData.type === 'number-input') {
            document.getElementById('amount-input')?.addEventListener('input', (e) => {
                document.querySelector('.btn-primary').disabled = !e.target.value;
            });
        }
    }

    proceed() {
        this.submitResponse({ action: 'continue' });
    }

    submitChoice() {
        const selected = document.querySelector('input[name="choice"]:checked');
        if (selected) {
            this.submitResponse({ choice: selected.value });
        }
    }

    submitAmount() {
        const amount = document.getElementById('amount-input').value;
        if (amount) {
            this.submitResponse({ amount: parseFloat(amount) });
        }
    }

    answerYesNo(answer) {
        document.querySelectorAll('.yes-no-btn').forEach(btn => {
            btn.classList.remove('selected');
        });
        document.querySelector(`[data-answer="${answer}"]`).classList.add('selected');
        
        if (answer === 'yes') {
            document.getElementById('follow-up-amount').style.display = 'block';
        } else {
            document.getElementById('follow-up-amount').style.display = 'none';
        }
        
        document.querySelector('.btn-primary').disabled = false;
    }

    submitYesNoAmount() {
        const answer = document.querySelector('.yes-no-btn.selected')?.dataset.answer;
        const response = { answer };
        
        if (answer === 'yes') {
            const amount = document.getElementById('amount-input').value;
            if (amount) {
                response.amount = parseFloat(amount);
            }
        }
        
        this.submitResponse(response);
    }

    adjustAmount(adjustment) {
        const input = document.getElementById('amount-input');
        const current = parseFloat(input.value) || 0;
        const adjust = parseFloat(adjustment);
        input.value = Math.max(0, current + adjust);
        input.dispatchEvent(new Event('input'));
    }

    useAlternative(type) {
        if (type === 'range') {
            // Show range slider
            this.showRangeSlider();
        } else if (type === 'auto') {
            // Use automatic estimation
            this.submitResponse({ useEstimate: true });
        }
    }

    updateSliderValue(slider) {
        const value = slider.value;
        document.querySelector('.slider-value').textContent = `¥${value}`;
    }

    submitSavings() {
        const savings = document.getElementById('savings-slider').value;
        const goal = document.querySelector('input[name="goal"]:checked')?.value;
        
        this.submitResponse({
            savings_floor: parseFloat(savings),
            top_goal: goal || null
        });
    }

    submitToggle() {
        const enabled = document.getElementById('toggle-input').checked;
        this.submitResponse({ enabled });
    }

    expand_math() {
        const details = document.getElementById('math-details');
        if (details.style.display === 'none') {
            details.style.display = 'block';
            details.innerHTML = this.getMathDetails();
        } else {
            details.style.display = 'none';
        }
    }

    getMathDetails() {
        // Generate detailed math explanation
        return `
            <h4>How we calculated your budget</h4>
            <div class="math-steps">
                <div class="math-step">
                    <span class="step-label">Monthly Income:</span>
                    <span class="step-value">¥5,000</span>
                    <span class="step-note">Conservative estimate from last 3 months</span>
                </div>
                <div class="math-step">
                    <span class="step-label">Minus Savings (10%):</span>
                    <span class="step-value">-¥500</span>
                    <span class="step-note">Your chosen minimum</span>
                </div>
                <div class="math-step">
                    <span class="step-label">Minus Essentials:</span>
                    <span class="step-value">-¥2,000</span>
                    <span class="step-note">Rent, utilities, groceries</span>
                </div>
                <div class="math-step">
                    <span class="step-label">Minus Sinking Funds:</span>
                    <span class="step-value">-¥200</span>
                    <span class="step-note">Annual costs spread monthly</span>
                </div>
                <div class="math-step">
                    <span class="step-label">Equals Wants Budget:</span>
                    <span class="step-value">¥2,300</span>
                    <span class="step-note">Your flexible spending</span>
                </div>
                <div class="math-step highlight">
                    <span class="step-label">Weekly Safe-to-Spend:</span>
                    <span class="step-value">¥531</span>
                    <span class="step-note">Wants ÷ 4.33 weeks</span>
                </div>
            </div>
        `;
    }

    commit() {
        // Save the budget and move to dashboard
        this.app.finalizeAdvisorBudget();
    }

    back() {
        // Go back to previous state
        window.history.back();
    }
}

// Initialize when ready
document.addEventListener('DOMContentLoaded', () => {
    window.advisorUI = new AdvisorUI(window.app);
});