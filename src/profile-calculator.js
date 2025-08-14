const { FinancialProfile, ProfileField } = require('./profile-schema');

class ProfileCalculator {
    constructor(transactions) {
        this.transactions = transactions;
        this.profile = new FinancialProfile();
    }

    calculateAll() {
        this.calculateCashflowVitals();
        this.calculateDataQuality();
        this.detectPayCycle();
        this.detectRecurringBills();
        this.identifyTopMerchants();
        this.analyzeSpendCadence();
        this.calculateCategoryElasticity();
        return this.profile;
    }

    calculateCashflowVitals() {
        const now = new Date();
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        
        const recentTransactions = this.transactions.filter(t => 
            new Date(t.occurred_date) >= threeMonthsAgo
        );

        const incomeTransactions = recentTransactions.filter(t => t.direction === 'Income');
        const expenseTransactions = recentTransactions.filter(t => t.direction === 'Expense');

        const totalIncome = incomeTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const totalExpenses = expenseTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);

        // Calculate actual months covered by the data
        let monthsDiff;
        let avgMonthlyIncome;
        let avgMonthlyExpenses;
        
        if (recentTransactions.length === 0) {
            // No recent transactions, use all data
            const allDates = this.transactions.map(t => new Date(t.occurred_date));
            const minDate = new Date(Math.min(...allDates));
            const maxDate = new Date(Math.max(...allDates));
            monthsDiff = Math.max(1, (maxDate - minDate) / (1000 * 60 * 60 * 24 * 30.44));
            
            const allIncome = this.transactions.filter(t => t.direction === 'Income')
                .reduce((sum, t) => sum + parseFloat(t.amount), 0);
            const allExpenses = this.transactions.filter(t => t.direction === 'Expense')
                .reduce((sum, t) => sum + parseFloat(t.amount), 0);
            
            avgMonthlyIncome = allIncome / monthsDiff;
            avgMonthlyExpenses = allExpenses / monthsDiff;
        } else {
            // Calculate based on actual date range in recent transactions
            const dates = recentTransactions.map(t => new Date(t.occurred_date));
            const minDate = new Date(Math.min(...dates));
            const maxDate = new Date(Math.max(...dates));
            
            // Calculate months between min and max date (at least 1 month)
            const daysDiff = Math.max(1, (maxDate - minDate) / (1000 * 60 * 60 * 24));
            monthsDiff = Math.max(1, daysDiff / 30.44); // Average days per month
            
            avgMonthlyIncome = totalIncome / monthsDiff;
            avgMonthlyExpenses = totalExpenses / monthsDiff;
        }
        
        console.log('Income calculation:', {
            totalIncome,
            monthsDiff,
            avgMonthlyIncome,
            transactionCount: incomeTransactions.length
        });

        this.profile.cashflowVitals.net_income_avg = new ProfileField(
            avgMonthlyIncome,
            'calculated',
            incomeTransactions.length > 5 ? 0.8 : 0.5
        );

        const incomeAmounts = incomeTransactions.map(t => parseFloat(t.amount));
        const incomeCV = this.calculateCV(incomeAmounts);
        let stability = 'irregular';
        if (incomeCV < 0.2) stability = 'stable';
        else if (incomeCV < 0.5) stability = 'variable';

        this.profile.cashflowVitals.income_stability = new ProfileField(
            stability,
            'calculated',
            0.7
        );

        const fixedCategories = ['房租', '贷款', '保险', '通讯'];
        
        // Use the correct transactions set and monthsDiff from above
        const transactionsToUse = recentTransactions.length > 0 ? expenseTransactions : 
            this.transactions.filter(t => t.direction === 'Expense');
        const actualMonthsDiff = recentTransactions.length > 0 ? 
            Math.max(1, (new Date(Math.max(...recentTransactions.map(t => new Date(t.occurred_date)))) - 
                        new Date(Math.min(...recentTransactions.map(t => new Date(t.occurred_date))))) / (1000 * 60 * 60 * 24 * 30.44)) :
            Math.max(1, (new Date(Math.max(...this.transactions.map(t => new Date(t.occurred_date)))) - 
                        new Date(Math.min(...this.transactions.map(t => new Date(t.occurred_date))))) / (1000 * 60 * 60 * 24 * 30.44));
        
        const fixedCosts = transactionsToUse
            .filter(t => fixedCategories.some(cat => 
                t.category1?.includes(cat) || t.category2?.includes(cat) || t.title?.includes(cat)
            ))
            .reduce((sum, t) => sum + parseFloat(t.amount), 0) / actualMonthsDiff;

        this.profile.cashflowVitals.fixed_costs_monthly = new ProfileField(
            fixedCosts,
            'estimated',
            0.6
        );

        const discretionary = avgMonthlyExpenses - fixedCosts;
        this.profile.cashflowVitals.discretionary_baseline = new ProfileField(
            discretionary > 0 ? discretionary : 0,
            'calculated',
            0.7
        );

        const savingsRate = avgMonthlyIncome > 0 
            ? (avgMonthlyIncome - avgMonthlyExpenses) / avgMonthlyIncome 
            : 0;

        this.profile.cashflowVitals.savings_rate_current = new ProfileField(
            savingsRate,
            'calculated',
            0.75
        );

        const monthlySavings = avgMonthlyIncome - avgMonthlyExpenses;
        const emergencyMonths = avgMonthlyExpenses > 0 && monthlySavings > 0
            ? Math.max(0, (monthlySavings * 3) / avgMonthlyExpenses)
            : 0;

        this.profile.cashflowVitals.emergency_fund_months = new ProfileField(
            emergencyMonths,
            'estimated',
            0.5
        );
    }

    calculateCV(values) {
        if (values.length === 0) return 0;
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        if (mean === 0) return 0;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);
        return stdDev / mean;
    }

    detectPayCycle() {
        const incomeTransactions = this.transactions
            .filter(t => t.direction === 'Income')
            .sort((a, b) => new Date(a.occurred_date) - new Date(b.occurred_date));

        if (incomeTransactions.length < 3) {
            this.profile.identityLocale.pay_cycle = new ProfileField('irregular', 'insufficient_data', 0.3);
            return;
        }

        const intervals = [];
        for (let i = 1; i < incomeTransactions.length; i++) {
            const days = Math.round(
                (new Date(incomeTransactions[i].occurred_date) - 
                 new Date(incomeTransactions[i-1].occurred_date)) / (1000 * 60 * 60 * 24)
            );
            intervals.push(days);
        }

        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        let payCycle = 'irregular';
        let confidence = 0.5;

        if (Math.abs(avgInterval - 7) <= 2) {
            payCycle = 'weekly';
            confidence = 0.8;
        } else if (Math.abs(avgInterval - 14) <= 3) {
            payCycle = 'biweekly';
            confidence = 0.8;
        } else if (Math.abs(avgInterval - 30) <= 5) {
            payCycle = 'monthly';
            confidence = 0.85;
        }

        this.profile.identityLocale.pay_cycle = new ProfileField(payCycle, 'calculated', confidence);
    }

    detectRecurringBills() {
        // Group transactions by merchant/title and amount to find recurring patterns
        const expenseTransactions = this.transactions
            .filter(t => t.direction === 'Expense')
            .sort((a, b) => new Date(a.occurred_date) - new Date(b.occurred_date));

        const recurringPatterns = new Map();
        const bills = [];

        // Keywords for common recurring bills
        const billKeywords = {
            rent: ['房租', 'rent', '租金', '房屋租赁', '公寓'],
            utilities: ['电费', '水费', '燃气', '电力', '水务', 'electricity', 'water', 'gas'],
            internet: ['网费', '宽带', '网络', 'internet', 'broadband', 'wifi'],
            phone: ['电话费', '手机费', '通讯费', 'mobile', 'phone', '移动', '联通', '电信'],
            insurance: ['保险', 'insurance', '保费'],
            loan: ['贷款', '还款', 'loan', 'payment'],
            subscription: ['会员', 'membership', 'subscription', 'netflix', 'spotify']
        };

        // Find recurring patterns
        expenseTransactions.forEach(transaction => {
            const amount = parseFloat(transaction.amount);
            const title = (transaction.title || transaction.content || '').toLowerCase();
            
            // Check for bill keywords
            let billType = null;
            for (const [type, keywords] of Object.entries(billKeywords)) {
                if (keywords.some(keyword => title.includes(keyword))) {
                    billType = type;
                    break;
                }
            }

            // Create a key for grouping similar transactions
            const key = `${billType || 'other'}_${Math.round(amount / 10) * 10}`; // Round to nearest 10
            
            if (!recurringPatterns.has(key)) {
                recurringPatterns.set(key, []);
            }
            recurringPatterns.get(key).push({
                ...transaction,
                billType,
                date: new Date(transaction.occurred_date)
            });
        });

        // Analyze patterns to identify recurring bills
        recurringPatterns.forEach((transactions, key) => {
            if (transactions.length >= 2) {
                // Calculate intervals between transactions
                const intervals = [];
                for (let i = 1; i < transactions.length; i++) {
                    const days = Math.round(
                        (transactions[i].date - transactions[i-1].date) / (1000 * 60 * 60 * 24)
                    );
                    intervals.push(days);
                }

                const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
                const avgAmount = transactions.reduce((sum, t) => sum + parseFloat(t.amount), 0) / transactions.length;

                // Check if it's a monthly recurring bill (25-35 days)
                if (avgInterval >= 25 && avgInterval <= 35) {
                    const latestTransaction = transactions[transactions.length - 1];
                    bills.push({
                        type: latestTransaction.billType || 'other',
                        name: latestTransaction.title || latestTransaction.content,
                        amount: avgAmount,
                        frequency: 'monthly',
                        confidence: Math.min(0.9, 0.5 + (transactions.length * 0.1)), // Higher confidence with more occurrences
                        lastSeen: latestTransaction.date,
                        occurrences: transactions.length
                    });
                }
            }
        });

        // Special handling for rent - often the largest regular expense
        const rentBill = bills.find(b => b.type === 'rent');
        if (!rentBill) {
            // Look for large regular payments between 1000-10000
            const largeRegularPayments = Array.from(recurringPatterns.values())
                .filter(transactions => {
                    const avgAmount = transactions.reduce((sum, t) => sum + parseFloat(t.amount), 0) / transactions.length;
                    return avgAmount >= 1000 && avgAmount <= 10000 && transactions.length >= 2;
                })
                .sort((a, b) => {
                    const avgA = a.reduce((sum, t) => sum + parseFloat(t.amount), 0) / a.length;
                    const avgB = b.reduce((sum, t) => sum + parseFloat(t.amount), 0) / b.length;
                    return avgB - avgA;
                });

            if (largeRegularPayments.length > 0) {
                const likelyRent = largeRegularPayments[0];
                const avgAmount = likelyRent.reduce((sum, t) => sum + parseFloat(t.amount), 0) / likelyRent.length;
                bills.push({
                    type: 'rent',
                    name: 'Monthly Rent (detected)',
                    amount: avgAmount,
                    frequency: 'monthly',
                    confidence: 0.6,
                    lastSeen: likelyRent[likelyRent.length - 1].date,
                    occurrences: likelyRent.length
                });
            }
        }

        // Store in profile
        this.profile.obligationsSinkingFunds.recurring_bills = bills;
        
        // Also update fixed costs with high-confidence bills
        const highConfidenceBills = bills.filter(b => b.confidence >= 0.7);
        const totalMonthlyBills = highConfidenceBills.reduce((sum, b) => {
            return sum + (b.frequency === 'monthly' ? b.amount : 0);
        }, 0);

        if (totalMonthlyBills > 0) {
            // Update fixed costs with better confidence
            const currentFixed = this.profile.cashflowVitals.fixed_costs_monthly?.value || 0;
            this.profile.cashflowVitals.fixed_costs_monthly = new ProfileField(
                Math.max(currentFixed, totalMonthlyBills),
                'detected',
                0.8
            );
        }

        return bills;
    }

    identifyTopMerchants() {
        const merchantSpending = {};
        
        this.transactions
            .filter(t => t.direction === 'Expense')
            .forEach(t => {
                const category = t.category1 || 'Unknown';
                const merchant = t.title || t.content || 'Unknown';
                
                if (!merchantSpending[category]) {
                    merchantSpending[category] = {};
                }
                
                if (!merchantSpending[category][merchant]) {
                    merchantSpending[category][merchant] = {
                        total: 0,
                        count: 0
                    };
                }
                
                merchantSpending[category][merchant].total += parseFloat(t.amount);
                merchantSpending[category][merchant].count += 1;
            });

        const topMerchants = [];
        Object.entries(merchantSpending).forEach(([category, merchants]) => {
            const sorted = Object.entries(merchants)
                .sort((a, b) => b[1].total - a[1].total)
                .slice(0, 3);
            
            sorted.forEach(([merchant, data]) => {
                topMerchants.push({
                    category,
                    merchant,
                    total_spend: data.total,
                    transaction_count: data.count,
                    avg_transaction: data.total / data.count
                });
            });
        });

        this.profile.behaviorPatterns.top_merchants = topMerchants
            .sort((a, b) => b.total_spend - a.total_spend)
            .slice(0, 10);
    }

    analyzeSpendCadence() {
        const spendByDay = {};
        const spendByHour = {};
        
        this.transactions
            .filter(t => t.direction === 'Expense' && t.occurred_time)
            .forEach(t => {
                const date = new Date(t.occurred_time);
                const dayOfWeek = date.getDay();
                const hour = date.getHours();
                
                if (!spendByDay[dayOfWeek]) spendByDay[dayOfWeek] = 0;
                if (!spendByHour[hour]) spendByHour[hour] = 0;
                
                spendByDay[dayOfWeek] += parseFloat(t.amount);
                spendByHour[hour] += parseFloat(t.amount);
            });

        const weekdaySpend = [1, 2, 3, 4, 5].reduce((sum, day) => sum + (spendByDay[day] || 0), 0);
        const weekendSpend = [0, 6].reduce((sum, day) => sum + (spendByDay[day] || 0), 0);
        
        const peakHours = Object.entries(spendByHour)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([hour]) => parseInt(hour));

        this.profile.behaviorPatterns.spend_cadence = new ProfileField({
            weekday_vs_weekend: weekdaySpend > weekendSpend ? 'weekday_heavy' : 'weekend_heavy',
            peak_hours: peakHours,
            weekday_total: weekdaySpend,
            weekend_total: weekendSpend
        }, 'calculated', 0.75);
    }

    calculateCategoryElasticity() {
        const categoryMonthlySpend = {};
        
        this.transactions
            .filter(t => t.direction === 'Expense')
            .forEach(t => {
                const category = t.category1 || 'Unknown';
                const month = t.occurred_date.substring(0, 7);
                
                if (!categoryMonthlySpend[category]) {
                    categoryMonthlySpend[category] = {};
                }
                
                if (!categoryMonthlySpend[category][month]) {
                    categoryMonthlySpend[category][month] = 0;
                }
                
                categoryMonthlySpend[category][month] += parseFloat(t.amount);
            });

        const elasticity = {};
        
        Object.entries(categoryMonthlySpend).forEach(([category, monthlyData]) => {
            const values = Object.values(monthlyData);
            if (values.length < 2) {
                elasticity[category] = new ProfileField('unknown', 'insufficient_data', 0.3);
                return;
            }
            
            const cv = this.calculateCV(values);
            let elasticityLevel = 'rigid';
            
            if (cv > 0.5) elasticityLevel = 'elastic';
            else if (cv > 0.3) elasticityLevel = 'moderate';
            
            elasticity[category] = new ProfileField(elasticityLevel, 'calculated', 0.7);
        });
        
        this.profile.behaviorPatterns.elasticity_by_category = elasticity;
    }

    calculateDataQuality() {
        const now = new Date();
        const ninetyDaysAgo = new Date(now.setDate(now.getDate() - 90));
        
        const recentTransactions = this.transactions.filter(t => 
            new Date(t.occurred_date) >= ninetyDaysAgo
        );

        const daysWithData = new Set(recentTransactions.map(t => t.occurred_date)).size;
        const coverage = daysWithData / 90;

        this.profile.dataQuality.coverage_90d = new ProfileField(
            coverage,
            'calculated',
            1.0
        );

        const categories = [...new Set(this.transactions.map(t => t.category1).filter(Boolean))];
        const categoryConfidence = {};
        
        categories.forEach(category => {
            const catTransactions = this.transactions.filter(t => t.category1 === category);
            const withCategory2 = catTransactions.filter(t => t.category2).length;
            const confidence = withCategory2 / catTransactions.length;
            categoryConfidence[category] = new ProfileField(confidence, 'calculated', 1.0);
        });
        
        this.profile.dataQuality.category_confidence = categoryConfidence;

        const incomeTransactions = this.transactions.filter(t => t.direction === 'Income');
        const incomeConfidence = incomeTransactions.length > 10 ? 0.8 : 
                                incomeTransactions.length > 5 ? 0.6 : 0.3;
        
        this.profile.dataQuality.income_confidence = new ProfileField(
            incomeConfidence,
            'calculated',
            1.0
        );
    }
}

module.exports = ProfileCalculator;