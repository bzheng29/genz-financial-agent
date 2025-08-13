const BudgetAlgorithm = require('./budget-algorithm');
const readline = require('readline');

class BudgetSetupFlow {
    constructor(profile, config) {
        this.profile = profile;
        this.config = config;
        this.userInputs = {};
        this.confirmations = {};
        this.microAsks = [];
        this.flowState = 'intro';
        this.confidenceThreshold = 0.7;
    }

    async startFlow(interactive = false) {
        const flow = {
            intro: this.showIntro(),
            profile_overview: this.showProfileOverview(),
            micro_asks: this.collectMicroAsks(),
            auto_draft: this.showAutoDraftSummary(),
            pay_bills: this.confirmPayAndBills(),
            goals: this.setGoalsAndPriorities(),
            personalization: this.setPersonalization(),
            plan_review: this.reviewPlan(),
            finalize: this.finalizeBudget()
        };

        if (interactive) {
            return await this.runInteractiveFlow(flow);
        } else {
            return this.runNonInteractiveFlow(flow);
        }
    }

    showIntro() {
        return {
            type: 'intro',
            title: '👋 Let\'s Set Up Your Monthly Budget',
            subtitle: 'We\'ll help you understand your finances and create a personalized plan',
            sections: [
                {
                    icon: '📊',
                    text: 'Review your financial profile'
                },
                {
                    icon: '✅',
                    text: 'Confirm key information'
                },
                {
                    icon: '🎯',
                    text: 'Set your goals'
                },
                {
                    icon: '💰',
                    text: 'Get your personalized budget'
                }
            ],
            action: {
                label: 'Get Started',
                next: 'profile_overview'
            }
        };
    }

    showProfileOverview() {
        const income = this.profile.cashflowVitals.net_income_avg?.value || 0;
        const expenses = (this.profile.cashflowVitals.fixed_costs_monthly?.value || 0) + 
                        (this.profile.cashflowVitals.discretionary_baseline?.value || 0);
        const savingsRate = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        const archetype = this.profile.llmInferences.spending_archetype?.value || 'Unknown';

        return {
            type: 'profile_overview',
            title: '📸 Your Financial Snapshot',
            cards: [
                {
                    title: 'Monthly Cash Flow',
                    items: [
                        {
                            label: 'Income',
                            value: `¥${income.toFixed(2)}`,
                            trend: income > expenses ? 'positive' : 'negative'
                        },
                        {
                            label: 'Expenses',
                            value: `¥${expenses.toFixed(2)}`,
                            trend: 'neutral'
                        },
                        {
                            label: 'Net',
                            value: `¥${(income - expenses).toFixed(2)}`,
                            trend: income > expenses ? 'positive' : 'negative'
                        }
                    ]
                },
                {
                    title: 'Spending Personality',
                    items: [
                        {
                            label: 'Type',
                            value: archetype,
                            icon: this.getArchetypeIcon(archetype)
                        },
                        {
                            label: 'Current Savings',
                            value: `${(savingsRate * 100).toFixed(1)}%`,
                            trend: savingsRate > 0.1 ? 'positive' : 'negative'
                        }
                    ]
                },
                {
                    title: 'Top Spending Areas',
                    items: (this.profile.behaviorPatterns.top_merchants || [])
                        .slice(0, 3)
                        .map(m => ({
                            label: m.category,
                            value: `¥${m.total_spend.toFixed(0)}`,
                            percentage: true
                        }))
                }
            ],
            insights: this.generateProfileInsights(),
            action: {
                label: 'Continue',
                next: 'micro_asks'
            }
        };
    }

    collectMicroAsks() {
        const asks = [];
        
        if (!this.profile.identityLocale.student_status?.value || 
            this.profile.identityLocale.student_status.confidence < this.confidenceThreshold) {
            asks.push({
                id: 'student_status',
                type: 'select',
                question: 'What\'s your current status?',
                options: [
                    { value: 'student', label: '📚 Student' },
                    { value: 'worker', label: '💼 Working' },
                    { value: 'unemployed', label: '🔍 Between jobs' }
                ],
                prefilled: this.profile.identityLocale.student_status?.value,
                confidence: this.profile.identityLocale.student_status?.confidence || 0,
                why: 'This helps us tailor your budget recommendations'
            });
        }

        if (!this.profile.identityLocale.living_situation?.value || 
            this.profile.identityLocale.living_situation.value === 'unknown') {
            asks.push({
                id: 'living_situation',
                type: 'select',
                question: 'What\'s your living situation?',
                options: [
                    { value: 'alone', label: '🏠 Living alone' },
                    { value: 'roommates', label: '👥 With roommates' },
                    { value: 'family', label: '👨‍👩‍👧 With family' }
                ],
                prefilled: this.profile.identityLocale.living_situation?.value,
                confidence: this.profile.identityLocale.living_situation?.confidence || 0,
                why: 'This affects how we calculate shared expenses'
            });
        }

        if (this.profile.cashflowVitals.income_confidence?.value < this.confidenceThreshold) {
            asks.push({
                id: 'monthly_income',
                type: 'input',
                question: 'What\'s your typical monthly income?',
                placeholder: '¥0.00',
                current_value: this.profile.cashflowVitals.net_income_avg?.value,
                why: 'We detected irregular income patterns'
            });
        }

        const lifeEvents = this.profile.llmInferences.life_event_flags || [];
        lifeEvents.forEach(event => {
            if (event.confidence === 'high') {
                asks.push({
                    id: `life_event_${event.event}`,
                    type: 'confirm',
                    question: `We noticed: ${event.event}`,
                    description: event.evidence,
                    options: [
                        { value: true, label: 'Yes, that\'s correct' },
                        { value: false, label: 'No, that\'s not right' }
                    ]
                });
            }
        });

        this.microAsks = asks;

        return {
            type: 'micro_asks',
            title: asks.length > 0 ? '🤔 Quick Questions' : '✅ Profile Complete',
            subtitle: asks.length > 0 ? 
                'Help us fill in a few gaps' : 
                'We have all the info we need!',
            questions: asks,
            skip_allowed: asks.length > 3,
            action: {
                label: asks.length > 0 ? 'Submit Answers' : 'Continue',
                next: 'auto_draft'
            }
        };
    }

    showAutoDraftSummary() {
        const budgetAlgo = new BudgetAlgorithm(this.profile, this.config);
        const budget = budgetAlgo.calculateMonthlyBudget();
        
        const income = this.profile.cashflowVitals.net_income_avg?.value || budget.NI;
        const fixedCosts = this.profile.cashflowVitals.fixed_costs_monthly?.value || 0;
        const discretionary = this.profile.cashflowVitals.discretionary_baseline?.value || 0;

        return {
            type: 'auto_draft',
            title: '📝 Your Draft Budget',
            subtitle: 'We\'ve prefilled based on your transaction history - review and adjust',
            profile_based: true,
            sections: [
                {
                    title: 'Income',
                    editable: true,
                    items: [
                        {
                            id: 'monthly_income',
                            label: 'Monthly Take-Home',
                            value: income,
                            prefilled: true,
                            source: 'Calculated from your transactions',
                            confidence: this.profile.cashflowVitals.income_confidence?.value || 0.5,
                            help: 'Conservative estimate after taxes',
                            min: 0,
                            max: income * 2
                        }
                    ]
                },
                {
                    title: 'Essentials',
                    editable: true,
                    items: [
                        {
                            id: 'fixed_costs',
                            label: 'Fixed Costs',
                            value: fixedCosts,
                            prefilled: fixedCosts > 0,
                            source: 'Detected from recurring payments',
                            confidence: 0.8,
                            help: 'Rent, utilities, insurance',
                            min: 0
                        },
                        {
                            id: 'variable_essentials',
                            label: 'Variable Essentials',
                            value: discretionary || (budget.E - fixedCosts),
                            prefilled: discretionary > 0,
                            source: 'Based on your spending patterns',
                            confidence: 0.7,
                            help: 'Groceries, transport, necessities',
                            min: 300
                        }
                    ]
                },
                {
                    title: 'Savings',
                    editable: true,
                    items: [
                        {
                            id: 'savings_rate',
                            label: 'Target Savings',
                            value: budget.S,
                            percentage: (budget.S / income * 100).toFixed(1) + '%',
                            current_rate: (this.profile.cashflowVitals.savings_rate_current?.value * 100).toFixed(1) + '%',
                            prefilled: true,
                            source: 'Optimized from your current ' + (this.profile.cashflowVitals.savings_rate_current?.value * 100).toFixed(1) + '% rate',
                            confidence: 0.8,
                            help: 'Pay yourself first',
                            min: 0,
                            max: income * 0.5
                        }
                    ]
                }
            ],
            summary: {
                total_allocated: income,
                remaining_for_wants: budget.W,
                status: budget.W >= 0 ? 'balanced' : 'deficit',
                improvement_from_current: this.calculateImprovement(budget)
            },
            action: {
                label: 'Confirm Amounts',
                next: 'pay_bills'
            }
        };
    }

    confirmPayAndBills() {
        const payCycle = this.profile.identityLocale.pay_cycle?.value || 'monthly';
        const detectedBills = this.detectRecurringBills();
        const hasConfidentPayCycle = this.profile.identityLocale.pay_cycle?.confidence > 0.7;

        return {
            type: 'pay_bills',
            title: '💳 Pay Schedule & Bills',
            sections: [
                {
                    title: hasConfidentPayCycle ? 'Confirm your pay schedule' : 'How often do you get paid?',
                    type: 'pay_cycle',
                    current: payCycle,
                    prefilled: hasConfidentPayCycle,
                    confidence: this.profile.identityLocale.pay_cycle?.confidence || 0,
                    source: hasConfidentPayCycle ? 'Detected from income pattern' : null,
                    options: [
                        { value: 'weekly', label: 'Every week', icon: '📅' },
                        { value: 'biweekly', label: 'Every 2 weeks', icon: '📆' },
                        { value: 'monthly', label: 'Once a month', icon: '🗓️' },
                        { value: 'irregular', label: 'It varies', icon: '❓' }
                    ]
                },
                {
                    title: 'Recurring Bills (Auto-detected)',
                    subtitle: 'We found these based on your transactions',
                    type: 'bills_list',
                    items: detectedBills,
                    prefilled: detectedBills.length > 0,
                    add_button: {
                        label: '+ Add Bill',
                        action: 'add_bill'
                    }
                }
            ],
            detected_confidence: detectedBills.length > 0 ? 0.7 : 0.3,
            action: {
                label: 'Continue',
                next: 'goals'
            }
        };
    }

    setGoalsAndPriorities() {
        const currentSavingsRate = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        const hasDebt = (this.profile.obligationsSinkingFunds.debts || []).length > 0;

        return {
            type: 'goals',
            title: '🎯 Your Financial Goals',
            sections: [
                {
                    title: 'What matters most to you?',
                    type: 'priority_selector',
                    max_selections: 3,
                    options: [
                        { 
                            id: 'emergency_fund',
                            label: 'Build Emergency Fund',
                            icon: '🛡️',
                            description: '3-6 months expenses'
                        },
                        {
                            id: 'save_more',
                            label: 'Save More Money',
                            icon: '💰',
                            description: 'Increase savings rate'
                        },
                        {
                            id: 'pay_debt',
                            label: 'Pay Off Debt',
                            icon: '💳',
                            description: 'Become debt-free',
                            recommended: hasDebt
                        },
                        {
                            id: 'invest',
                            label: 'Start Investing',
                            icon: '📈',
                            description: 'Grow wealth'
                        },
                        {
                            id: 'big_purchase',
                            label: 'Save for Purchase',
                            icon: '🎁',
                            description: 'House, car, travel'
                        },
                        {
                            id: 'control_spending',
                            label: 'Control Spending',
                            icon: '🎮',
                            description: 'Better habits',
                            recommended: currentSavingsRate < 0
                        }
                    ]
                },
                {
                    title: 'Minimum Savings Target',
                    type: 'slider',
                    id: 'min_savings_floor',
                    current: 10,
                    min: 0,
                    max: 30,
                    step: 5,
                    unit: '%',
                    labels: {
                        0: 'Flexible',
                        10: 'Standard',
                        20: 'Aggressive',
                        30: 'Super Saver'
                    }
                }
            ],
            high_apr_detected: this.detectHighAPRDebt(),
            action: {
                label: 'Set Goals',
                next: 'personalization'
            }
        };
    }

    setPersonalization() {
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        const temptationWindows = this.profile.llmInferences.temptation_windows || [];

        return {
            type: 'personalization',
            title: '⚙️ Personalize Your Experience',
            sections: [
                {
                    title: 'Coaching Style',
                    type: 'radio',
                    id: 'nudges_level',
                    current: 'standard',
                    options: [
                        {
                            value: 'quiet',
                            label: 'Gentle',
                            description: 'Minimal notifications, only critical alerts',
                            icon: '🤫'
                        },
                        {
                            value: 'standard',
                            label: 'Balanced',
                            description: 'Smart reminders at key moments',
                            icon: '💬',
                            recommended: true
                        },
                        {
                            value: 'strict',
                            label: 'Strict Coach',
                            description: 'Frequent check-ins and accountability',
                            icon: '📢',
                            recommended: archetype === 'Impulse Buyer'
                        }
                    ]
                },
                {
                    title: 'Do Not Disturb',
                    type: 'time_range',
                    id: 'do_not_disturb',
                    start: '22:00',
                    end: '08:00',
                    help: 'No notifications during these hours'
                },
                {
                    title: 'Smart Protections',
                    type: 'toggles',
                    items: [
                        {
                            id: 'late_night_freeze',
                            label: 'Late-Night Shopping Freeze',
                            description: 'Block purchases 11pm-6am',
                            enabled: archetype === 'Impulse Buyer',
                            recommended: temptationWindows.some(w => 
                                w.time_period.includes('Night') || 
                                w.time_period.includes('Evening')
                            )
                        },
                        {
                            id: 'weekend_warnings',
                            label: 'Weekend Spend Alerts',
                            description: 'Extra warnings on weekends',
                            enabled: false,
                            recommended: this.profile.behaviorPatterns.spend_cadence?.value?.weekday_vs_weekend === 'weekend_heavy'
                        },
                        {
                            id: 'category_limits',
                            label: 'Category Hard Limits',
                            description: 'Auto-block when envelope empty',
                            enabled: true
                        },
                        {
                            id: 'cooling_period',
                            label: 'Purchase Cooling Period',
                            description: '24hr delay for large purchases',
                            enabled: false
                        }
                    ]
                }
            ],
            action: {
                label: 'Review Plan',
                next: 'plan_review'
            }
        };
    }

    reviewPlan() {
        const budgetAlgo = new BudgetAlgorithm(this.profile, this.config);
        const budget = budgetAlgo.calculateMonthlyBudget();
        const summary = budgetAlgo.getSummary();

        return {
            type: 'plan_review',
            title: '📋 Your Budget Plan',
            status: budget.W >= 0 ? 'ready' : 'needs_adjustment',
            hero_metrics: [
                {
                    label: 'Weekly Safe-to-Spend',
                    value: `¥${Math.max(0, summary.weekly_safe_to_spend).toFixed(2)}`,
                    icon: '💰',
                    status: summary.weekly_safe_to_spend > 0 ? 'good' : 'warning'
                },
                {
                    label: 'Monthly Savings',
                    value: `¥${summary.allocations.savings.toFixed(2)}`,
                    icon: '🏦',
                    percentage: `${(summary.allocations.savings / budget.NI * 100).toFixed(0)}%`
                },
                {
                    label: 'Emergency Buffer',
                    value: `¥${summary.grace_bucket.total.toFixed(2)}`,
                    icon: '🛡️',
                    help: 'For unexpected expenses'
                }
            ],
            envelope_preview: this.getEnvelopePreview(budget),
            protocols: [
                {
                    title: 'Overspend Protection',
                    icon: '🚨',
                    description: summary.grace_bucket.total > 0 ? 
                        `¥${summary.grace_bucket.total.toFixed(2)} grace buffer + smart rebalancing` :
                        'Smart rebalancing from other categories'
                },
                {
                    title: 'Payday Reset',
                    icon: '🎉',
                    description: this.getPaydayDescription()
                },
                {
                    title: 'Recovery Mode',
                    icon: '🔄',
                    description: 'Automatic adjustment if you overspend'
                }
            ],
            warnings: this.generatePlanWarnings(summary),
            action: {
                label: budget.W >= 0 ? 'Activate Budget' : 'Adjust Plan',
                next: budget.W >= 0 ? 'finalize' : 'auto_draft',
                secondary: {
                    label: 'Back to Edit',
                    next: 'auto_draft'
                }
            }
        };
    }

    finalizeBudget() {
        const budgetAlgo = new BudgetAlgorithm(this.profile, this.config);
        const budget = budgetAlgo.calculateMonthlyBudget();
        const summary = budgetAlgo.getSummary();
        
        const archetype = this.profile.llmInferences.spending_archetype?.value || 'Balanced Spender';
        const topSpendingAreas = (this.profile.behaviorPatterns.top_merchants || [])
            .slice(0, 3)
            .map(m => m.category);

        return {
            type: 'success',
            title: '🎉 Budget Activated!',
            message: 'Your personalized budget is now active',
            
            personalized_summary: {
                archetype: archetype,
                archetype_icon: this.getArchetypeIcon(archetype),
                top_categories: topSpendingAreas,
                improvement_areas: this.getImprovementAreas()
            },
            
            budget_breakdown: {
                monthly_income: summary.monthly_income,
                allocations: {
                    essentials: {
                        amount: summary.allocations.essentials,
                        percentage: (summary.allocations.essentials / summary.monthly_income * 100).toFixed(0)
                    },
                    savings: {
                        amount: summary.allocations.savings,
                        percentage: (summary.allocations.savings / summary.monthly_income * 100).toFixed(0)
                    },
                    wants: {
                        amount: summary.allocations.wants,
                        percentage: (summary.allocations.wants / summary.monthly_income * 100).toFixed(0)
                    }
                },
                weekly_safe_to_spend: Math.max(0, summary.weekly_safe_to_spend),
                grace_buffer: summary.grace_bucket.total
            },
            
            next_steps: [
                {
                    icon: '📱',
                    text: 'Smart nudges customized for ' + archetype
                },
                {
                    icon: '💰',
                    text: `Weekly safe-to-spend: ¥${Math.max(0, summary.weekly_safe_to_spend).toFixed(2)}`
                },
                {
                    icon: '🎯',
                    text: this.getPersonalizedGoalMessage()
                },
                {
                    icon: '📊',
                    text: 'Real-time tracking with ' + (this.profile.behaviorPatterns.top_merchants?.length || 0) + ' merchants monitored'
                }
            ],
            
            envelope_details: this.getDetailedEnvelopes(budget),
            
            quick_actions: [
                {
                    label: 'View Full Budget',
                    action: 'view_budget'
                },
                {
                    label: 'Configure Alerts',
                    action: 'setup_notifications'
                },
                {
                    label: 'See Spending Envelopes',
                    action: 'view_envelopes'
                }
            ],
            
            motivational: this.getMotivationalMessage(),
            
            key_metrics: {
                current_savings_rate: (this.profile.cashflowVitals.savings_rate_current?.value * 100).toFixed(1) + '%',
                target_savings_rate: (summary.allocations.savings / summary.monthly_income * 100).toFixed(1) + '%',
                monthly_flexibility: budget.W,
                emergency_readiness: summary.grace_bucket.total > 0
            }
        };
    }

    // Helper methods
    getArchetypeIcon(archetype) {
        const icons = {
            'Impulse Buyer': '🛍️',
            'Steady Saver': '🏦',
            'Social Spender': '👥',
            'Experience Seeker': '✈️',
            'Minimalist': '🌱',
            'Bargain Hunter': '🔍',
            'Foodie': '🍜',
            'Tech Enthusiast': '💻'
        };
        return icons[archetype] || '💰';
    }

    generateProfileInsights() {
        const insights = [];
        const savingsRate = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        const archetype = this.profile.llmInferences.spending_archetype?.value;

        if (savingsRate < 0) {
            insights.push({
                type: 'warning',
                text: 'You\'re spending more than you earn'
            });
        } else if (savingsRate > 0.2) {
            insights.push({
                type: 'success',
                text: 'Great savings rate! Above average'
            });
        }

        if (archetype === 'Experience Seeker') {
            insights.push({
                type: 'info',
                text: 'You value experiences over material things'
            });
        }

        const topCategory = this.profile.behaviorPatterns.top_merchants?.[0]?.category;
        if (topCategory) {
            insights.push({
                type: 'info',
                text: `Highest spending: ${topCategory}`
            });
        }

        return insights;
    }

    detectRecurringBills() {
        const bills = [];
        const transactions = this.profile.transactions || [];
        
        const recurringPatterns = [
            { keyword: '房租', category: 'Rent', icon: '🏠' },
            { keyword: '电费', category: 'Electricity', icon: '💡' },
            { keyword: '水费', category: 'Water', icon: '💧' },
            { keyword: '网费', category: 'Internet', icon: '🌐' },
            { keyword: '电话费', category: 'Phone', icon: '📱' },
            { keyword: '保险', category: 'Insurance', icon: '🛡️' }
        ];

        recurringPatterns.forEach(pattern => {
            const found = transactions.find(t => 
                t.title?.includes(pattern.keyword) || 
                t.content?.includes(pattern.keyword)
            );
            
            if (found) {
                bills.push({
                    id: pattern.category.toLowerCase(),
                    name: pattern.category,
                    amount: parseFloat(found.amount),
                    icon: pattern.icon,
                    detected: true,
                    editable: true
                });
            }
        });

        return bills;
    }

    detectHighAPRDebt() {
        const debts = this.profile.obligationsSinkingFunds.debts || [];
        const highAPR = debts.find(d => d.apr > 0.18);
        
        if (highAPR) {
            return {
                detected: true,
                message: `High-interest debt detected (${(highAPR.apr * 100).toFixed(1)}% APR)`,
                recommendation: 'Consider prioritizing this for faster payoff'
            };
        }
        
        return null;
    }

    getEnvelopePreview(budget) {
        if (!budget.envelopes || Object.keys(budget.envelopes).length === 0) {
            return {
                message: 'No discretionary spending available',
                status: 'warning',
                envelopes: []
            };
        }

        const topEnvelopes = Object.entries(budget.envelopes)
            .sort((a, b) => b[1].monthly - a[1].monthly)
            .slice(0, 4)
            .map(([category, envelope]) => ({
                category: category,
                monthly: envelope.monthly,
                weekly: envelope.monthly / 4,
                percentage: (envelope.share * 100).toFixed(0)
            }));

        return {
            message: 'Your spending envelopes',
            status: 'ok',
            envelopes: topEnvelopes
        };
    }

    getPaydayDescription() {
        const payCycle = this.profile.identityLocale.pay_cycle?.value || 'monthly';
        const descriptions = {
            weekly: 'Envelopes refresh every week',
            biweekly: 'Envelopes refresh every 2 weeks',
            monthly: 'Envelopes refresh monthly',
            irregular: 'Manual refresh when you get paid'
        };
        return descriptions[payCycle];
    }

    generatePlanWarnings(summary) {
        const warnings = [];

        if (summary.stabilization_needed) {
            warnings.push({
                type: 'critical',
                message: 'Budget needs adjustment - expenses exceed income',
                action: 'Review expenses'
            });
        }

        if (summary.allocations.savings < summary.monthly_income * 0.05) {
            warnings.push({
                type: 'warning',
                message: 'Savings below recommended minimum',
                action: 'Increase savings'
            });
        }

        if (summary.forecast.breach_warnings.length > 0) {
            warnings.push({
                type: 'info',
                message: `${summary.forecast.breach_warnings.length} categories at risk of overspending`,
                action: 'View details'
            });
        }

        return warnings;
    }

    calculateImprovement(budget) {
        const currentSavings = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        const targetSavings = budget.S / budget.NI;
        const improvement = targetSavings - currentSavings;
        
        return {
            savings_increase: improvement > 0 ? `+${(improvement * 100).toFixed(1)}%` : null,
            better_control: budget.W > 0,
            structured_spending: true
        };
    }

    getImprovementAreas() {
        const areas = [];
        const savingsRate = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        
        if (savingsRate < 0.1) {
            areas.push('Build emergency savings');
        }
        
        if (archetype === 'Impulse Buyer') {
            areas.push('Control impulse spending');
        }
        
        const topSpending = this.profile.behaviorPatterns.top_merchants?.[0];
        if (topSpending && topSpending.total_spend > this.profile.cashflowVitals.net_income_avg?.value * 0.3) {
            areas.push(`Optimize ${topSpending.category} spending`);
        }
        
        return areas;
    }

    getPersonalizedGoalMessage() {
        const goals = this.userInputs.goals || [];
        const savingsRate = this.profile.cashflowVitals.savings_rate_current?.value || 0;
        
        if (goals.includes('emergency_fund')) {
            return 'Building your 3-month emergency fund';
        } else if (goals.includes('pay_debt')) {
            return 'Accelerating debt payoff strategy';
        } else if (savingsRate < 0) {
            return 'Getting your spending under control';
        } else {
            return 'Growing your wealth steadily';
        }
    }

    getDetailedEnvelopes(budget) {
        if (!budget.envelopes || Object.keys(budget.envelopes).length === 0) {
            return {
                available: false,
                message: 'Building envelope system...'
            };
        }

        const envelopes = Object.entries(budget.envelopes)
            .map(([category, envelope]) => ({
                category: category,
                monthly: envelope.monthly,
                weekly: envelope.monthly / 4,
                daily: envelope.monthly / 30,
                percentage: (envelope.share * 100).toFixed(0),
                icon: this.getCategoryIcon(category)
            }))
            .sort((a, b) => b.monthly - a.monthly);

        return {
            available: true,
            total_discretionary: budget.W,
            envelopes: envelopes
        };
    }

    getCategoryIcon(category) {
        const icons = {
            'Food & Dining': '🍜',
            'Shopping': '🛍️',
            'Entertainment': '🎬',
            'Transportation': '🚗',
            'Personal Care': '💅',
            'Health & Fitness': '💪',
            'Travel': '✈️',
            'Education': '📚',
            'Subscriptions': '📱',
            'Other': '📦'
        };
        
        return icons[category] || '💰';
    }

    getMotivationalMessage() {
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        const messages = {
            'Experience Seeker': 'Ready to fund your next adventure! 🚀',
            'Impulse Buyer': 'Let\'s build better habits together! 💪',
            'Steady Saver': 'Keep up the great work! 🌟',
            'Social Spender': 'Balance fun with financial freedom! 🎉',
            'Minimalist': 'Simple living, maximum impact! 🌱'
        };
        
        return messages[archetype] || 'Your journey to financial wellness starts now! 💰';
    }

    // Non-interactive flow for testing
    runNonInteractiveFlow(flow) {
        const results = {};
        Object.entries(flow).forEach(([step, data]) => {
            results[step] = data;
        });
        return results;
    }

    // Interactive flow for CLI
    async runInteractiveFlow(flow) {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        // Implementation would handle actual user interaction
        // For now, return the flow structure
        rl.close();
        return this.runNonInteractiveFlow(flow);
    }
}

module.exports = BudgetSetupFlow;