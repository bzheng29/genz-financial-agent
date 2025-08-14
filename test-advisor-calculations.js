/**
 * Test script for Advisor V2 calculations
 * Run with: node test-advisor-calculations.js
 */

const AdvisorEngineV2 = require('./src/advisor-engine-v2');

console.log('=== ADVISOR V2 CALCULATION TESTS ===\n');

// Test Case 1: High income professional, no debt
console.log('TEST CASE 1: High Income, No Debt');
console.log('=====================================');
const testCase1 = () => {
    const profile = {
        netIncome: { value: 15000, confidence: 0.95 },
        payFrequency: 'monthly',
        fixedBills: [
            { name: 'Rent', amount: 3000, confidence: 0.98 },
            { name: 'Phone', amount: 100, confidence: 0.95 },
            { name: 'Internet', amount: 80, confidence: 0.95 },
            { name: 'Insurance', amount: 200, confidence: 0.90 }
        ],
        essentialBaseline: {
            groceries: { value: 1500, confidence: 0.85 },
            transport: { value: 500, confidence: 0.80 }
        },
        debtPayments: [],
        archetype: 'conscious_spender',
        adherenceStyle: 'disciplined',
        overspendTriggers: ['dining', 'shopping'],
        temptationWindows: [
            { window: 'Friday evening', trigger_type: 'social' },
            { window: 'Weekend', trigger_type: 'boredom' }
        ],
        endOfCycleSqueeze: false,
        hasHighAPRDebt: false,
        subscriptionBloat: 0.2,
        confidence: 0.9
    };

    const engine = new AdvisorEngineV2(profile);
    
    // Simulate user responses
    engine.state.responses = {
        savings: 3000,  // Save 3000/month
        bills: {
            rent: 3000,
            phone: 100,
            internet: 80,
            insurance: 200
        },
        essentials: {
            groceries: 1500,
            transport: 500
        },
        irregulars: ['travel', 'gifts', 'clothing'],  // Selected categories
        debts: {},
        strictness: 'balanced'
    };

    console.log('\nInputs:');
    console.log('- Monthly Income: ¥15,000');
    console.log('- Savings Goal: ¥3,000');
    console.log('- Fixed Bills: ¥3,380');
    console.log('- Essentials: ¥2,000');
    console.log('- Irregular categories: travel, gifts, clothing');

    const allocation = engine.calculateSmartAllocation();
    
    console.log('\n=== CALCULATION RESULTS ===');
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Savings: ¥${allocation.savings}`);
    console.log(`Essentials: ¥${allocation.essentials}`);
    console.log(`Sinking Funds: ¥${allocation.sinking}`);
    console.log(`Debt Payments: ¥${allocation.debtMin}`);
    console.log(`Monthly Wants: ¥${allocation.monthlyWants}`);
    console.log(`Weekly Wants: ¥${allocation.weeklyWants}`);
    
    console.log('\n=== VERIFICATION ===');
    const total = allocation.savings + allocation.essentials + allocation.sinking + allocation.debtMin + allocation.monthlyWants;
    console.log(`Total Allocated: ¥${total}`);
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Difference: ¥${allocation.income - total}`);
    
    console.log('\n=== WEEKLY DISTRIBUTION ===');
    allocation.weeklyDistribution.forEach((amount, i) => {
        console.log(`Week ${i + 1}: ¥${amount}`);
    });
    
    console.log('\n=== WANT CATEGORIES ===');
    allocation.wantCategories.forEach(cat => {
        console.log(`${cat.label}: ¥${cat.amount}${cat.adjustment ? ' (' + cat.reason + ')' : ''}`);
    });
};

// Test Case 2: Medium income with debt
console.log('\n\nTEST CASE 2: Medium Income with Debt');
console.log('=====================================');
const testCase2 = () => {
    const profile = {
        netIncome: { value: 8000, confidence: 0.92 },
        payFrequency: 'monthly',
        fixedBills: [
            { name: 'Rent', amount: 2000, confidence: 0.98 },
            { name: 'Phone', amount: 80, confidence: 0.95 },
            { name: 'Internet', amount: 60, confidence: 0.95 }
        ],
        essentialBaseline: {
            groceries: { value: 1000, confidence: 0.85 },
            transport: { value: 300, confidence: 0.80 }
        },
        debtPayments: [
            { name: 'Credit Card', minimum: 500, apr: 18.9 },
            { name: 'Personal Loan', minimum: 300, apr: 8.5 }
        ],
        archetype: 'convenience_seeker',
        adherenceStyle: 'variable',
        overspendTriggers: ['dining', 'services'],
        temptationWindows: [
            { window: 'Lunch time', trigger_type: 'convenience' }
        ],
        endOfCycleSqueeze: true,
        hasHighAPRDebt: true,
        subscriptionBloat: 0.4,
        confidence: 0.85
    };

    const engine = new AdvisorEngineV2(profile);
    
    // Simulate user responses
    engine.state.responses = {
        savings: 800,  // Save 800/month
        bills: {
            rent: 2000,
            phone: 80,
            internet: 60
        },
        essentials: {
            groceries: 1000,
            transport: 300
        },
        irregulars: ['medical', 'gifts'],  // Selected categories
        debts: {
            creditcard: 500,
            loan: 300
        },
        strictness: 'strict'
    };

    console.log('\nInputs:');
    console.log('- Monthly Income: ¥8,000');
    console.log('- Savings Goal: ¥800');
    console.log('- Fixed Bills: ¥2,140');
    console.log('- Essentials: ¥1,300');
    console.log('- Debt Minimums: ¥800');
    console.log('- Irregular categories: medical, gifts');

    const allocation = engine.calculateSmartAllocation();
    
    console.log('\n=== CALCULATION RESULTS ===');
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Savings: ¥${allocation.savings}`);
    console.log(`Essentials: ¥${allocation.essentials}`);
    console.log(`Sinking Funds: ¥${allocation.sinking}`);
    console.log(`Debt Payments: ¥${allocation.debtMin}`);
    console.log(`Monthly Wants: ¥${allocation.monthlyWants}`);
    console.log(`Weekly Wants: ¥${allocation.weeklyWants}`);
    
    console.log('\n=== VERIFICATION ===');
    const total = allocation.savings + allocation.essentials + allocation.sinking + allocation.debtMin + allocation.monthlyWants;
    console.log(`Total Allocated: ¥${total}`);
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Difference: ¥${allocation.income - total}`);
    
    console.log('\n=== WEEKLY DISTRIBUTION ===');
    console.log('Note: End-of-cycle squeeze detected, front-loading enabled');
    allocation.weeklyDistribution.forEach((amount, i) => {
        console.log(`Week ${i + 1}: ¥${amount}`);
    });
};

// Test Case 3: Low income, tight budget
console.log('\n\nTEST CASE 3: Low Income, Tight Budget');
console.log('=====================================');
const testCase3 = () => {
    const profile = {
        netIncome: { value: 4000, confidence: 0.88 },
        payFrequency: 'biweekly',
        fixedBills: [
            { name: 'Rent', amount: 1200, confidence: 0.98 },
            { name: 'Phone', amount: 50, confidence: 0.95 }
        ],
        essentialBaseline: {
            groceries: { value: 800, confidence: 0.85 },
            transport: { value: 200, confidence: 0.80 }
        },
        debtPayments: [
            { name: 'Student Loan', minimum: 200, apr: 4.5 }
        ],
        archetype: 'minimalist',
        adherenceStyle: 'strict',
        overspendTriggers: [],
        temptationWindows: [],
        endOfCycleSqueeze: true,
        hasHighAPRDebt: false,
        subscriptionBloat: 0.1,
        confidence: 0.8
    };

    const engine = new AdvisorEngineV2(profile);
    
    // Simulate user responses
    engine.state.responses = {
        savings: 200,  // Save 200/month (5%)
        bills: {
            rent: 1200,
            phone: 50
        },
        essentials: {
            groceries: 800,
            transport: 200
        },
        irregulars: [],  // No irregular expenses budgeted
        debts: {
            studentloan: 200
        },
        strictness: 'relaxed'
    };

    console.log('\nInputs:');
    console.log('- Monthly Income: ¥4,000');
    console.log('- Savings Goal: ¥200');
    console.log('- Fixed Bills: ¥1,250');
    console.log('- Essentials: ¥1,000');
    console.log('- Debt Minimums: ¥200');
    console.log('- Irregular categories: none');

    const allocation = engine.calculateSmartAllocation();
    
    console.log('\n=== CALCULATION RESULTS ===');
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Savings: ¥${allocation.savings}`);
    console.log(`Essentials: ¥${allocation.essentials}`);
    console.log(`Sinking Funds: ¥${allocation.sinking}`);
    console.log(`Debt Payments: ¥${allocation.debtMin}`);
    console.log(`Monthly Wants: ¥${allocation.monthlyWants}`);
    console.log(`Weekly Wants: ¥${allocation.weeklyWants}`);
    
    console.log('\n=== VERIFICATION ===');
    const total = allocation.savings + allocation.essentials + allocation.sinking + allocation.debtMin + allocation.monthlyWants;
    console.log(`Total Allocated: ¥${total}`);
    console.log(`Income: ¥${allocation.income}`);
    console.log(`Difference: ¥${allocation.income - total}`);
    
    console.log('\n=== BUDGET ANALYSIS ===');
    const wantsPercentage = (allocation.monthlyWants / allocation.income) * 100;
    const savingsPercentage = (allocation.savings / allocation.income) * 100;
    const essentialsPercentage = (allocation.essentials / allocation.income) * 100;
    
    console.log(`Wants: ${wantsPercentage.toFixed(1)}% of income`);
    console.log(`Savings: ${savingsPercentage.toFixed(1)}% of income`);
    console.log(`Essentials: ${essentialsPercentage.toFixed(1)}% of income`);
    
    if (allocation.monthlyWants < 500) {
        console.log('\n⚠️  WARNING: Very tight wants budget detected');
        console.log('   Consider reducing savings or finding ways to increase income');
    }
};

// Run all test cases
try {
    testCase1();
    testCase2();
    testCase3();
    
    console.log('\n\n=== ALL TESTS COMPLETED ===');
} catch (error) {
    console.error('\n❌ Error during testing:', error);
    console.error(error.stack);
}