class ProfileField {
    constructor(value = null, source = 'computed', confidence = 0) {
        this.value = value;
        this.source = source;
        this.confidence = confidence;
    }
}

class FinancialProfile {
    constructor() {
        this.identityLocale = {
            currency: new ProfileField('CNY', 'inferred', 0.95),
            country_region: new ProfileField('China', 'inferred', 0.9),
            student_status: new ProfileField(),
            living_situation: new ProfileField(),
            pay_cycle: new ProfileField(),
            timezone: new ProfileField('Asia/Shanghai', 'inferred', 0.9),
            bank_connection: new ProfileField('manual', 'system', 1.0)
        };

        this.cashflowVitals = {
            net_income_avg: new ProfileField(),
            income_stability: new ProfileField(),
            fixed_costs_monthly: new ProfileField(),
            discretionary_baseline: new ProfileField(),
            savings_rate_current: new ProfileField(),
            emergency_fund_months: new ProfileField()
        };

        this.obligationsSinkingFunds = {
            debts: [],
            irregulars: [],
            goals: []
        };

        this.behaviorPatterns = {
            top_merchants: [],
            spend_cadence: new ProfileField(),
            elasticity_by_category: {},
            overspend_triggers: []
        };

        this.preferencesGuardrails = {
            min_savings_floor: new ProfileField(0.1, 'default', 0.5),
            nudges_level: new ProfileField('standard', 'default', 1.0),
            do_not_disturb: new ProfileField(['22:00', '08:00'], 'default', 1.0),
            autofreeze_rules: []
        };

        this.dataQuality = {
            coverage_90d: new ProfileField(),
            category_confidence: {},
            income_confidence: new ProfileField(),
            last_refresh: new ProfileField(new Date().toISOString(), 'system', 1.0)
        };

        this.llmInferences = {
            spending_archetype: new ProfileField(),
            temptation_windows: [],
            subscription_bloat_score: new ProfileField(),
            merchant_dependency_index: new ProfileField(),
            social_spend_detector: new ProfileField(),
            life_event_flags: [],
            end_of_cycle_squeeze: new ProfileField(),
            budget_adherence_style: new ProfileField(),
            confidence_notes: new ProfileField()
        };
    }

    toJSON() {
        return {
            identity_locale: this.identityLocale,
            cashflow_vitals: this.cashflowVitals,
            obligations_sinking_funds: this.obligationsSinkingFunds,
            behavior_patterns: this.behaviorPatterns,
            preferences_guardrails: this.preferencesGuardrails,
            data_quality: this.dataQuality,
            llm_inferences: this.llmInferences
        };
    }

    static fromJSON(json) {
        const profile = new FinancialProfile();
        
        if (json.identity_locale) {
            Object.assign(profile.identityLocale, json.identity_locale);
        }
        if (json.cashflow_vitals) {
            Object.assign(profile.cashflowVitals, json.cashflow_vitals);
        }
        if (json.obligations_sinking_funds) {
            Object.assign(profile.obligationsSinkingFunds, json.obligations_sinking_funds);
        }
        if (json.behavior_patterns) {
            Object.assign(profile.behaviorPatterns, json.behavior_patterns);
        }
        if (json.preferences_guardrails) {
            Object.assign(profile.preferencesGuardrails, json.preferences_guardrails);
        }
        if (json.data_quality) {
            Object.assign(profile.dataQuality, json.data_quality);
        }
        if (json.llm_inferences) {
            Object.assign(profile.llmInferences, json.llm_inferences);
        }
        
        return profile;
    }
}

module.exports = { FinancialProfile, ProfileField };