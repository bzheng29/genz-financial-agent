const FinancialDataParser = require('./parser');
const ProfileCalculator = require('./profile-calculator');
const LLMAnalyzer = require('./llm-analyzer');
const { FinancialProfile, ProfileField } = require('./profile-schema');
const fs = require('fs');
const path = require('path');

class ProfileGenerator {
    constructor(apiKey) {
        this.parser = new FinancialDataParser();
        this.llmAnalyzer = apiKey ? new LLMAnalyzer(apiKey) : null;
    }

    async generateProfile(dataPath) {
        console.log('Loading transaction data...');
        
        let transactionCount;
        if (fs.statSync(dataPath).isDirectory()) {
            const result = this.parser.loadDirectory(dataPath);
            transactionCount = result.totalTransactions;
        } else {
            transactionCount = this.parser.loadFile(dataPath);
        }
        
        console.log(`Loaded ${transactionCount} transactions`);

        console.log('Calculating basic financial metrics...');
        const calculator = new ProfileCalculator(this.parser.transactions);
        const profile = calculator.calculateAll();

        if (this.llmAnalyzer) {
            console.log('Analyzing behavioral patterns with LLM...');
            try {
                const studentStatus = await this.llmAnalyzer.detectStudentStatus(this.parser.transactions);
                profile.identityLocale.student_status = studentStatus;

                const llmInferences = await this.llmAnalyzer.analyzeBehavior(
                    this.parser.transactions,
                    profile
                );
                
                Object.assign(profile.llmInferences, llmInferences);

                if (llmInferences.overspend_triggers) {
                    profile.behaviorPatterns.overspend_triggers = llmInferences.overspend_triggers;
                }
            } catch (error) {
                console.error('LLM analysis failed:', error.message);
                console.log('Continuing with basic metrics only...');
            }
        } else {
            console.log('No API key provided, skipping LLM analysis');
            profile.llmInferences.confidence_notes = new ProfileField(
                'LLM analysis skipped - no API key provided',
                'system',
                1.0
            );
        }

        this.enrichProfile(profile);
        
        return profile;
    }

    enrichProfile(profile) {
        const transactions = this.parser.transactions;
        
        const livingKeywords = {
            alone: ['单身公寓', '一居室', '单间'],
            roommates: ['合租', '室友', '分摊'],
            family: ['家庭', '父母', '家人']
        };
        
        let livingSituation = 'unknown';
        let maxCount = 0;
        
        Object.entries(livingKeywords).forEach(([situation, keywords]) => {
            const count = transactions.filter(t => 
                keywords.some(keyword => 
                    t.title?.includes(keyword) || t.content?.includes(keyword)
                )
            ).length;
            
            if (count > maxCount) {
                maxCount = count;
                livingSituation = situation;
            }
        });
        
        profile.identityLocale.living_situation = new ProfileField(
            livingSituation,
            maxCount > 0 ? 'keyword_match' : 'default',
            maxCount > 0 ? 0.6 : 0.2
        );

        const debtKeywords = ['贷款', '信用卡', '花呗', '借呗', '分期'];
        const debtTransactions = transactions.filter(t =>
            debtKeywords.some(keyword =>
                t.title?.includes(keyword) || t.content?.includes(keyword)
            )
        );

        if (debtTransactions.length > 0) {
            const debts = {};
            debtTransactions.forEach(t => {
                const debtType = debtKeywords.find(keyword =>
                    t.title?.includes(keyword) || t.content?.includes(keyword)
                );
                
                if (!debts[debtType]) {
                    debts[debtType] = {
                        type: debtType,
                        monthly_payment: 0,
                        transaction_count: 0
                    };
                }
                
                debts[debtType].monthly_payment += parseFloat(t.amount);
                debts[debtType].transaction_count++;
            });

            profile.obligationsSinkingFunds.debts = Object.values(debts).map(debt => ({
                type: debt.type,
                estimated_monthly: debt.monthly_payment / Math.max(1, debt.transaction_count),
                confidence: 0.5
            }));
        }

        const annualExpenses = ['保险', '年费', '会员年费', '物业费'];
        const irregulars = [];
        
        annualExpenses.forEach(expense => {
            const expenseTransactions = transactions.filter(t =>
                t.title?.includes(expense) || t.content?.includes(expense)
            );
            
            if (expenseTransactions.length > 0) {
                const total = expenseTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
                irregulars.push({
                    name: expense,
                    annual_amount: total,
                    monthly_allocation: total / 12
                });
            }
        });
        
        profile.obligationsSinkingFunds.irregulars = irregulars;

        const savingsTransactions = transactions.filter(t =>
            t.title?.includes('存款') || t.title?.includes('理财') || 
            t.content?.includes('存款') || t.content?.includes('理财')
        );
        
        if (savingsTransactions.length > 0) {
            profile.obligationsSinkingFunds.goals = [{
                name: 'General Savings',
                detected_activity: true,
                monthly_contribution: savingsTransactions.reduce((sum, t) => 
                    sum + parseFloat(t.amount), 0) / 3
            }];
        }

        profile.dataQuality.last_refresh = new ProfileField(
            new Date().toISOString(),
            'system',
            1.0
        );
    }

    async generateAndSave(dataPath, outputPath, apiKey = null) {
        if (apiKey && !this.llmAnalyzer) {
            this.llmAnalyzer = new LLMAnalyzer(apiKey);
        }
        
        const profile = await this.generateProfile(dataPath);
        
        const output = {
            generated_at: new Date().toISOString(),
            transaction_count: this.parser.transactions.length,
            date_range: {
                start: this.parser.transactions[this.parser.transactions.length - 1]?.occurred_date,
                end: this.parser.transactions[0]?.occurred_date
            },
            profile: profile.toJSON()
        };
        
        fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
        console.log(`Profile saved to ${outputPath}`);
        
        return profile;
    }

    generateSummaryReport(profile) {
        const report = {
            'Financial Health Score': this.calculateHealthScore(profile),
            'Key Metrics': {
                'Monthly Income': `¥${profile.cashflowVitals.net_income_avg.value?.toFixed(2) || 'N/A'}`,
                'Monthly Expenses': `¥${(profile.cashflowVitals.fixed_costs_monthly.value + profile.cashflowVitals.discretionary_baseline.value)?.toFixed(2) || 'N/A'}`,
                'Savings Rate': `${(profile.cashflowVitals.savings_rate_current.value * 100)?.toFixed(1) || 'N/A'}%`,
                'Emergency Fund': `${profile.cashflowVitals.emergency_fund_months.value?.toFixed(1) || 'N/A'} months`
            },
            'Behavioral Insights': {
                'Spending Type': profile.llmInferences.spending_archetype?.value || 'Unknown',
                'Budget Style': profile.llmInferences.budget_adherence_style?.value || 'Unknown',
                'Pay Cycle': profile.identityLocale.pay_cycle?.value || 'Unknown',
                'Student Status': profile.identityLocale.student_status?.value || 'Unknown'
            },
            'Risk Factors': this.identifyRisks(profile),
            'Recommendations': this.generateRecommendations(profile)
        };
        
        return report;
    }

    calculateHealthScore(profile) {
        let score = 50;
        
        const savingsRate = profile.cashflowVitals.savings_rate_current?.value || 0;
        score += savingsRate * 100;
        
        const emergencyMonths = profile.cashflowVitals.emergency_fund_months?.value || 0;
        score += Math.min(emergencyMonths * 5, 20);
        
        if (profile.cashflowVitals.income_stability?.value === 'stable') score += 10;
        else if (profile.cashflowVitals.income_stability?.value === 'variable') score += 5;
        
        if (profile.llmInferences.end_of_cycle_squeeze?.value === 'severe') score -= 10;
        else if (profile.llmInferences.end_of_cycle_squeeze?.value === 'moderate') score -= 5;
        
        return Math.max(0, Math.min(100, score));
    }

    identifyRisks(profile) {
        const risks = [];
        
        if (profile.cashflowVitals.savings_rate_current?.value < 0) {
            risks.push('Negative savings rate - spending exceeds income');
        }
        
        if (profile.cashflowVitals.emergency_fund_months?.value < 1) {
            risks.push('Insufficient emergency fund');
        }
        
        if (profile.llmInferences.subscription_bloat_score?.value > 70) {
            risks.push('High subscription costs detected');
        }
        
        if (profile.llmInferences.merchant_dependency_index?.value > 70) {
            risks.push('High merchant concentration risk');
        }
        
        if (profile.obligationsSinkingFunds.debts?.length > 3) {
            risks.push('Multiple debt obligations');
        }
        
        return risks.length > 0 ? risks : ['No major risks identified'];
    }

    generateRecommendations(profile) {
        const recommendations = [];
        
        if (profile.cashflowVitals.savings_rate_current?.value < 0.1) {
            recommendations.push('Aim to save at least 10% of income');
        }
        
        if (profile.cashflowVitals.emergency_fund_months?.value < 3) {
            recommendations.push('Build emergency fund to cover 3-6 months expenses');
        }
        
        if (profile.llmInferences.subscription_bloat_score?.value > 50) {
            recommendations.push('Review and consolidate subscriptions');
        }
        
        const topCategory = profile.behaviorPatterns.top_merchants?.[0]?.category;
        if (topCategory && topCategory !== '其他收入') {
            recommendations.push(`Monitor ${topCategory} spending - highest expense category`);
        }
        
        if (profile.behaviorPatterns.overspend_triggers?.length > 0) {
            const trigger = profile.behaviorPatterns.overspend_triggers[0];
            recommendations.push(`Be mindful of ${trigger.trigger} - identified as overspend trigger`);
        }
        
        return recommendations.length > 0 ? recommendations : ['Maintain current financial habits'];
    }
}

module.exports = ProfileGenerator;