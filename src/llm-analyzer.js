const { GoogleGenerativeAI } = require('@google/generative-ai');
const { ProfileField } = require('./profile-schema');

class LLMAnalyzer {
    constructor(apiKey) {
        if (!apiKey) {
            throw new Error('Gemini API key is required');
        }
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
    }

    async analyzeBehavior(transactions, basicProfile) {
        const transactionSummary = this.prepareTransactionSummary(transactions);
        const profileSummary = this.prepareProfileSummary(basicProfile);

        const prompt = `
You are analyzing financial transaction data to create behavioral insights for a Gen Z user's financial profile.

TRANSACTION DATA SUMMARY:
${transactionSummary}

BASIC PROFILE METRICS:
${profileSummary}

Please analyze this data and provide the following behavioral inferences in JSON format:

{
    "spending_archetype": "One of: Impulse Buyer / Steady Saver / Social Spender / Bargain Hunter / Experience Seeker / Minimalist / Subscription Addict / Foodie / Tech Enthusiast",
    "archetype_reasoning": "Brief explanation for the archetype choice",
    
    "temptation_windows": [
        {
            "time_period": "e.g., Friday evenings 18:00-22:00",
            "risk_level": "high/medium/low",
            "typical_category": "e.g., dining, entertainment"
        }
    ],
    
    "subscription_bloat_score": {
        "score": 0-100,
        "detected_subscriptions": ["list of likely subscriptions"],
        "redundancy_risk": "high/medium/low"
    },
    
    "merchant_dependency_index": {
        "score": 0-100,
        "top_dependencies": ["merchant names with high concentration"],
        "risk_assessment": "concentrated/balanced/diversified"
    },
    
    "social_spend_detector": {
        "intensity": "high/medium/low",
        "patterns": ["detected patterns like group dining, weekend activities"],
        "monthly_impact": "estimated CNY amount"
    },
    
    "life_event_flags": [
        {
            "event": "e.g., job change, moving, travel",
            "confidence": "high/medium/low",
            "evidence": "brief explanation"
        }
    ],
    
    "end_of_cycle_squeeze": {
        "detected": true/false,
        "severity": "severe/moderate/mild/none",
        "pattern": "description of pre-payday behavior"
    },
    
    "budget_adherence_style": {
        "style": "sprinter/steady/rollercoaster/chaotic",
        "consistency_score": 0-100,
        "description": "brief behavior pattern description"
    },
    
    "overspend_triggers": [
        {
            "trigger": "e.g., weekend socializing, online shopping at night",
            "frequency": "often/sometimes/rarely",
            "average_impact": "CNY amount"
        }
    ],
    
    "financial_maturity_assessment": {
        "level": "beginner/developing/intermediate/advanced",
        "strengths": ["list of financial strengths"],
        "improvement_areas": ["areas needing attention"]
    },
    
    "confidence_notes": "Overall assessment of data quality and inference confidence"
}

Analyze the patterns carefully and provide realistic, actionable insights based on the actual transaction data.`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('Failed to extract JSON from LLM response');
            }
            
            const analysis = JSON.parse(jsonMatch[0]);
            return this.convertToProfileFields(analysis);
        } catch (error) {
            console.error('LLM analysis error:', error);
            return this.getDefaultInferences();
        }
    }

    prepareTransactionSummary(transactions) {
        const recentTransactions = transactions.slice(0, 100);
        
        const summary = {
            total_count: transactions.length,
            date_range: {
                start: transactions[transactions.length - 1]?.occurred_date,
                end: transactions[0]?.occurred_date
            },
            categories: {},
            time_patterns: {},
            merchant_frequency: {}
        };

        transactions.forEach(t => {
            const category = t.category1 || 'Unknown';
            if (!summary.categories[category]) {
                summary.categories[category] = { count: 0, total: 0 };
            }
            summary.categories[category].count++;
            summary.categories[category].total += parseFloat(t.amount);

            if (t.occurred_time) {
                const hour = new Date(t.occurred_time).getHours();
                const timeSlot = Math.floor(hour / 6);
                const slots = ['Night (0-6)', 'Morning (6-12)', 'Afternoon (12-18)', 'Evening (18-24)'];
                const slot = slots[timeSlot];
                
                if (!summary.time_patterns[slot]) {
                    summary.time_patterns[slot] = 0;
                }
                summary.time_patterns[slot]++;
            }

            const merchant = t.title || 'Unknown';
            if (!summary.merchant_frequency[merchant]) {
                summary.merchant_frequency[merchant] = 0;
            }
            summary.merchant_frequency[merchant]++;
        });

        const topMerchants = Object.entries(summary.merchant_frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .reduce((obj, [key, val]) => ({ ...obj, [key]: val }), {});

        summary.merchant_frequency = topMerchants;

        const sampleTransactions = recentTransactions.slice(0, 20).map(t => ({
            date: t.occurred_date,
            amount: t.amount,
            category: t.category1,
            merchant: t.title,
            direction: t.direction
        }));

        return JSON.stringify({ summary, sample_transactions: sampleTransactions }, null, 2);
    }

    prepareProfileSummary(profile) {
        return JSON.stringify({
            income: {
                monthly_average: profile.cashflowVitals.net_income_avg.value,
                stability: profile.cashflowVitals.income_stability.value
            },
            spending: {
                fixed_costs: profile.cashflowVitals.fixed_costs_monthly.value,
                discretionary: profile.cashflowVitals.discretionary_baseline.value,
                savings_rate: profile.cashflowVitals.savings_rate_current.value
            },
            patterns: {
                pay_cycle: profile.identityLocale.pay_cycle.value,
                spend_cadence: profile.behaviorPatterns.spend_cadence.value,
                top_merchants: profile.behaviorPatterns.top_merchants.slice(0, 5)
            }
        }, null, 2);
    }

    convertToProfileFields(analysis) {
        const inferences = {
            spending_archetype: new ProfileField(
                analysis.spending_archetype,
                'llm_inference',
                0.75
            ),
            temptation_windows: analysis.temptation_windows || [],
            subscription_bloat_score: new ProfileField(
                analysis.subscription_bloat_score?.score || 0,
                'llm_inference',
                0.7
            ),
            merchant_dependency_index: new ProfileField(
                analysis.merchant_dependency_index?.score || 0,
                'llm_inference',
                0.7
            ),
            social_spend_detector: new ProfileField(
                analysis.social_spend_detector || { intensity: 'unknown' },
                'llm_inference',
                0.65
            ),
            life_event_flags: analysis.life_event_flags || [],
            end_of_cycle_squeeze: new ProfileField(
                analysis.end_of_cycle_squeeze?.severity || 'none',
                'llm_inference',
                0.7
            ),
            budget_adherence_style: new ProfileField(
                analysis.budget_adherence_style?.style || 'unknown',
                'llm_inference',
                0.7
            ),
            confidence_notes: new ProfileField(
                analysis.confidence_notes || 'Analysis completed with available data',
                'llm_inference',
                1.0
            )
        };

        if (analysis.overspend_triggers) {
            inferences.overspend_triggers = analysis.overspend_triggers;
        }

        return inferences;
    }

    getDefaultInferences() {
        return {
            spending_archetype: new ProfileField('Unknown', 'default', 0.1),
            temptation_windows: [],
            subscription_bloat_score: new ProfileField(0, 'default', 0.1),
            merchant_dependency_index: new ProfileField(0, 'default', 0.1),
            social_spend_detector: new ProfileField({ intensity: 'unknown' }, 'default', 0.1),
            life_event_flags: [],
            end_of_cycle_squeeze: new ProfileField('unknown', 'default', 0.1),
            budget_adherence_style: new ProfileField('unknown', 'default', 0.1),
            confidence_notes: new ProfileField('LLM analysis unavailable', 'default', 1.0)
        };
    }

    async detectStudentStatus(transactions) {
        const educationKeywords = ['学校', '大学', '学院', '图书', '教材', '学费'];
        const studentPatterns = transactions.filter(t => 
            educationKeywords.some(keyword => 
                t.title?.includes(keyword) || t.content?.includes(keyword)
            )
        );

        const incomeTransactions = transactions.filter(t => t.direction === 'Income');
        const avgIncome = incomeTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0) / 
                         (incomeTransactions.length || 1);

        const prompt = `Based on these patterns:
- Education-related transactions: ${studentPatterns.length}
- Average income per transaction: ${avgIncome} CNY
- Income frequency: ${incomeTransactions.length} transactions

Is this person likely a student, worker, or unemployed? Reply with just one word: student/worker/unemployed`;

        try {
            const result = await this.model.generateContent(prompt);
            const status = result.response.text().toLowerCase().trim();
            return new ProfileField(status, 'llm_inference', 0.7);
        } catch (error) {
            return new ProfileField('unknown', 'error', 0.1);
        }
    }
}

module.exports = LLMAnalyzer;