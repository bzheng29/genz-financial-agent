/**
 * Advisor-Style Budget Setup Flow
 * Single-focus screens with confidence-driven adaptive questioning
 */

class AdvisorFlow {
    constructor(profile, config) {
        this.profile = profile;
        this.config = config;
        this.responses = {};
        this.currentState = 'S0';
        this.totalStates = 11;
        this.confidenceThresholds = {
            income: 0.6,
            bills: 0.8,
            spending: 0.7
        };
        
        // Track what we need to ask based on confidence
        this.requiredQuestions = this.determineRequiredQuestions();
    }

    determineRequiredQuestions() {
        const required = new Set(['S0', 'S1', 'S9', 'S10']); // Always ask these
        
        // S2: Pay cadence - ask if unknown or irregular
        const incomePattern = this.profile.cashflow_vitals?.income_stability?.value || this.profile.cashflowVitals?.income_stability?.value;
        if (!incomePattern || incomePattern === 'irregular') {
            required.add('S2');
        }
        
        // S3: Income - ask if low confidence
        const incomeConfidence = this.profile.cashflow_vitals?.net_income_avg?.confidence || this.profile.cashflowVitals?.net_income_avg?.confidence || 0;
        if (incomeConfidence < this.confidenceThresholds.income) {
            required.add('S3');
        }
        
        // S4: Fixed bills - ask for low confidence items
        const hasLowConfidenceBills = this.detectLowConfidenceBills();
        if (hasLowConfidenceBills || !this.detectRent()) {
            required.add('S4');
        }
        
        // S5: Essentials variable - ask if high variance
        const groceryVariance = this.calculateGroceryVariance();
        if (groceryVariance > 0.3) {
            required.add('S5');
        }
        
        // S6: Debts - ask if detected
        if (this.detectPossibleDebts()) {
            required.add('S6');
        }
        
        // S7: Irregulars - ask if spikes detected
        if (this.detectIrregularSpikes()) {
            required.add('S7');
        }
        
        // S8: Savings - always ask for floor
        required.add('S8');
        
        return required;
    }

    getProgress() {
        const stateOrder = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'];
        const currentIndex = stateOrder.indexOf(this.currentState);
        const totalRequired = this.requiredQuestions.size;
        const completed = Array.from(this.requiredQuestions).filter(s => 
            stateOrder.indexOf(s) < currentIndex
        ).length;
        
        const estimatedMinutes = Math.ceil((totalRequired - completed) * 0.3);
        
        return {
            current: completed + 1,
            total: totalRequired,
            percentage: Math.round((completed / totalRequired) * 100),
            timeLeft: estimatedMinutes > 0 ? `~${estimatedMinutes} min left` : 'Almost done!'
        };
    }

    // S0: Welcome
    getWelcomeState() {
        return {
            state: 'S0',
            type: 'welcome',
            title: '👋 Let\'s build your money plan',
            bullets: [
                'Create your weekly safe-to-spend number',
                'Build smart category envelopes',
                'Set up guardrails that work for you'
            ],
            timeEstimate: '~2 minutes',
            action: {
                label: 'Let\'s start',
                next: 'S1'
            }
        };
    }

    // S1: Intent
    getIntentState() {
        const progress = this.getProgress();
        
        return {
            state: 'S1',
            type: 'single-choice',
            title: 'What\'s your main money goal right now?',
            subtitle: 'This helps us prioritize your plan',
            progress,
            options: [
                {
                    id: 'emergency_fund',
                    icon: '🛡️',
                    label: 'Build emergency fund',
                    description: 'Get 3-6 months of safety'
                },
                {
                    id: 'debt_payoff',
                    icon: '💳',
                    label: 'Pay off high-interest debt',
                    description: 'Credit cards, BNPL, etc.'
                },
                {
                    id: 'stop_overspending',
                    icon: '🛑',
                    label: 'Stop overspending',
                    description: 'Stay within my means'
                },
                {
                    id: 'save_for_goal',
                    icon: '🎯',
                    label: 'Save for something specific',
                    description: 'Travel, purchase, etc.'
                }
            ],
            microExplainer: 'This sets priorities and how strict the plan feels',
            action: {
                label: 'Continue',
                next: this.getNextState('S1')
            }
        };
    }

    // S2: Pay cadence
    getPayCadenceState() {
        const progress = this.getProgress();
        
        return {
            state: 'S2',
            type: 'single-choice',
            title: 'How often do you get paid?',
            progress,
            options: [
                { id: 'weekly', label: 'Every week' },
                { id: 'biweekly', label: 'Every 2 weeks' },
                { id: 'monthly', label: 'Once a month' },
                { id: 'irregular', label: 'It varies' }
            ],
            followUp: {
                condition: 'irregular',
                question: 'Do paychecks vary a lot month to month?',
                type: 'yes-no'
            },
            action: {
                label: 'Continue',
                next: this.getNextState('S2')
            }
        };
    }

    // S3: Income
    getIncomeState() {
        const progress = this.getProgress();
        const detected = this.profile.cashflowVitals?.net_income_avg?.value || 0;
        
        return {
            state: 'S3',
            type: 'number-input',
            title: 'What\'s your typical take-home per paycheck?',
            progress,
            detected: detected > 0 ? {
                value: detected,
                confidence: this.profile.cashflowVitals?.net_income_avg?.confidence || 0.5,
                source: 'Based on last 3 months'
            } : null,
            input: {
                type: 'currency',
                placeholder: '¥0',
                presets: ['+50', '+100', '-50', '-100']
            },
            alternatives: [
                {
                    label: 'Give a range',
                    type: 'range-slider',
                    min: detected * 0.7,
                    max: detected * 1.3
                },
                {
                    label: 'Let us estimate',
                    type: 'auto-estimate'
                }
            ],
            transparency: 'We\'ll start conservatively and adjust up after 2 pay cycles',
            action: {
                label: 'Continue',
                next: this.getNextState('S3')
            }
        };
    }

    // S4: Fixed bills
    getFixedBillsState() {
        const progress = this.getProgress();
        const detectedBills = this.detectRecurringBills();
        const currentBillIndex = this.responses.currentBillIndex || 0;
        
        if (currentBillIndex === 0 && !this.detectRent()) {
            // First, ask about rent if not detected
            return {
                state: 'S4',
                type: 'yes-no-amount',
                title: 'Do you pay rent?',
                progress,
                ifYes: {
                    followUp: 'How much per month?',
                    type: 'currency',
                    placeholder: '¥0'
                },
                action: {
                    label: 'Continue',
                    next: currentBillIndex < detectedBills.length ? 'S4' : this.getNextState('S4')
                }
            };
        }
        
        if (currentBillIndex < detectedBills.length) {
            const bill = detectedBills[currentBillIndex];
            return {
                state: 'S4',
                type: 'confirm-edit',
                title: 'Confirm this recurring bill',
                progress,
                item: {
                    name: bill.name,
                    amount: bill.amount,
                    frequency: bill.frequency,
                    confidence: bill.confidence,
                    confidenceBadge: bill.confidence < 0.8 ? 'low' : 'high'
                },
                options: [
                    { id: 'confirm', label: 'Yes, this is right' },
                    { id: 'edit', label: 'Edit amount' },
                    { id: 'skip', label: 'Not mine / Skip' }
                ],
                action: {
                    label: 'Continue',
                    next: currentBillIndex < detectedBills.length - 1 ? 'S4' : this.getNextState('S4')
                }
            };
        }
        
        return null; // All bills processed
    }

    // S5: Essentials variable
    getEssentialsState() {
        const progress = this.getProgress();
        const groceryBaseline = this.calculateGroceryBaseline();
        
        return {
            state: 'S5',
            type: 'multi-input',
            title: 'Let\'s nail down your essentials',
            progress,
            fields: [
                {
                    id: 'groceries',
                    label: 'Groceries per month for your household',
                    type: 'currency',
                    detected: groceryBaseline,
                    placeholder: '¥0',
                    alternatives: [
                        { label: 'Give a range', type: 'range' },
                        { label: 'Estimate for me', type: 'auto' }
                    ]
                },
                {
                    id: 'household_size',
                    label: 'Does this include roommates/partner?',
                    type: 'yes-no',
                    showIf: 'groceries_outlier'
                },
                {
                    id: 'transit_pass',
                    label: 'Do you use a monthly transit pass?',
                    type: 'yes-no-amount',
                    ifYes: { 
                        label: 'Monthly cost',
                        type: 'currency'
                    }
                }
            ],
            action: {
                label: 'Continue',
                next: this.getNextState('S5')
            }
        };
    }

    // S6: Debts
    getDebtsState() {
        const progress = this.getProgress();
        const possibleDebts = this.detectPossibleDebts();
        
        return {
            state: 'S6',
            type: 'debt-collection',
            title: 'Any debts to plan around?',
            progress,
            detected: possibleDebts,
            debtTypes: [
                { id: 'credit_card', label: 'Credit card', icon: '💳' },
                { id: 'bnpl', label: 'Buy now, pay later', icon: '🛍️' },
                { id: 'student', label: 'Student loans', icon: '🎓' },
                { id: 'other', label: 'Other', icon: '📄' }
            ],
            perDebtFields: [
                {
                    id: 'minimum_payment',
                    label: 'Minimum payment',
                    type: 'currency',
                    required: true
                },
                {
                    id: 'apr',
                    label: 'Interest rate (APR)',
                    type: 'percentage',
                    required: false,
                    fallback: {
                        question: 'Is it probably above 10%?',
                        type: 'yes-no'
                    }
                },
                {
                    id: 'due_date',
                    label: 'Due date',
                    type: 'day-of-month'
                }
            ],
            action: {
                label: 'Continue',
                next: this.getNextState('S6')
            }
        };
    }

    // S7: Irregulars & sinking funds
    getIrregularsState() {
        const progress = this.getProgress();
        const detectedSpikes = this.detectIrregularSpikes();
        
        return {
            state: 'S7',
            type: 'multi-select-amounts',
            title: 'Which annual/occasional costs should we plan for?',
            subtitle: 'We\'ll set aside a little each month',
            progress,
            options: [
                { 
                    id: 'travel', 
                    label: 'Travel/vacation', 
                    icon: '✈️',
                    preSelected: detectedSpikes.includes('travel')
                },
                { 
                    id: 'gifts', 
                    label: 'Gifts & holidays', 
                    icon: '🎁',
                    preSelected: detectedSpikes.includes('gifts')
                },
                { id: 'tuition', label: 'Tuition/courses', icon: '🎓' },
                { id: 'medical', label: 'Medical/dental', icon: '🏥' },
                { id: 'car', label: 'Car maintenance', icon: '🚗' }
            ],
            perItemInput: {
                label: 'Rough annual total',
                type: 'currency',
                acceptsRange: true
            },
            note: 'We\'ll set aside a little each month so these don\'t wreck your plan',
            action: {
                label: 'Continue',
                next: this.getNextState('S7')
            }
        };
    }

    // S8: Savings floor & goals
    getSavingsState() {
        const progress = this.getProgress();
        const suggestedFloor = this.calculateSuggestedSavings();
        
        return {
            state: 'S8',
            type: 'savings-setup',
            title: 'Let\'s lock in your savings',
            progress,
            savingsFloor: {
                label: 'Set a minimum to save each month',
                type: 'slider',
                min: 0,
                max: suggestedFloor * 2,
                default: suggestedFloor,
                step: 50,
                format: '¥{value}'
            },
            topGoal: {
                label: 'Pick one top goal to fund first',
                optional: true,
                options: [
                    { id: 'emergency', label: 'Emergency fund', icon: '🛡️' },
                    { id: 'vacation', label: 'Vacation', icon: '✈️' },
                    { id: 'purchase', label: 'Big purchase', icon: '🛍️' },
                    { id: 'investment', label: 'Investment', icon: '📈' }
                ]
            },
            explainer: 'If any card APR is high, we\'ll route part of savings to it',
            action: {
                label: 'Continue',
                next: this.getNextState('S8')
            }
        };
    }

    // S9: Preferences
    getPreferencesState() {
        const progress = this.getProgress();
        const currentPref = this.responses.currentPreference || 0;
        
        const preferences = [
            {
                id: 'strictness',
                title: 'How should I coach you?',
                type: 'single-choice',
                options: [
                    { id: 'quiet', label: 'Quiet', description: 'Minimal nudges' },
                    { id: 'standard', label: 'Standard', description: 'Balanced guidance' },
                    { id: 'strict', label: 'Strict', description: 'Maximum accountability' }
                ]
            },
            {
                id: 'dnd_hours',
                title: 'When should I not disturb you?',
                type: 'time-range',
                default: { start: '22:00', end: '08:00' }
            },
            {
                id: 'speed_bumps',
                title: 'Add friction to overspending?',
                type: 'toggle',
                description: 'Pause before transactions when over budget',
                recommended: this.detectTemptationWindows()
            },
            {
                id: 'checkin_time',
                title: 'When\'s your weekly check-in?',
                type: 'day-time',
                default: { day: 'Sunday', time: '19:00' }
            }
        ];
        
        if (currentPref < preferences.length) {
            const pref = preferences[currentPref];
            return {
                state: 'S9',
                type: pref.type,
                title: pref.title,
                description: pref.description,
                progress,
                ...pref,
                action: {
                    label: 'Continue',
                    next: currentPref < preferences.length - 1 ? 'S9' : 'S10'
                }
            };
        }
        
        return null;
    }

    // S10: Review & commit
    getReviewState() {
        const budget = this.calculateFinalBudget();
        const progress = { current: 11, total: 11, percentage: 100, timeLeft: 'Ready!' };
        
        // Format numbers for display - remove decimals
        const formatAmount = (num) => {
            // Ensure we're working with a number
            const value = parseFloat(num) || 0;
            const rounded = Math.round(value);
            return rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        };
        
        // Ensure wants is not negative for display
        const displayWants = Math.max(0, parseFloat(budget.W) || 0);
        
        return {
            state: 'S10',
            type: 'review',
            title: 'Your personalized money plan',
            progress,
            reflection: this.getAdvisorReflection(),
            monthlyPlan: {
                formula: {
                    income: budget.NI,
                    savings: budget.SF,
                    essentials: budget.E,
                    sinking: budget.sinking,
                    minDebt: budget.Dmin,
                    wants: budget.W,
                    display: `¥${formatAmount(budget.NI)} − ¥${formatAmount(budget.SF)} − ¥${formatAmount(budget.E)} − ¥${formatAmount(budget.sinking)} − ¥${formatAmount(budget.Dmin)} = ¥${formatAmount(displayWants)}`
                },
                explanation: 'Income − Savings − Essentials − Sinking − Min debt = Wants'
            },
            categoryEnvelopes: this.getCategoryEnvelopes(budget.W),
            weeklyNumber: {
                amount: Math.round(Math.max(0, parseFloat(budget.weekly_safe) || 0)),
                label: parseFloat(budget.W) < 0 ? 'Budget needs adjustment' : 'This week\'s Safe-to-Spend',
                note: parseFloat(budget.W) < 0 ? 'Your expenses exceed income - consider reducing essentials or increasing income' : 'Resets every payday',
                warning: parseFloat(budget.W) < 0
            },
            transparencyControls: [
                { 
                    label: 'Show how we calculated this',
                    action: 'expand_math'
                },
                {
                    label: 'Edit amounts',
                    action: 'edit_budget'
                }
            ],
            actions: [
                {
                    label: 'Start my plan',
                    primary: true,
                    action: 'commit'
                },
                {
                    label: 'Adjust something',
                    action: 'back'
                }
            ]
        };
    }

    // Helper methods
    
    getNextState(currentState) {
        const stateOrder = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'];
        const currentIndex = stateOrder.indexOf(currentState);
        
        // Find next required state
        for (let i = currentIndex + 1; i < stateOrder.length; i++) {
            if (this.requiredQuestions.has(stateOrder[i])) {
                return stateOrder[i];
            }
        }
        
        return 'S10'; // Default to review
    }

    detectLowConfidenceBills() {
        const bills = this.profile.obligations?.recurring_bills || [];
        return bills.some(bill => (bill.confidence || 1) < this.confidenceThresholds.bills);
    }

    detectRent() {
        const bills = this.profile.obligations?.recurring_bills || [];
        return bills.some(bill => 
            bill.category?.toLowerCase().includes('rent') ||
            bill.name?.toLowerCase().includes('rent')
        );
    }

    detectRecurringBills() {
        const bills = this.profile.obligations?.recurring_bills || [];
        return bills.map(bill => ({
            name: bill.name || 'Unknown bill',
            amount: bill.amount || 0,
            frequency: bill.frequency || 'monthly',
            confidence: bill.confidence || 0.5,
            category: bill.category
        }));
    }

    calculateGroceryVariance() {
        const spending = this.profile.behaviorPatterns?.category_spending || {};
        const grocery = spending['餐饮'] || spending['food'] || {};
        return grocery.variance || 0;
    }

    calculateGroceryBaseline() {
        const spending = this.profile.behaviorPatterns?.category_spending || {};
        const grocery = spending['餐饮'] || spending['food'] || {};
        return grocery.average || 0;
    }

    detectPossibleDebts() {
        // Look for interest charges or card-like merchants
        const hasInterest = this.profile.cashflowVitals?.interest_payments?.value > 0;
        const hasCardPayments = this.profile.obligations?.debt_payments?.length > 0;
        return hasInterest || hasCardPayments;
    }

    detectIrregularSpikes() {
        const spikes = [];
        const patterns = this.profile.behaviorPatterns?.irregular_spikes || [];
        
        patterns.forEach(spike => {
            if (spike.category === 'travel' && spike.annual_total > 1000) {
                spikes.push('travel');
            }
            if (spike.category === 'gifts' && spike.annual_total > 500) {
                spikes.push('gifts');
            }
        });
        
        return spikes;
    }

    detectTemptationWindows() {
        const windows = this.profile.llmInferences?.temptation_windows || [];
        return windows.length > 0;
    }

    calculateSuggestedSavings() {
        const income = this.profile.cashflow_vitals?.net_income_avg?.value || 
                      this.profile.cashflowVitals?.net_income_avg?.value || 0;
        const currentSavings = this.profile.cashflow_vitals?.savings_rate_current?.value || 
                              this.profile.cashflowVitals?.savings_rate_current?.value || 0;
        
        // Suggest 10% or current rate, whichever is higher
        const suggested = Math.max(income * 0.1, income * currentSavings);
        return Math.round(suggested / 50) * 50; // Round to nearest 50
    }

    calculateFinalBudget() {
        // Get income from responses or profile (handle both naming conventions)
        const profileIncome = this.profile.cashflow_vitals?.net_income_avg?.value || 
                            this.profile.cashflowVitals?.net_income_avg?.value || 0;
        
        // Use the response from S3 if available, otherwise use profile
        const income = this.responses.S3 || this.responses.income || profileIncome;
        
        // Get essentials from S5 response or profile
        const profileEssentials = this.profile.cashflow_vitals?.fixed_costs_monthly?.value || 
                                 this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0;
        const essentials = this.responses.S5 || this.responses.essentials_total || profileEssentials;
        
        // Get savings from S8 response or calculate
        const savings = this.responses.S8 || this.responses.savings_floor || this.calculateSuggestedSavings();
        
        // Get other values from responses
        const sinking = this.responses.S7 || this.responses.sinking_total || 0;
        const minDebt = this.responses.S6 || this.responses.debt_minimums || 0;
        
        // Ensure all values are numbers
        const numIncome = parseFloat(income) || 0;
        const numSavings = parseFloat(savings) || 0;
        const numEssentials = parseFloat(essentials) || 0;
        const numSinking = parseFloat(sinking) || 0;
        const numMinDebt = parseFloat(minDebt) || 0;
        
        const wants = numIncome - numSavings - numEssentials - numSinking - numMinDebt;
        const weekly = Math.round(Math.max(0, wants) / 4.33); // Monthly to weekly
        
        return {
            NI: Math.round(numIncome),
            SF: Math.round(numSavings),
            E: Math.round(numEssentials),
            sinking: Math.round(numSinking),
            Dmin: Math.round(numMinDebt),
            W: Math.round(wants),
            weekly_safe: weekly
        };
    }

    getCategoryEnvelopes(wantsTotal) {
        const categories = this.profile.behaviorPatterns?.category_spending || {};
        const envelopes = [];
        
        // Allocate wants budget to categories based on historical patterns
        const totalHistorical = Object.values(categories)
            .filter(c => !c.is_essential)
            .reduce((sum, c) => sum + (c.average || 0), 0);
        
        Object.entries(categories).forEach(([name, data]) => {
            if (!data.is_essential && data.average > 0) {
                const allocation = Math.round((data.average / totalHistorical) * wantsTotal);
                envelopes.push({
                    name: name,
                    amount: allocation,
                    percentage: Math.round((allocation / wantsTotal) * 100),
                    reason: this.getEnvelopeReason(name, data)
                });
            }
        });
        
        return envelopes;
    }

    getEnvelopeReason(category, data) {
        const intent = this.responses.intent;
        
        if (intent === 'stop_overspending' && data.variance > 0.5) {
            return 'Reduced to control variable spending';
        }
        
        if (category.includes('dining') && this.detectTemptationWindows()) {
            return 'Shifted a bit from rides to groceries to match weekends';
        }
        
        return 'Based on your typical spending';
    }

    getAdvisorReflection() {
        const intent = this.responses.intent;
        const cadence = this.responses.pay_cadence;
        
        const intentMap = {
            'emergency_fund': 'build an emergency fund',
            'debt_payoff': 'pay off high-interest debt',
            'stop_overspending': 'get spending under control',
            'save_for_goal': 'save for your goal'
        };
        
        const cadenceMap = {
            'weekly': 'paid weekly',
            'biweekly': 'paid every two weeks',
            'monthly': 'paid monthly',
            'irregular': 'have irregular income'
        };
        
        return `So you're ${cadenceMap[cadence] || 'paid regularly'} and want to ${intentMap[intent] || 'improve your finances'}—got it. Here's your personalized plan:`;
    }

    // State management
    
    async processResponse(state, response) {
        this.responses[state] = response;
        
        // Special handling for multi-step states
        if (state === 'S4' && response.action !== 'complete') {
            this.responses.currentBillIndex = (this.responses.currentBillIndex || 0) + 1;
        }
        
        if (state === 'S9' && response.action !== 'complete') {
            this.responses.currentPreference = (this.responses.currentPreference || 0) + 1;
        }
        
        return this.getNextState(state);
    }

    getCurrentStateData() {
        switch(this.currentState) {
            case 'S0': return this.getWelcomeState();
            case 'S1': return this.getIntentState();
            case 'S2': return this.getPayCadenceState();
            case 'S3': return this.getIncomeState();
            case 'S4': return this.getFixedBillsState();
            case 'S5': return this.getEssentialsState();
            case 'S6': return this.getDebtsState();
            case 'S7': return this.getIrregularsState();
            case 'S8': return this.getSavingsState();
            case 'S9': return this.getPreferencesState();
            case 'S10': return this.getReviewState();
            default: return null;
        }
    }
}

module.exports = AdvisorFlow;