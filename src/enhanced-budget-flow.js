class EnhancedBudgetFlow {
    constructor(profile, config) {
        this.profile = profile;
        this.config = config;
        this.currentStep = 0;
        this.userResponses = {};
        this.confidenceThreshold = 0.7;
        
        this.steps = [
            'profile_review',
            'missing_info',
            'recurring_bills',
            'wants_vs_needs',
            'financial_goals',
            'priorities',
            'budget_preview',
            'final_recommendations'
        ];
    }

    getCurrentStep() {
        return this.steps[this.currentStep];
    }

    getProfileReview() {
        const income = this.profile.cashflowVitals?.net_income_avg?.value || 0;
        const expenses = (this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0) + 
                        (this.profile.cashflowVitals?.discretionary_baseline?.value || 0);
        const savingsRate = this.profile.cashflowVitals?.savings_rate_current?.value || 0;
        const archetype = this.profile.llmInferences?.spending_archetype?.value || 'Unknown';
        
        // Identify areas with low confidence
        const lowConfidenceAreas = this.identifyLowConfidenceAreas();
        const missingInfo = this.identifyMissingInfo();
        
        return {
            type: 'profile_review',
            title: '📊 Let\'s Review Your Financial Profile',
            subtitle: 'Help us understand you better',
            
            sections: [
                {
                    title: 'Your Financial Snapshot',
                    type: 'summary',
                    items: [
                        {
                            label: 'Monthly Income',
                            value: `¥${income.toFixed(2)}`,
                            confidence: this.profile.cashflowVitals?.net_income_avg?.confidence || 0.5,
                            editable: true,
                            id: 'monthly_income',
                            help: 'Your typical take-home pay'
                        },
                        {
                            label: 'Monthly Expenses',
                            value: `¥${expenses.toFixed(2)}`,
                            confidence: 0.7,
                            trend: expenses > income ? 'negative' : 'neutral'
                        },
                        {
                            label: 'Current Savings Rate',
                            value: `${(savingsRate * 100).toFixed(1)}%`,
                            confidence: 0.8,
                            trend: savingsRate > 0.1 ? 'positive' : savingsRate < 0 ? 'negative' : 'neutral'
                        }
                    ]
                },
                
                {
                    title: 'We Think You\'re a(n)...',
                    type: 'personality',
                    archetype: archetype,
                    description: this.getArchetypeDescription(archetype),
                    confidence: this.profile.llmInferences?.spending_archetype?.confidence || 0.7,
                    question: 'Does this sound like you?',
                    options: [
                        { value: 'yes', label: 'Yes, that\'s me!' },
                        { value: 'partial', label: 'Somewhat accurate' },
                        { value: 'no', label: 'Not really' }
                    ]
                },
                
                {
                    title: 'Data Quality Check',
                    type: 'quality',
                    coverage: (this.profile.dataQuality?.coverage_90d?.value * 100) || 0,
                    incomeConfidence: (this.profile.dataQuality?.income_confidence?.value * 100) || 0,
                    missingAreas: missingInfo,
                    lowConfidenceAreas: lowConfidenceAreas
                }
            ],
            
            debugView: this.getDebugView(),
            
            actions: {
                primary: {
                    label: 'Continue',
                    action: 'next_step'
                },
                secondary: {
                    label: 'View Debug Data',
                    action: 'toggle_debug'
                }
            }
        };
    }

    getMissingInfoStep() {
        const questions = [];
        
        // Check student/work status
        if (!this.profile.identityLocale?.student_status?.value || 
            this.profile.identityLocale?.student_status?.confidence < this.confidenceThreshold) {
            questions.push({
                id: 'status',
                type: 'radio',
                question: 'What\'s your current status?',
                required: true,
                options: [
                    { value: 'student', label: '📚 Full-time Student', icon: '📚' },
                    { value: 'working', label: '💼 Working Full-time', icon: '💼' },
                    { value: 'part_time', label: '⏰ Working Part-time', icon: '⏰' },
                    { value: 'freelance', label: '💻 Freelancing/Gig Work', icon: '💻' },
                    { value: 'unemployed', label: '🔍 Between Jobs', icon: '🔍' }
                ],
                why: 'This helps us understand your income stability and financial priorities'
            });
        }
        
        // Check living situation
        if (!this.profile.identityLocale?.living_situation?.value || 
            this.profile.identityLocale?.living_situation?.value === 'unknown') {
            questions.push({
                id: 'living',
                type: 'radio',
                question: 'What\'s your living situation?',
                required: true,
                options: [
                    { value: 'alone', label: '🏠 Living Alone', description: 'Renting or owning solo' },
                    { value: 'roommates', label: '👥 With Roommates', description: 'Sharing rent/utilities' },
                    { value: 'partner', label: '💑 With Partner', description: 'Sharing expenses' },
                    { value: 'family', label: '👨‍👩‍👧 With Family', description: 'Living with parents/relatives' }
                ],
                why: 'This affects how we calculate shared expenses and savings potential'
            });
        }
        
        // Check emergency fund
        questions.push({
            id: 'emergency_fund',
            type: 'input',
            inputType: 'number',
            question: 'How much do you have in emergency savings?',
            placeholder: '¥0',
            help: 'Money you can access immediately if needed',
            why: 'This helps us assess your financial safety net'
        });
        
        // Check debts
        questions.push({
            id: 'has_debt',
            type: 'radio',
            question: 'Do you have any debts?',
            options: [
                { value: 'yes', label: 'Yes, I have debts' },
                { value: 'no', label: 'No debts' }
            ],
            followUp: {
                condition: 'yes',
                questions: [
                    {
                        id: 'debt_types',
                        type: 'checkbox',
                        question: 'What types of debt?',
                        options: [
                            { value: 'credit_card', label: '💳 Credit Card' },
                            { value: 'student_loan', label: '🎓 Student Loans' },
                            { value: 'personal_loan', label: '💰 Personal Loan' },
                            { value: 'mortgage', label: '🏡 Mortgage' },
                            { value: 'car_loan', label: '🚗 Car Loan' },
                            { value: 'other', label: '📝 Other' }
                        ]
                    }
                ]
            }
        });
        
        return {
            type: 'missing_info',
            title: '🔍 Let\'s Fill in Some Gaps',
            subtitle: 'A few quick questions to complete your profile',
            progress: {
                current: questions.filter(q => this.userResponses[q.id]).length,
                total: questions.length
            },
            questions: questions,
            canSkip: questions.length > 3,
            actions: {
                primary: {
                    label: 'Continue',
                    action: 'save_and_next'
                },
                skip: {
                    label: 'Skip for Now',
                    action: 'skip_step',
                    visible: questions.length > 3
                }
            }
        };
    }

    getRecurringBillsStep() {
        // Detect recurring transactions
        const detectedBills = this.detectRecurringBills();
        const categories = this.categorizeRecurringExpenses();
        
        return {
            type: 'recurring_bills',
            title: '💳 Your Recurring Bills & Subscriptions',
            subtitle: 'Let\'s make sure we caught everything',
            
            sections: [
                {
                    title: 'Detected Regular Payments',
                    type: 'bill_list',
                    items: detectedBills.map(bill => ({
                        id: bill.id,
                        name: bill.name,
                        amount: bill.amount,
                        frequency: bill.frequency,
                        category: bill.category,
                        confidence: bill.confidence,
                        lastDate: bill.lastDate,
                        editable: true,
                        removable: true
                    }))
                },
                
                {
                    title: 'Common Bills You Might Have',
                    type: 'quick_add',
                    suggestions: [
                        { name: '📱 Phone Bill', category: 'utilities', typical: '¥50-150' },
                        { name: '🌐 Internet', category: 'utilities', typical: '¥100-300' },
                        { name: '💡 Electricity', category: 'utilities', typical: '¥100-500' },
                        { name: '💧 Water', category: 'utilities', typical: '¥50-200' },
                        { name: '🏠 Rent', category: 'housing', typical: '¥1500-5000' },
                        { name: '🎵 Music Streaming', category: 'entertainment', typical: '¥10-30' },
                        { name: '📺 Video Streaming', category: 'entertainment', typical: '¥20-100' },
                        { name: '🏋️ Gym Membership', category: 'health', typical: '¥100-500' },
                        { name: '🚇 Transit Pass', category: 'transport', typical: '¥100-300' }
                    ]
                },
                
                {
                    title: 'Bill Summary',
                    type: 'summary',
                    totalMonthly: detectedBills.reduce((sum, bill) => sum + bill.monthlyAmount, 0),
                    breakdown: categories
                }
            ],
            
            addBillForm: {
                fields: [
                    { id: 'name', label: 'Bill Name', type: 'text', required: true },
                    { id: 'amount', label: 'Amount', type: 'number', required: true },
                    { id: 'frequency', label: 'How Often?', type: 'select', options: ['Monthly', 'Weekly', 'Yearly'] },
                    { id: 'category', label: 'Category', type: 'select', options: Object.keys(categories) }
                ]
            },
            
            actions: {
                primary: {
                    label: 'Looks Good',
                    action: 'confirm_bills'
                },
                secondary: {
                    label: 'Add Bill',
                    action: 'show_add_form'
                }
            }
        };
    }

    getWantsVsNeedsAnalysis() {
        const transactions = this.profile.transactions || [];
        const categorizedSpending = this.categorizeWantsVsNeeds();
        
        return {
            type: 'wants_vs_needs',
            title: '🎯 Wants vs Needs Analysis',
            subtitle: 'Understanding where your money really goes',
            
            visualization: {
                type: 'donut_chart',
                data: [
                    { label: 'Needs', value: categorizedSpending.needs.total, color: '#10b981' },
                    { label: 'Wants', value: categorizedSpending.wants.total, color: '#6366f1' },
                    { label: 'Savings', value: Math.max(0, categorizedSpending.savings), color: '#f59e0b' }
                ],
                centerText: `${categorizedSpending.needs.percentage}% Needs`
            },
            
            sections: [
                {
                    title: '🏠 Your Needs',
                    subtitle: `¥${categorizedSpending.needs.total.toFixed(2)}/month`,
                    description: 'Essential expenses you can\'t avoid',
                    items: categorizedSpending.needs.categories.map(cat => ({
                        name: cat.name,
                        amount: cat.amount,
                        percentage: cat.percentage,
                        icon: cat.icon,
                        examples: cat.examples,
                        adjustable: cat.adjustable,
                        optimizationTip: cat.tip
                    }))
                },
                
                {
                    title: '✨ Your Wants', 
                    subtitle: `¥${categorizedSpending.wants.total.toFixed(2)}/month`,
                    description: 'Discretionary spending that brings joy',
                    items: categorizedSpending.wants.categories.map(cat => ({
                        name: cat.name,
                        amount: cat.amount,
                        percentage: cat.percentage,
                        icon: cat.icon,
                        examples: cat.examples,
                        priority: cat.priority,
                        question: 'How important is this to you?',
                        slider: {
                            min: 0,
                            max: 10,
                            value: cat.priority || 5,
                            id: `priority_${cat.id}`
                        }
                    }))
                },
                
                {
                    title: '💡 Quick Insights',
                    type: 'insights',
                    items: [
                        {
                            condition: categorizedSpending.needs.percentage > 70,
                            text: 'Your needs take up a large portion of income - focus on increasing income or reducing fixed costs',
                            type: 'warning'
                        },
                        {
                            condition: categorizedSpending.wants.percentage > 40,
                            text: 'You have good flexibility in wants spending - this is where you can optimize',
                            type: 'info'
                        },
                        {
                            condition: categorizedSpending.savings < 0,
                            text: 'Currently spending more than earning - let\'s fix this together',
                            type: 'danger'
                        }
                    ].filter(item => item.condition)
                }
            ],
            
            recommendations: this.getWantsOptimizationTips(categorizedSpending),
            
            actions: {
                primary: {
                    label: 'Continue',
                    action: 'save_priorities'
                }
            }
        };
    }

    getFinancialGoalsStep() {
        return {
            type: 'financial_goals',
            title: '🎯 Your Financial Goals',
            subtitle: 'What are you working towards?',
            
            sections: [
                {
                    title: 'Short-term Goals (Next 6 months)',
                    type: 'goal_selector',
                    timeframe: 'short',
                    options: [
                        {
                            id: 'emergency_fund',
                            icon: '🛡️',
                            title: 'Build Emergency Fund',
                            description: '3-6 months of expenses saved',
                            currentProgress: this.calculateEmergencyFundProgress(),
                            targetAmount: this.calculateEmergencyFundTarget(),
                            selected: false
                        },
                        {
                            id: 'pay_off_credit',
                            icon: '💳',
                            title: 'Pay Off Credit Cards',
                            description: 'Eliminate high-interest debt',
                            currentDebt: this.getHighInterestDebt(),
                            selected: false,
                            visible: this.hasHighInterestDebt()
                        },
                        {
                            id: 'save_for_purchase',
                            icon: '🛍️',
                            title: 'Save for Specific Purchase',
                            description: 'New phone, laptop, etc.',
                            customAmount: true,
                            selected: false
                        },
                        {
                            id: 'reduce_spending',
                            icon: '📉',
                            title: 'Reduce Spending',
                            description: 'Cut expenses by specific amount',
                            customPercentage: true,
                            selected: false
                        }
                    ]
                },
                
                {
                    title: 'Long-term Goals (1+ years)',
                    type: 'goal_selector',
                    timeframe: 'long',
                    options: [
                        {
                            id: 'retirement',
                            icon: '🏖️',
                            title: 'Start Retirement Savings',
                            description: 'Begin investing for the future',
                            selected: false
                        },
                        {
                            id: 'home_purchase',
                            icon: '🏡',
                            title: 'Save for Home',
                            description: 'Down payment for property',
                            customAmount: true,
                            selected: false
                        },
                        {
                            id: 'investment',
                            icon: '📈',
                            title: 'Build Investment Portfolio',
                            description: 'Grow wealth through investing',
                            selected: false
                        },
                        {
                            id: 'education',
                            icon: '🎓',
                            title: 'Education/Skills',
                            description: 'Invest in learning',
                            customAmount: true,
                            selected: false
                        },
                        {
                            id: 'travel',
                            icon: '✈️',
                            title: 'Travel Fund',
                            description: 'Save for adventures',
                            customAmount: true,
                            selected: false
                        }
                    ]
                },
                
                {
                    title: 'Your Top Priority',
                    type: 'priority_rank',
                    question: 'If you could only focus on one thing, what would it be?',
                    selectedGoals: [] // Populated from above selections
                }
            ],
            
            goalCalculator: {
                title: 'Goal Achievement Calculator',
                description: 'Based on your selections, here\'s what it would take:',
                calculations: [] // Populated based on selected goals
            },
            
            actions: {
                primary: {
                    label: 'Set Goals',
                    action: 'save_goals'
                },
                skip: {
                    label: 'Skip for Now',
                    action: 'skip_goals'
                }
            }
        };
    }

    getBudgetPreview() {
        const budgetAlgo = require('./budget-algorithm');
        const algo = new budgetAlgo(this.profile, this.config);
        
        // Apply user responses and goals
        this.applyUserInputsToBudget(algo);
        
        const budget = algo.calculateMonthlyBudget();
        const summary = algo.getSummary();
        
        return {
            type: 'budget_preview',
            title: '📊 Your Personalized Budget',
            subtitle: 'Based on everything we\'ve learned about you',
            
            visualization: {
                type: 'budget_breakdown',
                income: budget.NI,
                allocations: [
                    { category: 'Needs', amount: budget.E, color: '#10b981', percentage: (budget.E/budget.NI*100) },
                    { category: 'Wants', amount: budget.W, color: '#6366f1', percentage: (budget.W/budget.NI*100) },
                    { category: 'Savings', amount: budget.S, color: '#f59e0b', percentage: (budget.S/budget.NI*100) },
                    { category: 'Debt', amount: budget.Dmin, color: '#ef4444', percentage: (budget.Dmin/budget.NI*100) }
                ]
            },
            
            sections: [
                {
                    title: 'Your Numbers',
                    type: 'budget_table',
                    editable: true,
                    items: [
                        {
                            label: 'Monthly Income',
                            value: budget.NI,
                            editable: true,
                            id: 'income',
                            help: 'After-tax take home'
                        },
                        {
                            label: 'Essential Expenses',
                            value: budget.E,
                            breakdown: this.getEssentialsBreakdown(budget),
                            editable: false
                        },
                        {
                            label: 'Discretionary (Wants)',
                            value: budget.W,
                            breakdown: this.getWantsBreakdown(budget),
                            editable: false
                        },
                        {
                            label: 'Savings Target',
                            value: budget.S,
                            percentage: (budget.S/budget.NI*100),
                            editable: true,
                            id: 'savings',
                            help: 'Pay yourself first'
                        },
                        {
                            label: 'Debt Payments',
                            value: budget.Dmin,
                            breakdown: this.getDebtBreakdown(),
                            editable: false
                        }
                    ]
                },
                
                {
                    title: 'Weekly Safe-to-Spend',
                    type: 'highlight',
                    value: summary.weekly_safe_to_spend,
                    description: 'This is what you can spend each week on wants after all obligations',
                    breakdown: {
                        daily: summary.weekly_safe_to_spend / 7,
                        weekly: summary.weekly_safe_to_spend,
                        monthly: budget.W
                    }
                },
                
                {
                    title: 'Your Spending Envelopes',
                    type: 'envelopes',
                    items: Object.entries(budget.envelopes || {}).map(([category, envelope]) => ({
                        category: category,
                        monthly: envelope.monthly,
                        weekly: envelope.monthly / 4,
                        percentage: envelope.share * 100,
                        icon: this.getCategoryIcon(category)
                    }))
                },
                
                {
                    title: 'Budget Health Check',
                    type: 'health_indicators',
                    items: [
                        {
                            label: '50/30/20 Rule',
                            status: this.check503020Rule(budget),
                            description: 'Needs/Wants/Savings balance'
                        },
                        {
                            label: 'Emergency Fund',
                            status: this.checkEmergencyFund(),
                            description: 'Financial safety net'
                        },
                        {
                            label: 'Debt-to-Income',
                            status: this.checkDebtRatio(budget),
                            description: 'Debt payment burden'
                        }
                    ]
                }
            ],
            
            warnings: this.getBudgetWarnings(budget),
            
            actions: {
                primary: {
                    label: 'Finalize Budget',
                    action: 'accept_budget'
                },
                secondary: {
                    label: 'Adjust Numbers',
                    action: 'edit_budget'
                }
            }
        };
    }

    getFinalRecommendations() {
        const recommendations = this.generatePersonalizedRecommendations();
        
        return {
            type: 'final_recommendations',
            title: '🎯 Your Action Plan',
            subtitle: 'Personalized steps to reach your financial goals',
            
            sections: [
                {
                    title: 'Immediate Actions (This Week)',
                    type: 'action_list',
                    priority: 'high',
                    items: recommendations.immediate.map(rec => ({
                        id: rec.id,
                        icon: rec.icon,
                        title: rec.title,
                        description: rec.description,
                        impact: rec.impact,
                        difficulty: rec.difficulty,
                        howTo: rec.steps
                    }))
                },
                
                {
                    title: 'Quick Wins (Next Month)',
                    type: 'action_list',
                    priority: 'medium',
                    items: recommendations.quickWins.map(rec => ({
                        id: rec.id,
                        icon: rec.icon,
                        title: rec.title,
                        description: rec.description,
                        savings: rec.estimatedSavings,
                        timeRequired: rec.timeRequired
                    }))
                },
                
                {
                    title: 'Long-term Strategies',
                    type: 'strategy_cards',
                    items: recommendations.longTerm.map(strategy => ({
                        id: strategy.id,
                        title: strategy.title,
                        timeline: strategy.timeline,
                        milestones: strategy.milestones,
                        resources: strategy.resources
                    }))
                },
                
                {
                    title: 'Your Success Metrics',
                    type: 'metrics',
                    items: [
                        {
                            label: 'Target Savings Rate',
                            current: this.profile.cashflowVitals?.savings_rate_current?.value * 100,
                            target: recommendations.targetSavingsRate,
                            unit: '%'
                        },
                        {
                            label: 'Monthly Savings',
                            current: Math.max(0, this.getCurrentMonthlySavings()),
                            target: recommendations.targetMonthlySavings,
                            unit: '¥'
                        },
                        {
                            label: 'Emergency Fund',
                            current: this.userResponses.emergency_fund || 0,
                            target: recommendations.emergencyFundTarget,
                            unit: '¥'
                        }
                    ]
                }
            ],
            
            summary: {
                title: 'Your Financial Journey',
                message: this.getMotivationalMessage(),
                keyTakeaways: recommendations.keyTakeaways
            },
            
            actions: {
                primary: {
                    label: 'Start My Journey',
                    action: 'activate_plan'
                },
                secondary: {
                    label: 'Download Plan',
                    action: 'download_pdf'
                }
            }
        };
    }

    // Helper methods
    identifyLowConfidenceAreas() {
        const areas = [];
        
        if (this.profile.cashflowVitals?.income_confidence?.value < this.confidenceThreshold) {
            areas.push({
                area: 'Income',
                confidence: this.profile.cashflowVitals.income_confidence.value,
                reason: 'Irregular income patterns detected'
            });
        }
        
        if (this.profile.dataQuality?.coverage_90d?.value < 0.5) {
            areas.push({
                area: 'Transaction History',
                confidence: this.profile.dataQuality.coverage_90d.value,
                reason: 'Limited transaction data'
            });
        }
        
        return areas;
    }

    identifyMissingInfo() {
        const missing = [];
        
        if (!this.profile.identityLocale?.student_status?.value) {
            missing.push('Employment status');
        }
        
        if (!this.profile.identityLocale?.living_situation?.value || 
            this.profile.identityLocale?.living_situation?.value === 'unknown') {
            missing.push('Living situation');
        }
        
        if (!this.profile.obligationsSinkingFunds?.debts || 
            this.profile.obligationsSinkingFunds.debts.length === 0) {
            missing.push('Debt information');
        }
        
        return missing;
    }

    detectRecurringBills() {
        const transactions = this.profile.transactions || [];
        const recurring = [];
        
        // Group transactions by merchant/title
        const merchantGroups = {};
        transactions.forEach(t => {
            const key = t.title || t.content;
            if (!merchantGroups[key]) {
                merchantGroups[key] = [];
            }
            merchantGroups[key].push(t);
        });
        
        // Find patterns
        Object.entries(merchantGroups).forEach(([merchant, trans]) => {
            if (trans.length >= 2) {
                // Check for regular intervals
                const dates = trans.map(t => new Date(t.occurred_date)).sort((a, b) => a - b);
                const intervals = [];
                
                for (let i = 1; i < dates.length; i++) {
                    const days = Math.round((dates[i] - dates[i-1]) / (1000 * 60 * 60 * 24));
                    intervals.push(days);
                }
                
                const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
                let frequency = 'irregular';
                let confidence = 0.5;
                
                if (Math.abs(avgInterval - 30) <= 5) {
                    frequency = 'monthly';
                    confidence = 0.8;
                } else if (Math.abs(avgInterval - 7) <= 2) {
                    frequency = 'weekly';
                    confidence = 0.8;
                }
                
                if (frequency !== 'irregular') {
                    const avgAmount = trans.reduce((sum, t) => sum + parseFloat(t.amount), 0) / trans.length;
                    recurring.push({
                        id: merchant.replace(/\s+/g, '_').toLowerCase(),
                        name: merchant,
                        amount: avgAmount,
                        frequency: frequency,
                        monthlyAmount: frequency === 'weekly' ? avgAmount * 4 : avgAmount,
                        category: trans[0].category1 || 'Other',
                        confidence: confidence,
                        lastDate: dates[dates.length - 1].toISOString().split('T')[0],
                        transactionCount: trans.length
                    });
                }
            }
        });
        
        return recurring.sort((a, b) => b.monthlyAmount - a.monthlyAmount);
    }

    categorizeRecurringExpenses() {
        const bills = this.detectRecurringBills();
        const categories = {};
        
        bills.forEach(bill => {
            const cat = this.mapToRecurringCategory(bill.category);
            if (!categories[cat]) {
                categories[cat] = {
                    name: cat,
                    total: 0,
                    count: 0,
                    items: []
                };
            }
            categories[cat].total += bill.monthlyAmount;
            categories[cat].count += 1;
            categories[cat].items.push(bill);
        });
        
        return categories;
    }

    mapToRecurringCategory(category) {
        const mapping = {
            '房租': 'Housing',
            '水电': 'Utilities',
            '通讯': 'Utilities',
            '交通': 'Transportation',
            '保险': 'Insurance',
            '娱乐': 'Entertainment',
            '教育': 'Education',
            '健康': 'Health',
            '餐饮': 'Food Subscriptions'
        };
        
        return mapping[category] || 'Other';
    }

    categorizeWantsVsNeeds() {
        const transactions = this.profile.transactions || [];
        const income = this.profile.cashflowVitals?.net_income_avg?.value || 0;
        
        const needs = {
            total: 0,
            categories: [],
            percentage: 0
        };
        
        const wants = {
            total: 0,
            categories: [],
            percentage: 0
        };
        
        // Define what counts as needs
        const needCategories = ['房租', '水电', '通讯', '保险', '贷款', '基本食品', '基本交通'];
        const wantCategories = ['娱乐', '购物', '饮品', '外卖', '旅行', '美容', '爱好'];
        
        // Process transactions
        const categoryTotals = {};
        transactions.forEach(t => {
            if (t.direction === 'Expense') {
                const cat = t.category1 || 'Other';
                if (!categoryTotals[cat]) {
                    categoryTotals[cat] = {
                        name: cat,
                        amount: 0,
                        count: 0,
                        examples: []
                    };
                }
                categoryTotals[cat].amount += parseFloat(t.amount);
                categoryTotals[cat].count += 1;
                if (categoryTotals[cat].examples.length < 3) {
                    categoryTotals[cat].examples.push(t.title || t.content);
                }
            }
        });
        
        // Categorize into wants vs needs
        Object.entries(categoryTotals).forEach(([cat, data]) => {
            const monthlyAmount = data.amount / 3; // Assuming 3 months of data
            
            const isNeed = needCategories.some(need => cat.includes(need)) || 
                          ['医疗', '交通'].includes(cat);
            
            const categoryData = {
                name: cat,
                amount: monthlyAmount,
                percentage: income > 0 ? (monthlyAmount / income * 100) : 0,
                icon: this.getCategoryIcon(cat),
                examples: data.examples,
                adjustable: !isNeed,
                priority: 5,
                id: cat.toLowerCase().replace(/\s+/g, '_')
            };
            
            if (isNeed) {
                needs.categories.push(categoryData);
                needs.total += monthlyAmount;
            } else {
                wants.categories.push(categoryData);
                wants.total += monthlyAmount;
            }
        });
        
        needs.percentage = income > 0 ? (needs.total / income * 100) : 0;
        wants.percentage = income > 0 ? (wants.total / income * 100) : 0;
        
        const savings = income - needs.total - wants.total;
        
        return { needs, wants, savings };
    }

    getWantsOptimizationTips(categorized) {
        const tips = [];
        
        categorized.wants.categories.forEach(cat => {
            if (cat.amount > 500) {
                tips.push({
                    category: cat.name,
                    tip: `Consider setting a weekly limit for ${cat.name}`,
                    potential_savings: cat.amount * 0.2
                });
            }
        });
        
        return tips;
    }

    calculateEmergencyFundProgress() {
        const current = this.userResponses.emergency_fund || 0;
        const target = this.calculateEmergencyFundTarget();
        return {
            current: current,
            target: target,
            percentage: target > 0 ? (current / target * 100) : 0
        };
    }

    calculateEmergencyFundTarget() {
        const monthlyExpenses = (this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0) + 
                               (this.profile.cashflowVitals?.discretionary_baseline?.value || 0);
        return monthlyExpenses * 3; // 3 months minimum
    }

    hasHighInterestDebt() {
        return this.profile.obligationsSinkingFunds?.debts?.some(d => d.apr > 0.15) || false;
    }

    getHighInterestDebt() {
        const debts = this.profile.obligationsSinkingFunds?.debts || [];
        return debts.filter(d => d.apr > 0.15)
                   .reduce((sum, d) => sum + (d.balance || 0), 0);
    }

    getCategoryIcon(category) {
        const icons = {
            '餐饮': '🍜',
            '交通': '🚗',
            '购物': '🛍️',
            '娱乐': '🎮',
            '医疗': '🏥',
            '教育': '📚',
            '美容': '💄',
            '旅行': '✈️',
            '房租': '🏠',
            '饮品': '☕'
        };
        return icons[category] || '📦';
    }

    getArchetypeDescription(archetype) {
        const descriptions = {
            'Experience Seeker': 'You value experiences over material possessions, often spending on travel, dining, and activities that create memories.',
            'Impulse Buyer': 'You tend to make spontaneous purchases, especially during emotional moments or when you see good deals.',
            'Steady Saver': 'You\'re disciplined about saving and prefer financial security over immediate gratification.',
            'Social Spender': 'Your spending is influenced by social activities and maintaining relationships.',
            'Minimalist': 'You focus on essentials and value simplicity over accumulation.'
        };
        return descriptions[archetype] || 'We\'re still learning about your spending patterns.';
    }

    getDebugView() {
        return {
            raw_profile: this.profile,
            computed_metrics: {
                income: this.profile.cashflowVitals?.net_income_avg,
                expenses: {
                    fixed: this.profile.cashflowVitals?.fixed_costs_monthly,
                    variable: this.profile.cashflowVitals?.discretionary_baseline
                },
                savings_rate: this.profile.cashflowVitals?.savings_rate_current,
                emergency_months: this.profile.cashflowVitals?.emergency_fund_months
            },
            behavioral_insights: this.profile.llmInferences,
            data_quality: this.profile.dataQuality,
            user_responses: this.userResponses
        };
    }

    generatePersonalizedRecommendations() {
        const archetype = this.profile.llmInferences?.spending_archetype?.value;
        const savingsRate = this.profile.cashflowVitals?.savings_rate_current?.value || 0;
        const goals = this.userResponses.financial_goals || [];
        
        const recommendations = {
            immediate: [],
            quickWins: [],
            longTerm: [],
            targetSavingsRate: 0.2,
            targetMonthlySavings: 0,
            emergencyFundTarget: this.calculateEmergencyFundTarget(),
            keyTakeaways: []
        };
        
        // Immediate actions based on critical issues
        if (savingsRate < 0) {
            recommendations.immediate.push({
                id: 'stop_bleeding',
                icon: '🚨',
                title: 'Stop the Financial Bleeding',
                description: 'Your expenses exceed income - this needs immediate attention',
                impact: 'critical',
                difficulty: 'medium',
                steps: [
                    'Review all subscriptions and cancel unused ones',
                    'Set daily spending limit',
                    'Use cash-only for discretionary spending this week'
                ]
            });
        }
        
        // Quick wins based on archetype
        if (archetype === 'Experience Seeker') {
            recommendations.quickWins.push({
                id: 'experience_budget',
                icon: '✈️',
                title: 'Create an Experience Fund',
                description: 'Set aside money specifically for experiences',
                estimatedSavings: 200,
                timeRequired: '30 minutes'
            });
        }
        
        // Long-term strategies
        recommendations.longTerm.push({
            id: 'wealth_building',
            title: 'Build Long-term Wealth',
            timeline: '12 months',
            milestones: [
                { month: 1, goal: 'Emergency fund started' },
                { month: 3, goal: '¥5000 saved' },
                { month: 6, goal: 'Investment account opened' },
                { month: 12, goal: '3 months expenses saved' }
            ],
            resources: ['Investment guide', 'Savings calculator']
        });
        
        return recommendations;
    }

    getCurrentMonthlySavings() {
        const income = this.profile.cashflowVitals?.net_income_avg?.value || 0;
        const expenses = (this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0) + 
                        (this.profile.cashflowVitals?.discretionary_baseline?.value || 0);
        return income - expenses;
    }

    getMotivationalMessage() {
        const archetype = this.profile.llmInferences?.spending_archetype?.value;
        const messages = {
            'Experience Seeker': 'Your love for experiences doesn\'t have to conflict with financial security. Let\'s fund your adventures responsibly!',
            'Impulse Buyer': 'Small changes in your spending habits can lead to big financial wins. You\'ve got this!',
            'Steady Saver': 'Your disciplined approach is admirable. Let\'s optimize it even further!',
            'Social Spender': 'Maintaining relationships doesn\'t have to break the bank. Let\'s find the balance!',
            'Minimalist': 'Your simple approach to life is a financial superpower. Let\'s maximize it!'
        };
        return messages[archetype] || 'Every journey starts with a single step. Let\'s take yours together!';
    }

    check503020Rule(budget) {
        const needsPercent = (budget.E / budget.NI) * 100;
        const wantsPercent = (budget.W / budget.NI) * 100;
        const savingsPercent = (budget.S / budget.NI) * 100;
        
        if (needsPercent <= 50 && wantsPercent <= 30 && savingsPercent >= 20) {
            return 'good';
        } else if (needsPercent <= 60 && savingsPercent >= 10) {
            return 'warning';
        }
        return 'danger';
    }

    checkEmergencyFund() {
        const current = this.userResponses.emergency_fund || 0;
        const target = this.calculateEmergencyFundTarget();
        
        if (current >= target) return 'good';
        if (current >= target * 0.5) return 'warning';
        return 'danger';
    }

    checkDebtRatio(budget) {
        const ratio = (budget.Dmin / budget.NI) * 100;
        
        if (ratio <= 20) return 'good';
        if (ratio <= 35) return 'warning';
        return 'danger';
    }

    getBudgetWarnings(budget) {
        const warnings = [];
        
        if (budget.W < 0) {
            warnings.push({
                type: 'critical',
                message: 'No room for discretionary spending - budget needs adjustment'
            });
        }
        
        if ((budget.S / budget.NI) < 0.1) {
            warnings.push({
                type: 'warning',
                message: 'Savings rate below recommended 10%'
            });
        }
        
        return warnings;
    }

    getEssentialsBreakdown(budget) {
        return [
            { name: 'Housing', amount: this.profile.cashflowVitals?.fixed_costs_monthly?.value * 0.5 || 0 },
            { name: 'Utilities', amount: this.profile.cashflowVitals?.fixed_costs_monthly?.value * 0.2 || 0 },
            { name: 'Groceries', amount: this.profile.cashflowVitals?.fixed_costs_monthly?.value * 0.3 || 0 }
        ];
    }

    getWantsBreakdown(budget) {
        return Object.entries(budget.envelopes || {}).map(([cat, env]) => ({
            name: cat,
            amount: env.monthly
        }));
    }

    getDebtBreakdown() {
        return this.profile.obligationsSinkingFunds?.debts?.map(d => ({
            name: d.type,
            amount: d.estimated_monthly || 0
        })) || [];
    }

    applyUserInputsToBudget(algo) {
        // Apply user responses to budget algorithm
        if (this.userResponses.monthly_income) {
            algo.profile.cashflowVitals.net_income_avg.value = this.userResponses.monthly_income;
        }
        
        if (this.userResponses.status) {
            algo.profile.identityLocale.student_status.value = this.userResponses.status;
        }
        
        // Apply goal-based adjustments
        const goals = this.userResponses.financial_goals || [];
        if (goals.includes('emergency_fund')) {
            algo.config.savings.default_floor += 0.05;
        }
        
        if (goals.includes('pay_off_credit')) {
            algo.config.savings.debt_diversion_rate = 0.7;
        }
    }
}

module.exports = EnhancedBudgetFlow;