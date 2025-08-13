const DEFAULT_BUDGET_CONFIG = require('./budget-config');

class BudgetAlgorithm {
    constructor(profile, config = DEFAULT_BUDGET_CONFIG) {
        this.profile = profile;
        this.config = config;
        this.budget = {
            NI: 0,
            E: 0,
            SF: 0,
            S: 0,
            Dmin: 0,
            W: 0,
            envelopes: {},
            grace_bucket: 0,
            weekly_allowances: {},
            recovery_plan: null
        };
    }

    calculateMonthlyBudget() {
        this.computeConservativeIncome();
        this.allocateSavings();
        this.calculateEssentials();
        this.calculateSinkingFunds();
        this.calculateDebtMinimums();
        this.calculateDiscretionaryPool();
        this.allocateEnvelopes();
        this.setupWeeklySmoothing();
        this.initializeGraceBucket();
        
        return this.budget;
    }

    computeConservativeIncome() {
        const baseIncome = this.profile.cashflowVitals.net_income_avg?.value || 0;
        const stability = this.profile.cashflowVitals.income_stability?.value || 'irregular';
        
        let haircut = this.config.income.stable_haircut;
        if (stability === 'irregular') {
            haircut = this.config.income.irregular_haircut;
        } else if (stability === 'variable') {
            haircut = this.config.income.variable_haircut;
        }
        
        this.budget.NI = baseIncome * (1 - haircut);
        
        const confidence = this.profile.dataQuality.income_confidence?.value || 0.5;
        if (confidence < this.config.income.confidence_threshold) {
            this.budget.NI *= (0.8 + confidence * 0.2);
        }
        
        return this.budget.NI;
    }

    allocateSavings() {
        const minFloor = this.profile.preferencesGuardrails.min_savings_floor?.value || 
                        this.config.savings.minimum_floor;
        const defaultFloor = this.config.savings.default_floor;
        
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        let archetypeAdjustment = 0;
        if (archetype && this.config.archetypes[archetype]) {
            archetypeAdjustment = this.config.archetypes[archetype].savings_adjustment;
        }
        
        const targetRate = Math.max(minFloor, defaultFloor) + archetypeAdjustment;
        this.budget.S = Math.max(0, this.budget.NI * targetRate);
        
        const debts = this.profile.obligationsSinkingFunds.debts || [];
        const highAprDebt = debts.find(d => d.apr > this.config.savings.high_apr_threshold);
        
        if (highAprDebt) {
            const diversionAmount = this.budget.S * this.config.savings.debt_diversion_rate;
            this.budget.S -= diversionAmount;
            
            if (!this.budget.debt_extra_payments) {
                this.budget.debt_extra_payments = {};
            }
            this.budget.debt_extra_payments[highAprDebt.type] = diversionAmount;
        }
        
        return this.budget.S;
    }

    calculateEssentials() {
        const fixedCosts = this.profile.cashflowVitals.fixed_costs_monthly?.value || 0;
        
        const transactions = this.profile.transactions || [];
        const essentialVariables = this.calculateEssentialVariables(transactions);
        
        this.budget.E = fixedCosts + essentialVariables;
        
        const minimums = {
            food: this.config.essentials.minimum_food_budget,
            transit: this.config.essentials.minimum_transit_budget
        };
        
        const totalMinimum = Object.values(minimums).reduce((sum, val) => sum + val, 0);
        this.budget.E = Math.max(this.budget.E, totalMinimum);
        
        return this.budget.E;
    }

    calculateEssentialVariables(transactions) {
        const recentMonths = 3;
        const now = new Date();
        const cutoffDate = new Date(now.setMonth(now.getMonth() - recentMonths));
        
        const recentTransactions = transactions.filter(t => 
            new Date(t.occurred_date) >= cutoffDate
        );
        
        let essentialTotal = 0;
        this.config.essentials.variable_categories.forEach(category => {
            const categoryTransactions = recentTransactions.filter(t => 
                t.category1 === category || t.category2 === category
            );
            
            if (categoryTransactions.length > 0) {
                const monthlyAvg = categoryTransactions.reduce((sum, t) => 
                    sum + parseFloat(t.amount), 0) / recentMonths;
                
                const clamped = monthlyAvg * this.config.essentials.trend_clamp_factor;
                essentialTotal += clamped;
            }
        });
        
        return essentialTotal;
    }

    calculateSinkingFunds() {
        const irregulars = this.profile.obligationsSinkingFunds.irregulars || [];
        
        this.budget.SF = irregulars.reduce((total, irregular) => {
            return total + (irregular.monthly_allocation || irregular.annual_amount / 12);
        }, 0);
        
        return this.budget.SF;
    }

    calculateDebtMinimums() {
        const debts = this.profile.obligationsSinkingFunds.debts || [];
        
        this.budget.Dmin = debts.reduce((total, debt) => {
            return total + (debt.minimum_payment || debt.estimated_monthly || 0);
        }, 0);
        
        return this.budget.Dmin;
    }

    calculateDiscretionaryPool() {
        this.budget.W = this.budget.NI - (
            this.budget.S + 
            this.budget.E + 
            this.budget.SF + 
            this.budget.Dmin
        );
        
        if (this.budget.W < 0) {
            this.budget.stabilization_needed = true;
            this.budget.stabilization_plan = this.generateStabilizationPlan();
        }
        
        return this.budget.W;
    }

    generateStabilizationPlan() {
        const deficit = Math.abs(this.budget.W);
        const plan = {
            deficit: deficit,
            cuts: [],
            substitutions: [],
            pauses: []
        };
        
        const discretionary = this.profile.cashflowVitals.discretionary_baseline?.value || 0;
        if (discretionary > 0) {
            const wantsCut = Math.min(deficit, discretionary * 0.5);
            plan.cuts.push({
                category: 'discretionary_wants',
                amount: wantsCut,
                description: 'Reduce non-essential spending'
            });
        }
        
        const elasticCategories = Object.entries(
            this.profile.behaviorPatterns.elasticity_by_category || {}
        ).filter(([_, elasticity]) => elasticity.value === 'elastic');
        
        elasticCategories.forEach(([category]) => {
            plan.cuts.push({
                category: category,
                amount: deficit * 0.1,
                description: `Reduce ${category} spending`
            });
        });
        
        plan.substitutions.push(
            { from: '外卖', to: '自己做饭', savings: 200 },
            { from: '打车', to: '公共交通', savings: 150 },
            { from: '咖啡店', to: '自制咖啡', savings: 100 }
        );
        
        if (this.profile.llmInferences.subscription_bloat_score?.value > 50) {
            plan.pauses.push({
                type: 'subscriptions',
                description: 'Pause non-essential subscriptions',
                potential_savings: 100
            });
        }
        
        return plan;
    }

    allocateEnvelopes() {
        if (this.budget.W <= 0) {
            this.budget.envelopes = {};
            return;
        }
        
        const topMerchants = this.profile.behaviorPatterns.top_merchants || [];
        const categoryShares = {};
        let totalSpend = 0;
        
        topMerchants.forEach(merchant => {
            const category = merchant.category;
            if (!categoryShares[category]) {
                categoryShares[category] = 0;
            }
            categoryShares[category] += merchant.total_spend;
            totalSpend += merchant.total_spend;
        });
        
        Object.keys(categoryShares).forEach(category => {
            categoryShares[category] = categoryShares[category] / totalSpend;
        });
        
        const elasticity = this.profile.behaviorPatterns.elasticity_by_category || {};
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        
        this.budget.envelopes = {};
        Object.entries(categoryShares).forEach(([category, share]) => {
            let adjustedShare = share;
            
            const categoryElasticity = elasticity[category]?.value;
            if (categoryElasticity && this.config.envelopes.elasticity_adjustment[categoryElasticity]) {
                adjustedShare *= this.config.envelopes.elasticity_adjustment[categoryElasticity];
            }
            
            let allocation = this.budget.W * adjustedShare;
            
            const cap = this.config.envelopes.category_caps[category];
            if (cap) {
                allocation = Math.min(allocation, this.budget.W * cap);
            }
            
            const floor = this.config.envelopes.category_floors[category];
            if (floor && this.budget.W > floor) {
                allocation = Math.max(allocation, floor);
            }
            
            this.budget.envelopes[category] = {
                monthly: allocation,
                remaining: allocation,
                spent: 0,
                share: adjustedShare
            };
        });
        
        const totalAllocated = Object.values(this.budget.envelopes)
            .reduce((sum, env) => sum + env.monthly, 0);
        
        if (totalAllocated < this.budget.W) {
            const unallocated = this.budget.W - totalAllocated;
            this.budget.envelopes['其他'] = {
                monthly: unallocated,
                remaining: unallocated,
                spent: 0,
                share: unallocated / this.budget.W
            };
        }
        
        return this.budget.envelopes;
    }

    setupWeeklySmoothing() {
        const daysInMonth = 30;
        const weeksInMonth = daysInMonth / 7;
        
        this.budget.weekly_allowances = {};
        
        Object.entries(this.budget.envelopes).forEach(([category, envelope]) => {
            this.budget.weekly_allowances[category] = {
                weekly_amount: envelope.monthly / weeksInMonth,
                current_week_remaining: envelope.monthly / weeksInMonth,
                week_number: 1
            };
        });
        
        const totalWeekly = Object.values(this.budget.weekly_allowances)
            .reduce((sum, allowance) => sum + allowance.weekly_amount, 0);
        
        this.budget.safe_to_spend_weekly = totalWeekly;
        
        return this.budget.weekly_allowances;
    }

    initializeGraceBucket() {
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        let gracePercent = this.config.overspend.grace_bucket_percent;
        
        if (archetype && this.config.archetypes[archetype]) {
            gracePercent += this.config.archetypes[archetype].grace_bucket_boost;
        }
        
        this.budget.grace_bucket = Math.max(0, this.budget.W * gracePercent);
        this.budget.grace_remaining = this.budget.grace_bucket;
        
        return this.budget.grace_bucket;
    }

    processOverspend(category, amount) {
        const envelope = this.budget.envelopes[category];
        if (!envelope) return { success: false, message: 'Category not found' };
        
        const overspend = amount - envelope.remaining;
        if (overspend <= 0) {
            envelope.remaining -= amount;
            envelope.spent += amount;
            return { success: true, message: 'Within budget' };
        }
        
        if (overspend <= this.budget.grace_remaining) {
            this.budget.grace_remaining -= overspend;
            envelope.remaining = 0;
            envelope.spent += amount;
            return { 
                success: true, 
                message: `Used ¥${overspend.toFixed(2)} from grace bucket`,
                grace_used: overspend
            };
        }
        
        const needed = overspend - this.budget.grace_remaining;
        const rebalanced = this.rebalanceFromOtherEnvelopes(category, needed);
        
        if (rebalanced.success) {
            this.budget.grace_remaining = 0;
            envelope.remaining = 0;
            envelope.spent += amount;
            return {
                success: true,
                message: 'Rebalanced from other categories',
                rebalanced_from: rebalanced.transfers
            };
        }
        
        this.triggerRecoveryPlan(needed);
        return {
            success: false,
            message: 'Recovery plan activated',
            recovery_needed: needed
        };
    }

    rebalanceFromOtherEnvelopes(targetCategory, amount) {
        const transfers = [];
        let remaining = amount;
        
        const sortedEnvelopes = Object.entries(this.budget.envelopes)
            .filter(([cat]) => cat !== targetCategory)
            .sort((a, b) => b[1].remaining - a[1].remaining);
        
        for (const [category, envelope] of sortedEnvelopes) {
            const floor = this.config.envelopes.category_floors[category] || 0;
            const available = Math.max(0, envelope.remaining - floor);
            
            if (available > 0) {
                const transfer = Math.min(available, remaining);
                envelope.remaining -= transfer;
                transfers.push({ from: category, amount: transfer });
                remaining -= transfer;
                
                if (remaining <= 0) break;
            }
        }
        
        return {
            success: remaining <= 0,
            transfers: transfers,
            deficit: remaining
        };
    }

    triggerRecoveryPlan(deficit) {
        const weeksToRecover = Math.min(
            this.config.overspend.max_recovery_weeks,
            Math.ceil(deficit / (this.budget.safe_to_spend_weekly * 0.5))
        );
        
        const weeklyTrim = deficit / weeksToRecover;
        
        this.budget.recovery_plan = {
            active: true,
            deficit: deficit,
            weeks_remaining: weeksToRecover,
            weekly_trim: weeklyTrim,
            started_at: new Date(),
            categories_affected: []
        };
        
        Object.entries(this.budget.weekly_allowances).forEach(([category, allowance]) => {
            const trimAmount = weeklyTrim * (allowance.weekly_amount / this.budget.safe_to_spend_weekly);
            allowance.weekly_amount -= trimAmount;
            this.budget.recovery_plan.categories_affected.push({
                category: category,
                trim: trimAmount
            });
        });
        
        return this.budget.recovery_plan;
    }

    rebaseForPayCycle() {
        const payCycle = this.profile.identityLocale.pay_cycle?.value || 'monthly';
        
        if (payCycle === 'weekly') {
            Object.values(this.budget.envelopes).forEach(envelope => {
                envelope.remaining = envelope.monthly / 4;
            });
        } else if (payCycle === 'biweekly') {
            Object.values(this.budget.envelopes).forEach(envelope => {
                envelope.remaining = envelope.monthly / 2;
            });
        }
        
        return this.budget.envelopes;
    }

    forecastEndOfPeriod() {
        const daysInMonth = 30;
        const today = new Date();
        const dayOfMonth = today.getDate();
        const daysRemaining = daysInMonth - dayOfMonth;
        const daysElapsed = dayOfMonth;
        
        const forecast = {
            projected_spend: {},
            breach_warnings: [],
            safe_to_spend_daily: 0
        };
        
        Object.entries(this.budget.envelopes).forEach(([category, envelope]) => {
            const burnRate = daysElapsed > 0 ? envelope.spent / daysElapsed : 0;
            const projectedTotal = envelope.spent + (burnRate * daysRemaining);
            
            forecast.projected_spend[category] = projectedTotal;
            
            const breachPercent = projectedTotal / envelope.monthly;
            if (breachPercent >= this.config.forecast.breach_trigger_percent) {
                forecast.breach_warnings.push({
                    category: category,
                    projected: projectedTotal,
                    budget: envelope.monthly,
                    overage: projectedTotal - envelope.monthly,
                    percent: breachPercent * 100
                });
            }
        });
        
        const totalRemaining = Object.values(this.budget.envelopes)
            .reduce((sum, env) => sum + env.remaining, 0);
        
        forecast.safe_to_spend_daily = daysRemaining > 0 ? 
            totalRemaining / daysRemaining : 0;
        
        return forecast;
    }

    generateNudge(type, context = {}) {
        const templates = this.config.nudges.templates;
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        const nudgeLevel = this.profile.preferencesGuardrails.nudges_level?.value || 'standard';
        
        if (nudgeLevel === 'quiet' && type !== 'critical') {
            return null;
        }
        
        let message = '';
        let actions = [];
        
        switch (type) {
            case 'overspend_warning':
                message = templates.overspend_warning
                    .replace('{percent}', context.percent?.toFixed(0))
                    .replace('{category}', context.category)
                    .replace('{days}', context.days);
                actions = [
                    { label: 'View Details', action: 'view_category', data: context.category },
                    { label: 'Pause Spending', action: 'toggle_freeze', data: context.category }
                ];
                break;
                
            case 'safe_to_spend':
                message = templates.safe_to_spend
                    .replace('{amount}', context.amount?.toFixed(2));
                actions = [
                    { label: 'View Budget', action: 'view_budget' }
                ];
                break;
                
            case 'payday_reset':
                message = templates.payday_reset;
                actions = [
                    { label: 'View New Budget', action: 'view_budget' },
                    { label: 'Set Goals', action: 'set_goals' }
                ];
                break;
                
            case 'recovery_mode':
                message = templates.recovery_mode
                    .replace('{percent}', context.percent?.toFixed(0));
                actions = [
                    { label: 'View Plan', action: 'view_recovery' },
                    { label: 'Get Tips', action: 'get_tips' }
                ];
                break;
                
            case 'achievement':
                message = templates.achievement
                    .replace('{category}', context.category);
                actions = [
                    { label: 'Share', action: 'share_achievement' }
                ];
                break;
        }
        
        const timing = this.getOptimalNudgeTime();
        
        return {
            type: type,
            message: message,
            actions: actions,
            timing: timing,
            priority: this.getNudgePriority(type, nudgeLevel),
            archetype_customization: archetype
        };
    }

    getOptimalNudgeTime() {
        const hour = new Date().getHours();
        const timing = this.config.nudges.timing;
        
        if (hour >= timing.morning[0] && hour <= timing.morning[1]) {
            return 'morning';
        } else if (hour >= timing.lunch[0] && hour <= timing.lunch[1]) {
            return 'lunch';
        } else if (hour >= timing.evening[0] && hour <= timing.evening[1]) {
            return 'evening';
        }
        
        return 'off_hours';
    }

    getNudgePriority(type, level) {
        const priorities = {
            critical: ['recovery_mode', 'overspend_warning'],
            high: ['payday_reset'],
            medium: ['safe_to_spend'],
            low: ['achievement']
        };
        
        for (const [priority, types] of Object.entries(priorities)) {
            if (types.includes(type)) {
                if (level === 'strict') {
                    return priority === 'low' ? 'medium' : priority;
                } else if (level === 'quiet') {
                    return priority === 'critical' ? 'high' : 'low';
                }
                return priority;
            }
        }
        
        return 'medium';
    }

    getSummary() {
        const forecast = this.forecastEndOfPeriod();
        
        return {
            monthly_income: this.budget.NI,
            allocations: {
                savings: this.budget.S,
                essentials: this.budget.E,
                sinking_funds: this.budget.SF,
                debt_minimums: this.budget.Dmin,
                wants: this.budget.W
            },
            envelopes: this.budget.envelopes,
            weekly_safe_to_spend: this.budget.safe_to_spend_weekly,
            grace_bucket: {
                total: this.budget.grace_bucket,
                remaining: this.budget.grace_remaining
            },
            recovery_active: this.budget.recovery_plan?.active || false,
            forecast: forecast,
            stabilization_needed: this.budget.stabilization_needed || false,
            recommendations: this.generateRecommendations()
        };
    }

    generateRecommendations() {
        const recommendations = [];
        
        if (this.budget.stabilization_needed) {
            recommendations.push({
                priority: 'critical',
                message: 'Your expenses exceed income. Review stabilization plan.',
                action: 'view_stabilization'
            });
        }
        
        const forecast = this.forecastEndOfPeriod();
        forecast.breach_warnings.forEach(warning => {
            recommendations.push({
                priority: 'high',
                message: `${warning.category} spending projected to exceed budget by ¥${warning.overage.toFixed(2)}`,
                action: 'reduce_spending',
                data: warning.category
            });
        });
        
        if (this.budget.S < this.budget.NI * 0.1) {
            recommendations.push({
                priority: 'medium',
                message: 'Savings rate below recommended 10%. Consider increasing.',
                action: 'adjust_savings'
            });
        }
        
        const archetype = this.profile.llmInferences.spending_archetype?.value;
        if (archetype === 'Impulse Buyer') {
            recommendations.push({
                priority: 'medium',
                message: 'Enable spending freeze for late-night shopping',
                action: 'enable_freeze',
                data: { hours: [22, 6] }
            });
        }
        
        return recommendations;
    }
}

module.exports = BudgetAlgorithm;