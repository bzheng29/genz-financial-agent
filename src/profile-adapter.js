/**
 * Profile Adapter - Handles both snake_case and camelCase property access
 * This ensures compatibility between different parts of the system
 */

class ProfileAdapter {
    constructor(profile) {
        this.profile = profile || {};
        this.setupAdaptedProperties();
    }

    setupAdaptedProperties() {
        // Map snake_case to camelCase and vice versa
        const mappings = {
            'cashflow_vitals': 'cashflowVitals',
            'identity_locale': 'identityLocale',
            'obligations_sinking_funds': 'obligationsSinkingFunds',
            'behavior_patterns': 'behaviorPatterns',
            'preferences_guardrails': 'preferencesGuardrails',
            'data_quality': 'dataQuality',
            'llm_inferences': 'llmInferences'
        };

        // Create getters for both versions
        for (const [snakeCase, camelCase] of Object.entries(mappings)) {
            // If snake_case exists, make it available as camelCase
            if (this.profile[snakeCase] && !this.profile[camelCase]) {
                this.profile[camelCase] = this.profile[snakeCase];
            }
            // If camelCase exists, make it available as snake_case
            else if (this.profile[camelCase] && !this.profile[snakeCase]) {
                this.profile[snakeCase] = this.profile[camelCase];
            }
        }

        // Also handle nested properties in cashflow_vitals
        if (this.profile.cashflow_vitals || this.profile.cashflowVitals) {
            const vitals = this.profile.cashflow_vitals || this.profile.cashflowVitals;
            const nestedMappings = {
                'net_income_avg': 'netIncomeAvg',
                'income_stability': 'incomeStability',
                'fixed_costs_monthly': 'fixedCostsMonthly',
                'discretionary_baseline': 'discretionaryBaseline',
                'savings_rate_current': 'savingsRateCurrent',
                'emergency_fund_months': 'emergencyFundMonths',
                'interest_payments': 'interestPayments'
            };

            for (const [snakeCase, camelCase] of Object.entries(nestedMappings)) {
                if (vitals[snakeCase] && !vitals[camelCase]) {
                    vitals[camelCase] = vitals[snakeCase];
                } else if (vitals[camelCase] && !vitals[snakeCase]) {
                    vitals[snakeCase] = vitals[camelCase];
                }
            }
        }

        // Handle behavior_patterns nested properties
        if (this.profile.behavior_patterns || this.profile.behaviorPatterns) {
            const patterns = this.profile.behavior_patterns || this.profile.behaviorPatterns;
            const nestedMappings = {
                'top_merchants': 'topMerchants',
                'spend_cadence': 'spendCadence',
                'elasticity_by_category': 'elasticityByCategory',
                'overspend_triggers': 'overspendTriggers',
                'category_spending': 'categorySpending',
                'irregular_spikes': 'irregularSpikes'
            };

            for (const [snakeCase, camelCase] of Object.entries(nestedMappings)) {
                if (patterns[snakeCase] && !patterns[camelCase]) {
                    patterns[camelCase] = patterns[snakeCase];
                } else if (patterns[camelCase] && !patterns[snakeCase]) {
                    patterns[snakeCase] = patterns[camelCase];
                }
            }
        }

        // Handle llm_inferences nested properties
        if (this.profile.llm_inferences || this.profile.llmInferences) {
            const inferences = this.profile.llm_inferences || this.profile.llmInferences;
            const nestedMappings = {
                'spending_archetype': 'spendingArchetype',
                'temptation_windows': 'temptationWindows',
                'subscription_bloat_score': 'subscriptionBloatScore',
                'merchant_dependency_index': 'merchantDependencyIndex',
                'social_spend_detector': 'socialSpendDetector',
                'life_event_flags': 'lifeEventFlags',
                'end_of_cycle_squeeze': 'endOfCycleSqueeze',
                'budget_adherence_style': 'budgetAdherenceStyle',
                'confidence_notes': 'confidenceNotes'
            };

            for (const [snakeCase, camelCase] of Object.entries(nestedMappings)) {
                if (inferences[snakeCase] && !inferences[camelCase]) {
                    inferences[camelCase] = inferences[snakeCase];
                } else if (inferences[camelCase] && !inferences[snakeCase]) {
                    inferences[snakeCase] = inferences[camelCase];
                }
            }
        }

        // Handle identity_locale nested properties
        if (this.profile.identity_locale || this.profile.identityLocale) {
            const locale = this.profile.identity_locale || this.profile.identityLocale;
            const nestedMappings = {
                'country_region': 'countryRegion',
                'student_status': 'studentStatus',
                'living_situation': 'livingSituation',
                'pay_cycle': 'payCycle',
                'bank_connection': 'bankConnection'
            };

            for (const [snakeCase, camelCase] of Object.entries(nestedMappings)) {
                if (locale[snakeCase] && !locale[camelCase]) {
                    locale[camelCase] = locale[snakeCase];
                } else if (locale[camelCase] && !locale[snakeCase]) {
                    locale[snakeCase] = locale[camelCase];
                }
            }
        }
    }

    getAdaptedProfile() {
        return this.profile;
    }

    // Helper method to get a value regardless of naming convention
    getValue(path) {
        const parts = path.split('.');
        let value = this.profile;
        
        for (const part of parts) {
            if (!value) return null;
            
            // Try both snake_case and camelCase
            const snakeCase = part.replace(/([A-Z])/g, '_$1').toLowerCase();
            const camelCase = part.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
            
            value = value[part] || value[snakeCase] || value[camelCase];
        }
        
        return value;
    }
}

module.exports = ProfileAdapter;