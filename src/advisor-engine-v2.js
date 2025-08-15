/**
 * Advisor Engine V2 - Profile-Powered Intelligent Budget Setup
 * Minimal, personalized, one-ask-per-screen flow
 */

class AdvisorEngineV2 {
    constructor(profile, config = {}) {
        this.profile = profile;
        this.config = {
            confidenceThreshold: 0.75,
            autoSkipDelay: 2000,
            conservativeMultiplier: 0.9,
            ...config
        };
        
        this.state = {
            currentStep: 0,
            responses: {},
            prefills: {},
            decisions: [],
            skipLog: []
        };
        
        this.initializeIntelligence();
    }
    
    initializeIntelligence() {
        // Extract key intelligence from profile
        this.intelligence = {
            // Income patterns
            payFrequency: this.detectPayFrequency(),
            incomeStability: this.profile.cashflowVitals?.income_stability?.value || 'stable',
            netIncome: this.getConservativeIncome(),
            
            // Spending patterns (handle both formats)
            archetype: this.profile.archetype || 
                      this.profile.llmInferences?.spending_archetype?.value || 'balanced',
            adherenceStyle: this.profile.adherenceStyle ||
                          this.profile.llmInferences?.budget_adherence_style?.value || 'steady',
            
            // Risk factors (handle both formats)
            endOfCycleSqueeze: this.profile.endOfCycleSqueeze ?? 
                             (this.profile.behaviorPatterns?.end_of_cycle_squeeze?.value || false),
            temptationWindows: this.profile.temptationWindows ||
                             this.profile.behaviorPatterns?.temptation_windows?.value || [],
            overspendTriggers: this.profile.overspendTriggers ||
                             this.profile.behaviorPatterns?.overspend_triggers?.value || [],
            
            // Life context
            lifeEvents: this.profile.llmInferences?.life_event_flags?.value || [],
            livingBudget: this.profile.identityLocale?.living_situation?.value,
            
            // Financial health
            emergencyGap: this.calculateEmergencyGap(),
            hasHighAPRDebt: this.detectHighAPRDebt(),
            subscriptionBloat: this.profile.llmInferences?.subscription_bloat_score?.value || 0,
            
            // Data quality
            coverage90d: this.profile.dataQuality?.coverage_90d?.value || 0,
            confidence: this.calculateOverallConfidence()
        };
    }
    
    detectPayFrequency() {
        const payroll = this.profile.behaviorPatterns?.payroll_patterns?.value;
        if (!payroll) return { frequency: 'monthly', confidence: 0.3 };
        
        // Analyze payroll timing patterns
        const intervals = payroll.intervals || [];
        if (intervals.includes(14)) return { frequency: 'biweekly', confidence: 0.9 };
        if (intervals.includes(15)) return { frequency: 'semimonthly', confidence: 0.85 };
        if (intervals.includes(7)) return { frequency: 'weekly', confidence: 0.8 };
        if (intervals.includes(30) || intervals.includes(31)) return { frequency: 'monthly', confidence: 0.85 };
        
        return { frequency: 'monthly', confidence: 0.5 };
    }
    
    getConservativeIncome() {
        // Handle both profile formats
        const income = this.profile.netIncome?.value || 
                      this.profile.cashflowVitals?.net_income_avg?.value || 0;
        const confidence = this.profile.netIncome?.confidence ||
                         this.profile.cashflowVitals?.net_income_avg?.confidence || 0.5;
        const stability = this.intelligence?.incomeStability;
        
        // Apply conservative multiplier based on stability and confidence
        let multiplier = 1.0;
        if (stability === 'irregular') multiplier *= 0.85;
        if (confidence < 0.7) multiplier *= 0.9;
        
        return {
            value: Math.floor(income * multiplier),
            original: income,
            confidence: confidence,
            adjustment: multiplier < 1 ? 'conservative' : 'standard'
        };
    }
    
    calculateEmergencyGap() {
        const current = this.profile.cashflowVitals?.emergency_fund_months?.value || 0;
        const target = 3; // Minimum recommended months
        return Math.max(0, target - current);
    }
    
    detectHighAPRDebt() {
        const debts = this.profile.behaviorPatterns?.debt_patterns?.value || [];
        const threshold = 15; // APR threshold
        
        return debts.some(debt => {
            const hasInterest = debt.interest_detected || false;
            const likelyHighAPR = debt.apr_estimate > threshold;
            return hasInterest && likelyHighAPR;
        });
    }
    
    calculateOverallConfidence() {
        const factors = [
            this.profile.dataQuality?.coverage_90d?.value || 0,
            this.profile.cashflowVitals?.net_income_avg?.confidence || 0,
            this.profile.cashflowVitals?.fixed_costs_monthly?.confidence || 0
        ];
        
        return factors.reduce((sum, val) => sum + val, 0) / factors.length;
    }
    
    // STEP DEFINITIONS
    getSteps() {
        return [
            this.stepIntro(),
            this.stepPrimaryFocus(),
            this.stepPayCadence(),
            this.stepIncomeConfirmation(),
            this.stepFixedBills(),
            this.stepVariableEssentials(),
            this.stepDebts(),
            this.stepIrregulars(),
            this.stepSavingsGoal(),
            this.stepGuardrails(),
            this.stepAllocationPreview(),
            this.stepCommit()
        ];
    }
    
    stepIntro() {
        const archetype = this.intelligence.archetype;
        const archetypeMessages = {
            'conscious_spender': "我们注意到您在花费上很有选择性，我们会保持这一点。",
            'convenience_seeker': "您重视时间胜过金钱，我们会考虑进去。",
            'social_spender': "您的消费偏社交性，我们会保持实际。",
            'minimalist': "您保持简单，完美适合清晰的预算。",
            'rollercoaster': "您的消费有波动，我们会增加灵活性。",
            'balanced': "您保持平衡，让我们来优化它。",
            'Experience Seeker': "您追求体验，我们会平衡享受与储蓄。"
        };
        
        return {
            id: 'intro',
            type: 'context',
            title: "让我们构建您的每周可支配预算",
            subtitle: archetypeMessages[archetype] || "我们会根据您的模式定制。",
            visual: 'confidence',
            confidence: this.intelligence.confidence,
            action: {
                primary: "开始",
                type: 'continue'
            }
        };
    }
    
    stepPrimaryFocus() {
        const prefill = this.determinePrimaryFocus();
        
        return {
            id: 'primary_focus',
            type: 'single_choice',
            title: "现在什么最重要？",
            prefill: prefill.value,
            confidence: prefill.confidence,
            becauseTag: prefill.reason,
            options: [
                {
                    id: 'emergency',
                    label: '建立应急基金',
                    icon: '🛡️'
                },
                {
                    id: 'debt',
                    label: '还清高息债务',
                    icon: '💳'
                },
                {
                    id: 'squeeze',
                    label: '解决月末资金紧张',
                    icon: '📊'
                },
                {
                    id: 'goal',
                    label: '为特定目标储蓄',
                    icon: '🎯'
                }
            ],
            autoSkip: prefill.confidence >= this.config.confidenceThreshold
        };
    }
    
    stepPayCadence() {
        const payFreq = this.intelligence.payFrequency;
        
        return {
            id: 'pay_cadence',
            type: 'single_choice',
            title: "您多久收到一次工资？",
            prefill: payFreq.frequency,
            confidence: payFreq.confidence,
            becauseTag: payFreq.confidence > 0.7 ? "从存款模式检测" : null,
            options: [
                { id: 'weekly', label: '每周', detail: '每7天' },
                { id: 'biweekly', label: '每两周', detail: '每14天' },
                { id: 'semimonthly', label: '每月两次', detail: '月中和月末' },
                { id: 'monthly', label: '每月', detail: '每月一次' }
            ],
            autoSkip: payFreq.confidence >= this.config.confidenceThreshold,
            note: this.intelligence.incomeStability === 'irregular' ? 
                "我们会从保守估计开始，几个周期后调整" : null
        };
    }
    
    stepIncomeConfirmation() {
        const income = this.intelligence.netIncome;
        
        return {
            id: 'income_confirmation',
            type: 'number_input',
            title: "您的税后收入是多少？",
            subtitle: "每次工资，税后",
            prefill: income.value,
            confidence: income.confidence,
            becauseTag: income.adjustment === 'conservative' ? 
                "基于波动收入的保守估计" : 
                "基于过去90天平均",
            allowRange: income.confidence < 0.6,
            estimateButton: true,
            decisionReceipt: `我们将使用 ${this.formatCurrency(income.value)} 作为您的基准`,
            autoSkip: income.confidence >= 0.8 && income.adjustment === 'standard'
        };
    }
    
    stepFixedBills() {
        const bills = this.extractFixedBills();
        
        // Return multi-step for each bill
        return {
            id: 'fixed_bills',
            type: 'multi_confirm',
            title: "Confirm your fixed bills",
            items: bills.map(bill => ({
                id: bill.id,
                label: bill.name,
                amount: bill.amount,
                confidence: bill.confidence,
                becauseTag: bill.detected ? "Detected recurring" : "Estimated",
                mergeSuggestion: bill.duplicate ? `Might overlap with ${bill.duplicate}` : null
            })),
            subscriptionFlag: this.intelligence.subscriptionBloat > 0.3 ? 
                "Consider pausing some subscriptions?" : null
        };
    }
    
    stepVariableEssentials() {
        const essentials = this.calculateEssentialBaselines();
        
        return {
            id: 'variable_essentials',
            type: 'multi_number',
            title: "Your essential spending",
            items: [
                {
                    id: 'groceries',
                    label: 'Groceries',
                    prefill: essentials.groceries.value,
                    confidence: essentials.groceries.confidence,
                    becauseTag: essentials.groceries.adjusted ? 
                        `Adjusted for ${essentials.groceries.reason}` : 
                        "90-day baseline",
                    icon: '🛒'
                },
                {
                    id: 'transport',
                    label: 'Transportation',
                    prefill: essentials.transport.value,
                    confidence: essentials.transport.confidence,
                    becauseTag: "Commute + basics",
                    icon: '🚇'
                }
            ],
            note: this.intelligence.archetype === 'convenience_seeker' ? 
                "Kept realistic for your convenience preferences" : null
        };
    }
    
    stepDebts() {
        const debts = this.extractDebts();
        
        if (debts.length === 0) {
            return {
                id: 'debts',
                type: 'skip',
                skipReason: 'No debts detected'
            };
        }
        
        return {
            id: 'debts',
            type: 'debt_config',
            title: "Debt payments",
            items: debts.map(debt => ({
                id: debt.id,
                name: debt.name,
                minPayment: debt.minPayment,
                highAPR: debt.highAPR,
                confidence: debt.confidence,
                becauseTag: debt.highAPR ? "High interest detected" : null
            })),
            decisionReceipt: debts.some(d => d.highAPR) ? 
                "We'll route extra to high-interest debt" : null
        };
    }
    
    stepIrregulars() {
        const irregulars = this.detectIrregulars();
        
        return {
            id: 'irregulars',
            type: 'multi_select',
            title: "Irregular expenses to plan for",
            subtitle: "We'll set aside monthly",
            preselected: irregulars.detected,
            options: [
                { id: 'travel', label: 'Travel', icon: '✈️' },
                { id: 'gifts', label: 'Gifts & holidays', icon: '🎁' },
                { id: 'medical', label: 'Medical & health', icon: '🏥' },
                { id: 'car', label: 'Car maintenance', icon: '🚗' },
                { id: 'home', label: 'Home repairs', icon: '🏠' },
                { id: 'clothing', label: 'Clothing & gear', icon: '👕' }
            ],
            becauseTag: irregulars.reason,
            skipButton: true
        };
    }
    
    stepSavingsGoal() {
        const recommendation = this.calculateSavingsRecommendation();
        
        return {
            id: 'savings_goal',
            type: 'slider_with_goal',
            title: "Monthly savings target",
            subtitle: "Pay yourself first",
            slider: {
                min: 0,
                max: Math.floor(this.intelligence.netIncome.value * 0.3),
                prefill: recommendation.floor,
                markers: [
                    { value: recommendation.minimum, label: 'Minimum' },
                    { value: recommendation.recommended, label: 'Recommended' },
                    { value: recommendation.aggressive, label: 'Aggressive' }
                ]
            },
            goal: {
                prompt: "Top savings goal (optional)",
                options: ['Emergency fund', 'Vacation', 'Big purchase', 'Investment']
            },
            becauseTag: recommendation.reason,
            note: this.intelligence.hasHighAPRDebt ? 
                "Split between emergency fund and debt payoff" : null
        };
    }
    
    stepGuardrails() {
        const guardrails = this.recommendGuardrails();
        
        return {
            id: 'guardrails',
            type: 'guardrail_config',
            title: "Your spending guardrails",
            subtitle: "Gentle nudges, not blocks",
            settings: {
                strictness: {
                    prefill: guardrails.strictness,
                    options: ['flexible', 'balanced', 'strict']
                },
                temptationWindows: {
                    detected: this.intelligence.temptationWindows,
                    label: "Enable gentle reminders during risky times?"
                },
                speedBumps: {
                    categories: guardrails.riskCategories,
                    label: "Add pause before purchases in these?"
                }
            },
            becauseTag: guardrails.reason,
            transparency: "These add friction, not barriers"
        };
    }
    
    stepAllocationPreview() {
        const allocation = this.calculateSmartAllocation();
        
        return {
            id: 'allocation_preview',
            type: 'allocation_view',
            title: "Your weekly Safe-to-Spend",
            mathStrip: {
                income: allocation.income,
                minus: [
                    { label: 'Savings', value: allocation.savings },
                    { label: 'Essentials', value: allocation.essentials },
                    { label: 'Sinking', value: allocation.sinking },
                    { label: 'Debt', value: allocation.debtMin }
                ],
                equals: { label: 'Weekly Safe', value: allocation.weeklyWants }
            },
            categories: allocation.wantCategories.map(cat => ({
                id: cat.id,
                label: cat.label,
                amount: Math.round(cat.amount / 4.33), // Convert to weekly
                monthlyAmount: cat.amount, // Keep monthly for reference
                adjustment: cat.adjustment,
                reason: cat.reason
            })),
            weeklyPlan: {
                total: allocation.weeklyWants,
                distribution: allocation.weeklyDistribution,
                frontLoad: allocation.frontLoad
            },
            editable: true
        };
    }
    
    stepCommit() {
        const summary = this.generateCommitmentSummary();
        
        return {
            id: 'commit',
            type: 'commitment',
            title: "Ready to start",
            decisionReceipt: summary.decisions,
            firstWeek: {
                focus: summary.week1Focus,
                watchPoints: summary.watchPoints,
                coachTip: summary.coachTip
            },
            action: {
                primary: "Start my budget",
                secondary: "Adjust more"
            }
        };
    }
    
    // INTELLIGENCE METHODS
    determinePrimaryFocus() {
        // High confidence auto-selection based on profile
        if (this.intelligence.emergencyGap > 2) {
            return {
                value: 'emergency',
                confidence: 0.9,
                reason: "No emergency cushion detected"
            };
        }
        
        if (this.intelligence.hasHighAPRDebt) {
            return {
                value: 'debt',
                confidence: 0.85,
                reason: "High-interest charges detected"
            };
        }
        
        if (this.intelligence.endOfCycleSqueeze) {
            return {
                value: 'squeeze',
                confidence: 0.8,
                reason: "Tight cash before payday pattern"
            };
        }
        
        return {
            value: null,
            confidence: 0.3,
            reason: null
        };
    }
    
    extractFixedBills() {
        const fixed = this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0;
        const breakdown = this.profile.cashflowVitals?.fixed_breakdown || {};
        
        // Get recurring bills from the profile (wrapped in ProfileField)
        const recurringField = this.profile.obligationsSinkingFunds?.recurring_bills;
        const recurring = recurringField?.value || [];
        
        const bills = [];
        
        // Add detected recurring charges
        if (Array.isArray(recurring)) {
            recurring.forEach(item => {
                if (item.confidence > 0.6) {
                    bills.push({
                        id: item.merchant || item.type || 'bill',
                        name: item.name || item.merchant || 'Recurring Bill',
                        amount: Math.round(item.amount),
                        confidence: item.confidence,
                        detected: true,
                        category: item.type || 'other',
                        frequency: item.frequency || 'monthly'
                    });
                }
            });
        }
        
        // Add standard categories if not detected
        const standards = ['rent', 'utilities', 'phone', 'internet', 'insurance'];
        standards.forEach(cat => {
            if (!bills.find(b => b.category === cat)) {
                bills.push({
                    id: cat,
                    name: this.humanizeCategory(cat),
                    amount: breakdown[cat] || this.estimateCategory(cat),
                    confidence: 0.4,
                    detected: false,
                    category: cat
                });
            }
        });
        
        // Check for duplicates
        bills.forEach(bill => {
            const similar = bills.find(b => 
                b.id !== bill.id && 
                Math.abs(b.amount - bill.amount) < 5 &&
                this.similarityScore(b.name, bill.name) > 0.7
            );
            if (similar) bill.duplicate = similar.name;
        });
        
        return bills.sort((a, b) => b.confidence - a.confidence);
    }
    
    calculateEssentialBaselines() {
        // Get category spending data from profile
        const categorySpending = this.profile.behaviorPatterns?.category_spending?.value || {};
        const groupedSpending = this.profile.behaviorPatterns?.grouped_spending?.value || {};
        
        // Get grocery spending (includes groceries + household items)
        const groceryGroup = groupedSpending.groceries || {};
        const groceryMonthly = groceryGroup.monthly_avg || 400;
        const groceryConfidence = groceryGroup.confidence || 0.5;
        
        // Get transport spending
        const transportGroup = groupedSpending.transport || {};
        const transportMonthly = transportGroup.monthly_avg || 150;
        const transportConfidence = transportGroup.confidence || 0.5;
        
        // Adjust for life events and archetype
        let groceryMultiplier = 1.0;
        let groceryReason = null;
        
        if (this.intelligence.lifeEvents.includes('moved')) {
            groceryMultiplier = 1.1;
            groceryReason = 'recent move';
        }
        
        if (this.intelligence.archetype === 'convenience_seeker') {
            groceryMultiplier *= 1.2;
            groceryReason = 'convenience preferences';
        }
        
        console.log('Essential baselines from category spending:');
        console.log('  Groceries:', groceryMonthly, 'confidence:', groceryConfidence);
        console.log('  Transport:', transportMonthly, 'confidence:', transportConfidence);
        
        return {
            groceries: {
                value: Math.round(groceryMonthly * groceryMultiplier),
                confidence: groceryConfidence,
                adjusted: groceryMultiplier !== 1.0,
                reason: groceryReason
            },
            transport: {
                value: Math.round(transportMonthly),
                confidence: transportConfidence
            }
        };
    }
    
    extractDebts() {
        const debtPatterns = this.profile.behaviorPatterns?.debt_patterns?.value || [];
        const interestCharges = this.profile.cashflowVitals?.interest_charges || [];
        
        return debtPatterns.map(debt => ({
            id: debt.account_id,
            name: debt.account_name || 'Credit Card',
            minPayment: debt.min_payment || Math.round(debt.balance * 0.02),
            balance: debt.balance,
            highAPR: debt.apr_estimate > 15 || debt.interest_detected,
            confidence: debt.confidence || 0.6
        }));
    }
    
    detectIrregulars() {
        const detected = [];
        const patterns = this.profile.behaviorPatterns?.seasonal_patterns || {};
        const lifeEvents = this.intelligence.lifeEvents;
        
        // Check for travel
        if (patterns.travel_spend > 0 || lifeEvents.includes('travel')) {
            detected.push('travel');
        }
        
        // Check for gifting
        if (patterns.gift_spend > 0 || patterns.holiday_spike) {
            detected.push('gifts');
        }
        
        // Check for medical
        if (patterns.medical_spend > 0) {
            detected.push('medical');
        }
        
        return {
            detected,
            reason: detected.length > 0 ? 
                `${detected.length} categories with past activity` : null
        };
    }
    
    calculateSavingsRecommendation() {
        const income = this.intelligence.netIncome.value;
        const emergencyGap = this.intelligence.emergencyGap;
        const hasDebt = this.intelligence.hasHighAPRDebt;
        
        // Base recommendations
        const minimum = Math.round(income * 0.05);
        const recommended = Math.round(income * (hasDebt ? 0.10 : 0.15));
        const aggressive = Math.round(income * 0.20);
        
        // Adjust floor based on emergency gap
        const floor = emergencyGap > 1 ? 
            Math.max(minimum, Math.round(income * 0.10)) : minimum;
        
        return {
            floor,
            minimum,
            recommended,
            aggressive,
            reason: emergencyGap > 1 ? 
                `Building ${emergencyGap} month emergency buffer` :
                hasDebt ? "Balancing savings with debt payoff" : "Standard savings target"
        };
    }
    
    recommendGuardrails() {
        const archetype = this.intelligence.archetype;
        const adherence = this.intelligence.adherenceStyle;
        const triggers = this.intelligence.overspendTriggers;
        
        // Determine strictness
        let strictness = 'balanced';
        if (adherence === 'rollercoaster') strictness = 'flexible';
        if (adherence === 'disciplined') strictness = 'strict';
        
        // Identify risk categories
        const riskCategories = [];
        if (triggers.includes('dining')) riskCategories.push('restaurants');
        if (triggers.includes('shopping')) riskCategories.push('shopping');
        if (triggers.includes('entertainment')) riskCategories.push('entertainment');
        
        return {
            strictness,
            riskCategories,
            reason: adherence === 'rollercoaster' ? 
                "Extra flexibility for variable patterns" :
                "Standard guardrails for your style"
        };
    }
    
    calculateSmartAllocation() {
        const income = this.intelligence.netIncome.value;
        const responses = this.state.responses;
        
        // Calculate fixed allocations
        const savings = responses.savings || 0;
        const essentials = this.sumEssentials();
        const sinking = this.calculateSinking();
        const debtMin = this.sumDebtMinimums();
        
        console.log('\n=== SMART ALLOCATION DEBUG ===');
        console.log('Income:', income);
        console.log('Savings:', savings);
        console.log('Essentials calculated:', essentials);
        console.log('Sinking funds:', sinking);
        console.log('Debt minimums:', debtMin);
        
        // Calculate wants budget
        const monthlyWants = income - savings - essentials - sinking - debtMin;
        const weeklyWants = Math.round(monthlyWants / 4.33);
        
        // Smart category allocation
        const wantCategories = this.allocateWantCategories(monthlyWants);
        
        // Weekly distribution
        const distribution = this.calculateWeeklyDistribution(weeklyWants);
        
        return {
            income,
            savings,
            essentials,
            sinking,
            debtMin,
            monthlyWants,
            weeklyWants,
            wantCategories,
            weeklyDistribution: distribution.weekly,
            frontLoad: distribution.frontLoad
        };
    }
    
    allocateWantCategories(budget) {
        const archetype = this.intelligence.archetype;
        const triggers = this.intelligence.overspendTriggers;
        
        // Get historical spending patterns
        const groupedSpending = this.profile.behaviorPatterns?.grouped_spending?.value || {};
        const diningSpend = groupedSpending.dining_out?.monthly_avg || 0;
        const shoppingSpend = groupedSpending.shopping?.monthly_avg || 0;
        const entertainmentSpend = groupedSpending.entertainment?.monthly_avg || 0;
        const personalSpend = groupedSpending.personal_care?.monthly_avg || 0;
        
        const totalHistorical = diningSpend + shoppingSpend + entertainmentSpend + personalSpend;
        
        // Calculate percentages based on historical spending if available
        let allocations;
        if (totalHistorical > 0) {
            // Use actual spending patterns
            allocations = {
                dining: Math.round((diningSpend / totalHistorical) * 100),
                shopping: Math.round((shoppingSpend / totalHistorical) * 100),
                entertainment: Math.round((entertainmentSpend / totalHistorical) * 100),
                personal: Math.round((personalSpend / totalHistorical) * 100)
            };
            
            console.log('Using historical spending patterns for wants allocation:', allocations);
        } else {
            // Fall back to archetype-based defaults
            const defaults = {
                'conscious_spender': { dining: 25, shopping: 20, entertainment: 30, personal: 25 },
                'convenience_seeker': { dining: 35, shopping: 15, entertainment: 25, personal: 25 },
                'social_spender': { dining: 30, shopping: 20, entertainment: 35, personal: 15 },
                'minimalist': { dining: 20, shopping: 15, entertainment: 20, personal: 45 },
                'balanced': { dining: 25, shopping: 25, entertainment: 25, personal: 25 }
            };
            allocations = defaults[archetype] || defaults.balanced;
            console.log('Using archetype defaults for wants allocation:', allocations);
        }
        
        const base = allocations;
        const categories = [];
        
        // Adjust for overspend triggers
        Object.entries(base).forEach(([cat, pct]) => {
            let adjustedPct = pct;
            let adjustment = null;
            let reason = null;
            
            if (triggers.includes(cat)) {
                adjustedPct *= 0.9; // Reduce risky categories
                adjustment = 'reduced';
                reason = 'Overspend risk area';
            }
            
            categories.push({
                id: cat,
                label: this.humanizeCategory(cat),
                amount: Math.round(budget * (adjustedPct / 100)),
                adjustment,
                reason
            });
        });
        
        return categories;
    }
    
    calculateWeeklyDistribution(weeklyBudget) {
        const squeeze = this.intelligence.endOfCycleSqueeze;
        const payFreq = this.state.responses.payFrequency || 'monthly';
        
        let distribution = [];
        let frontLoad = false;
        
        if (squeeze && payFreq === 'monthly') {
            // Front-load first two weeks
            distribution = [
                Math.round(weeklyBudget * 1.2),
                Math.round(weeklyBudget * 1.1),
                Math.round(weeklyBudget * 0.9),
                Math.round(weeklyBudget * 0.8)
            ];
            frontLoad = true;
        } else {
            // Even distribution
            distribution = [weeklyBudget, weeklyBudget, weeklyBudget, weeklyBudget];
        }
        
        return { weekly: distribution, frontLoad };
    }
    
    generateCommitmentSummary() {
        const decisions = [];
        const responses = this.state.responses;
        
        // Build decision list
        if (responses.primaryFocus) {
            decisions.push(`Focus: ${this.humanizeChoice(responses.primaryFocus)}`);
        }
        
        if (responses.savings > 0) {
            decisions.push(`Saving: ${this.formatCurrency(responses.savings)}/month`);
        }
        
        if (this.intelligence.hasHighAPRDebt) {
            decisions.push('Extra payments to high-interest debt');
        }
        
        // Week 1 focus
        const archetype = this.intelligence.archetype;
        const week1Focus = this.getWeek1Focus(archetype);
        
        // Watch points based on temptation windows
        const watchPoints = this.intelligence.temptationWindows.map(w => ({
            time: w.window,
            tip: w.trigger_type === 'social' ? 'Social spending spike' : 'Impulse window'
        }));
        
        // Coach tip
        const coachTip = this.getCoachTip(archetype, responses.primaryFocus);
        
        return {
            decisions,
            week1Focus,
            watchPoints,
            coachTip
        };
    }
    
    // UTILITY METHODS
    formatCurrency(amount) {
        return new Intl.NumberFormat('zh-CN', {
            style: 'currency',
            currency: 'CNY',
            minimumFractionDigits: 0
        }).format(amount);
    }
    
    humanizeCategory(cat) {
        const map = {
            'dining': 'Dining Out',
            'shopping': 'Shopping',
            'entertainment': 'Entertainment',
            'personal': 'Personal Care',
            'rent': 'Rent/Mortgage',
            'utilities': 'Utilities',
            'phone': 'Phone',
            'internet': 'Internet',
            'insurance': 'Insurance'
        };
        return map[cat] || cat.charAt(0).toUpperCase() + cat.slice(1);
    }
    
    humanizeChoice(choice) {
        const map = {
            'emergency': 'Build emergency fund',
            'debt': 'Pay down high-interest debt',
            'squeeze': 'Stop end-of-month squeeze',
            'goal': 'Save for specific goal'
        };
        return map[choice] || choice;
    }
    
    similarityScore(str1, str2) {
        // Simple similarity check
        const s1 = str1.toLowerCase();
        const s2 = str2.toLowerCase();
        if (s1 === s2) return 1;
        if (s1.includes(s2) || s2.includes(s1)) return 0.8;
        return 0;
    }
    
    estimateCategory(cat) {
        // Default estimates by category
        const estimates = {
            'rent': 1200,
            'utilities': 150,
            'phone': 50,
            'internet': 60,
            'insurance': 200
        };
        return estimates[cat] || 100;
    }
    
    sumEssentials() {
        const bills = this.state.responses.bills || {};
        const essentials = this.state.responses.essentials || {};
        
        console.log('\nCalculating essentials sum:');
        
        // If no bills provided, use detected fixed costs
        let billTotal = 0;
        if (Object.keys(bills).length === 0) {
            // Use detected fixed costs from profile
            const fixedCosts = this.profile.cashflowVitals?.fixed_costs_monthly?.value || 0;
            const recurringBills = this.profile.obligationsSinkingFunds?.recurring_bills?.value || [];
            
            if (recurringBills.length > 0) {
                billTotal = recurringBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
                console.log(`  - Using detected recurring bills: ${billTotal}`);
            } else if (fixedCosts > 0) {
                billTotal = fixedCosts;
                console.log(`  - Using detected fixed costs: ${billTotal}`);
            }
        } else {
            // Use user-provided bills
            Object.entries(bills).forEach(([key, val]) => {
                console.log(`  - Bill ${key}: ${val || 0}`);
                billTotal += val || 0;
            });
        }
        
        // If no essentials provided, use detected category spending
        let essentialTotal = 0;
        if (Object.keys(essentials).length === 0) {
            // Use detected essential spending from profile
            const groupedSpending = this.profile.behaviorPatterns?.grouped_spending?.value || {};
            const groceries = groupedSpending.groceries?.value?.monthly_avg || groupedSpending.groceries?.monthly_avg || 0;
            const transport = groupedSpending.transport?.value?.monthly_avg || groupedSpending.transport?.monthly_avg || 0;
            
            essentialTotal = groceries + transport;
            console.log(`  - Using detected essentials (groceries: ${groceries}, transport: ${transport}): ${essentialTotal}`);
            
            // Alternative: use the pre-calculated essential spending
            if (essentialTotal === 0) {
                essentialTotal = this.profile.cashflowVitals?.essential_spending?.value || 0;
                console.log(`  - Using pre-calculated essential spending: ${essentialTotal}`);
            }
        } else {
            // Use user-provided essentials
            Object.entries(essentials).forEach(([key, val]) => {
                console.log(`  - Essential ${key}: ${val || 0}`);
                essentialTotal += val || 0;
            });
        }
        
        const total = billTotal + essentialTotal;
        console.log(`  Total essentials: ${total}`);
        
        return total;
    }
    
    calculateSinking() {
        const irregulars = this.state.responses.irregulars || [];
        const annualEstimates = {
            'travel': 2000,
            'gifts': 800,
            'medical': 600,
            'car': 500,
            'home': 400,
            'clothing': 600
        };
        
        console.log('\nCalculating sinking funds:');
        console.log('Selected irregular categories:', irregulars);
        
        const annual = irregulars.reduce((sum, cat) => {
            const estimate = annualEstimates[cat] || 0;
            console.log(`  - ${cat}: ${estimate}/year`);
            return sum + estimate;
        }, 0);
        
        const monthly = Math.round(annual / 12);
        console.log(`  Total yearly: ${annual}`);
        console.log(`  Monthly sinking: ${monthly}`);
        
        return monthly;
    }
    
    sumDebtMinimums() {
        const debts = this.state.responses.debts || {};
        
        console.log('\nCalculating debt minimums:');
        console.log('Debt responses:', debts);
        
        let total = 0;
        Object.entries(debts).forEach(([key, val]) => {
            console.log(`  - ${key}: ${val || 0}`);
            total += val || 0;
        });
        
        console.log(`  Total debt payments: ${total}`);
        return total;
    }
    
    getWeek1Focus(archetype) {
        const focuses = {
            'conscious_spender': 'Track your planned splurges',
            'convenience_seeker': 'Find efficient alternatives',
            'social_spender': 'Plan group activities wisely',
            'minimalist': 'Stay minimal, stay focused',
            'rollercoaster': 'Start strong, stay flexible',
            'balanced': 'Maintain your rhythm'
        };
        return focuses[archetype] || 'Start with awareness';
    }
    
    getCoachTip(archetype, focus) {
        if (focus === 'emergency') {
            return "Every dollar saved is a step toward security";
        }
        if (focus === 'debt') {
            return "Focus on highest interest first for maximum impact";
        }
        if (focus === 'squeeze') {
            return "Front-loading helps avoid the end-of-month crunch";
        }
        
        const tips = {
            'conscious_spender': "Quality over quantity wins",
            'convenience_seeker': "Time saved is money earned",
            'social_spender': "Suggest free activities too",
            'minimalist': "Less is more, always",
            'balanced': "Consistency is key"
        };
        
        return tips[archetype] || "Small steps, big impact";
    }
}

module.exports = AdvisorEngineV2;