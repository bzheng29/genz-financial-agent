/**
 * Test to verify budget allocation uses detected values when users skip forms
 */

const ProfileCalculator = require('../src/profile-calculator');
const AdvisorEngineV2 = require('../src/advisor-engine-v2');

// Create sample transactions with various spending categories
const transactions = [
    // Income
    { direction: 'Income', amount: 1200, occurred_date: '2024-01-15', category1: '工资' },
    
    // Essential spending
    { direction: 'Expense', amount: 30, occurred_date: '2024-01-05', category1: '做饭食材', title: '超市购物' },
    { direction: 'Expense', amount: 20, occurred_date: '2024-01-10', category1: '交通', title: '地铁' },
    { direction: 'Expense', amount: 10, occurred_date: '2024-01-12', category1: '日用品', title: '生活用品' },
    
    // Discretionary spending
    { direction: 'Expense', amount: 50, occurred_date: '2024-01-08', category1: '餐饮', title: '外卖' },
    { direction: 'Expense', amount: 40, occurred_date: '2024-01-15', category1: '购物', title: '网购' },
    { direction: 'Expense', amount: 25, occurred_date: '2024-01-20', category1: '娱乐', title: '电影' },
    
    // Fixed bill
    { direction: 'Expense', amount: 29, occurred_date: '2024-01-01', category1: '通讯', title: '手机费' }
];

console.log('\n=== TESTING BUDGET WITH DETECTED VALUES ===\n');

// Step 1: Calculate profile with category spending
const calculator = new ProfileCalculator(transactions);
const profile = calculator.calculateAll();

console.log('1. Profile Calculation Results:');
console.log('   - Income:', profile.cashflowVitals.net_income_avg.value);
console.log('   - Fixed costs:', profile.cashflowVitals.fixed_costs_monthly.value);
console.log('   - Essential spending:', profile.cashflowVitals.essential_spending?.value || 'Not calculated');
console.log('   - Discretionary spending:', profile.cashflowVitals.discretionary_spending?.value || 'Not calculated');

// Log category spending details
if (profile.behaviorPatterns.category_spending?.value) {
    console.log('\n2. Category Spending Detected:');
    const categorySpending = profile.behaviorPatterns.category_spending.value;
    Object.entries(categorySpending).forEach(([category, data]) => {
        console.log(`   - ${category}: ¥${data.value.monthly_avg}/month (${data.value.transaction_count} transactions)`);
    });
}

// Step 2: Create advisor engine with the profile
const engine = new AdvisorEngineV2(profile);

console.log('\n3. Advisor Intelligence:');
console.log('   - Income:', engine.intelligence.netIncome?.value || 0);
console.log('   - Essential baseline:', engine.intelligence.essentialBaseline);
console.log('   - Fixed bills:', engine.intelligence.fixedBills);

// Step 3: Test budget allocation with empty user responses (simulating skipped forms)
const emptyResponses = {
    income: null,
    essentials: {},  // Empty essentials (user skipped)
    bills: {},       // Empty bills (user skipped)
    savings: 150,    // User only provided savings goal
    strictness: 'balanced'
};

engine.state.responses = emptyResponses;
const allocation = engine.calculateSmartAllocation();

console.log('\n4. Budget Allocation (with skipped forms):');
console.log('   - Income used:', allocation.income);
console.log('   - Savings:', allocation.savings);
console.log('   - Essentials:', allocation.essentials, '(should use detected values, not 0)');
console.log('   - Sinking funds:', allocation.sinking);
console.log('   - Debt minimum:', allocation.debtMin);
console.log('   - Monthly wants:', allocation.monthlyWants);
console.log('   - Weekly wants:', allocation.weeklyWants);

// Step 4: Verify that essentials are using detected values
const totalAllocated = allocation.savings + allocation.essentials + allocation.sinking + allocation.debtMin + allocation.monthlyWants;
const verificationPassed = allocation.essentials > 0 && Math.abs(allocation.income - totalAllocated) < 1;

console.log('\n5. Verification:');
console.log('   - Total allocated:', totalAllocated);
console.log('   - Income:', allocation.income);
console.log('   - Difference:', Math.abs(allocation.income - totalAllocated));
console.log('   - Essentials > 0:', allocation.essentials > 0);
console.log('   - Budget balanced:', Math.abs(allocation.income - totalAllocated) < 1);

if (verificationPassed && allocation.essentials > 0) {
    console.log('\n✅ SUCCESS: Budget correctly uses detected spending values when forms are skipped!');
    console.log('   Detected essentials (¥' + allocation.essentials + ') are being used instead of defaulting to 0.');
} else {
    console.log('\n❌ FAILURE: Budget not using detected values correctly');
    if (allocation.essentials === 0) {
        console.log('   Issue: Essentials are still 0 despite having transaction data');
    }
    if (Math.abs(allocation.income - totalAllocated) >= 1) {
        console.log('   Issue: Budget does not balance correctly');
    }
}

console.log('\n=== END TEST ===\n');