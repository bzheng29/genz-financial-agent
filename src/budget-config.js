const DEFAULT_BUDGET_CONFIG = {
    income: {
        irregular_haircut: 0.15,
        variable_haircut: 0.10,
        stable_haircut: 0.05,
        confidence_threshold: 0.7
    },
    
    savings: {
        default_floor: 0.10,
        minimum_floor: 0.05,
        aggressive_floor: 0.20,
        high_apr_threshold: 0.18,
        debt_diversion_rate: 0.50
    },
    
    essentials: {
        categories: ['房租', '水电', '通讯', '保险', '贷款', '交通', '生活用品'],
        variable_categories: ['餐饮', '生活用品', '交通'],
        trend_clamp_factor: 1.1,
        minimum_food_budget: 500,
        minimum_transit_budget: 100
    },
    
    envelopes: {
        elasticity_adjustment: {
            elastic: 0.8,
            moderate: 0.9,
            rigid: 1.0
        },
        category_caps: {
            '餐饮': 0.25,
            '娱乐': 0.15,
            '购物': 0.20,
            '饮品': 0.10
        },
        category_floors: {
            '餐饮': 300,
            '交通': 50
        }
    },
    
    overspend: {
        grace_bucket_percent: 0.05,
        recovery_trim_percent: 0.15,
        max_recovery_weeks: 4,
        warning_threshold: 0.8,
        critical_threshold: 0.95
    },
    
    forecast: {
        breach_trigger_percent: 0.85,
        smoothing_window_days: 7,
        nudge_cooldown_hours: 24,
        autofreeze_threshold: 1.2,
        autofreeze_cooldown_hours: 48
    },
    
    archetypes: {
        'Impulse Buyer': {
            savings_adjustment: -0.02,
            grace_bucket_boost: 0.03,
            nudge_frequency: 'high'
        },
        'Steady Saver': {
            savings_adjustment: 0.05,
            grace_bucket_boost: -0.02,
            nudge_frequency: 'low'
        },
        'Social Spender': {
            savings_adjustment: 0,
            grace_bucket_boost: 0.02,
            nudge_frequency: 'medium'
        },
        'Experience Seeker': {
            savings_adjustment: -0.01,
            grace_bucket_boost: 0.02,
            nudge_frequency: 'medium'
        },
        'Minimalist': {
            savings_adjustment: 0.10,
            grace_bucket_boost: -0.03,
            nudge_frequency: 'low'
        }
    },
    
    nudges: {
        templates: {
            overspend_warning: "⚠️ You're at {percent}% of your {category} budget with {days} days left",
            safe_to_spend: "💰 Safe to spend this week: ¥{amount}",
            payday_reset: "🎉 Payday! Your envelopes have been refreshed",
            recovery_mode: "🔄 Recovery mode: Trimming {percent}% from wants to balance",
            achievement: "🎯 Great job! You stayed within budget for {category}"
        },
        timing: {
            morning: [7, 9],
            lunch: [11, 13],
            evening: [18, 20]
        }
    }
};

module.exports = DEFAULT_BUDGET_CONFIG;