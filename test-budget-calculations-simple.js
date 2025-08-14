/**
 * Simple test for budget calculations with manual data
 */

const AdvisorEngineV2 = require('./src/advisor-engine-v2');

console.log('=== BUDGET CALCULATION TEST ===\n');

// Test Case 1: Simple calculation
console.log('TEST CASE 1: Basic Budget');
console.log('=' .repeat(50));

const testProfile1 = {
    netIncome: { value: 10000, confidence: 0.95 },
    payFrequency: 'monthly',
    fixedBills: [],
    essentialBaseline: {},
    debtPayments: [],
    archetype: 'balanced',
    adherenceStyle: 'balanced',
    overspendTriggers: [],
    temptationWindows: [],
    endOfCycleSqueeze: false,
    hasHighAPRDebt: false,
    subscriptionBloat: 0,
    confidence: 0.9
};

const engine1 = new AdvisorEngineV2(testProfile1);

// Simulate user inputs
engine1.state.responses = {
    income: 10000,
    savings: 1000,  // Save 1000/month
    bills: {
        rent: 2000,
        phone: 100,
        internet: 80
    },
    essentials: {
        groceries: 1500,
        transport: 500
    },
    irregulars: [],  // No irregular expenses
    debts: {}
};

console.log('\nINPUTS:');
console.log('- Income: ¥10,000');
console.log('- Savings: ¥1,000');
console.log('- Bills: ¥2,180 (rent 2000 + phone 100 + internet 80)');
console.log('- Essentials: ¥2,000 (groceries 1500 + transport 500)');
console.log('- Irregular/Sinking: ¥0');
console.log('- Debts: ¥0');

const allocation1 = engine1.calculateSmartAllocation();

console.log('\nCALCULATED BUDGET:');
console.log(`- Income: ¥${allocation1.income}`);
console.log(`- Savings: ¥${allocation1.savings}`);
console.log(`- Essentials (bills + groceries + transport): ¥${allocation1.essentials}`);
console.log(`- Sinking Funds: ¥${allocation1.sinking}`);
console.log(`- Debt Payments: ¥${allocation1.debtMin}`);
console.log(`- Monthly Wants: ¥${allocation1.monthlyWants}`);
console.log(`- Weekly Wants: ¥${allocation1.weeklyWants}`);

console.log('\nVERIFICATION:');
const total1 = allocation1.savings + allocation1.essentials + allocation1.sinking + allocation1.debtMin + allocation1.monthlyWants;
console.log(`Total allocated: ¥${total1}`);
console.log(`Should equal income: ¥${allocation1.income}`);
console.log(`Difference: ¥${allocation1.income - total1}`);

console.log('\nMANUAL CHECK:');
console.log('Income: 10000');
console.log('- Savings: 1000');
console.log('- Bills: 2180');
console.log('- Essentials: 2000');
console.log('- Sinking: 0');
console.log('- Debt: 0');
console.log('= Wants should be: 10000 - 1000 - 2180 - 2000 - 0 - 0 = 4820');
console.log(`Calculated wants: ${allocation1.monthlyWants}`);

// Test Case 2: With debt and irregulars
console.log('\n\nTEST CASE 2: With Debt and Irregulars');
console.log('=' .repeat(50));

const testProfile2 = {
    netIncome: { value: 8000, confidence: 0.95 },
    payFrequency: 'monthly',
    fixedBills: [],
    essentialBaseline: {},
    debtPayments: [],
    archetype: 'balanced',
    adherenceStyle: 'balanced',
    overspendTriggers: [],
    temptationWindows: [],
    endOfCycleSqueeze: false,
    hasHighAPRDebt: false,
    subscriptionBloat: 0,
    confidence: 0.9
};

const engine2 = new AdvisorEngineV2(testProfile2);

engine2.state.responses = {
    income: 8000,
    savings: 500,
    bills: {
        rent: 1500,
        utilities: 150
    },
    essentials: {
        groceries: 1000,
        transport: 300
    },
    irregulars: ['travel', 'gifts'],  // Will add sinking funds
    debts: {
        creditcard: 300,
        studentloan: 200
    }
};

console.log('\nINPUTS:');
console.log('- Income: ¥8,000');
console.log('- Savings: ¥500');
console.log('- Bills: ¥1,650');
console.log('- Essentials: ¥1,300');
console.log('- Irregulars: travel, gifts');
console.log('- Debts: ¥500');

const allocation2 = engine2.calculateSmartAllocation();

console.log('\nCALCULATED BUDGET:');
console.log(`- Income: ¥${allocation2.income}`);
console.log(`- Savings: ¥${allocation2.savings}`);
console.log(`- Essentials: ¥${allocation2.essentials}`);
console.log(`- Sinking Funds: ¥${allocation2.sinking}`);
console.log(`- Debt Payments: ¥${allocation2.debtMin}`);
console.log(`- Monthly Wants: ¥${allocation2.monthlyWants}`);
console.log(`- Weekly Wants: ¥${allocation2.weeklyWants}`);

console.log('\nVERIFICATION:');
const total2 = allocation2.savings + allocation2.essentials + allocation2.sinking + allocation2.debtMin + allocation2.monthlyWants;
console.log(`Total allocated: ¥${total2}`);
console.log(`Should equal income: ¥${allocation2.income}`);
console.log(`Difference: ¥${allocation2.income - total2}`);

console.log('\nMANUAL CHECK:');
console.log('Income: 8000');
console.log('- Savings: 500');
console.log('- Bills: 1650');
console.log('- Essentials: 1300');
console.log('- Sinking (travel 2000 + gifts 800 = 2800/year = 233/month): 233');
console.log('- Debt: 500');
console.log('= Wants should be: 8000 - 500 - 1650 - 1300 - 233 - 500 = 3817');
console.log(`Calculated wants: ${allocation2.monthlyWants}`);