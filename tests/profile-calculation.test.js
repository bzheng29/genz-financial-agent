/**
 * Comprehensive Test Suite for Financial Profile Calculation
 * Tests all aspects of profile generation including edge cases and validation
 */

const assert = require('assert');
const ProfileCalculator = require('../src/profile-calculator');
const ProfileGenerator = require('../src/profile-generator');
const ProfileField = require('../src/profile-schema').ProfileField;

// Mock describe/it for standalone execution
if (typeof describe === 'undefined') {
    global.describe = (name, fn) => {
        if (!describe.suites) describe.suites = {};
        describe.current = { name, tests: [] };
        fn();
        describe.suites[name] = describe.current;
    };
    
    global.it = (name, fn) => {
        describe.current.tests.push({ name, fn });
    };
}

describe('Financial Profile Calculation Test Suite', () => {
    
    // =================================================================
    // SECTION 1: INCOME CALCULATION TESTS
    // =================================================================
    
    describe('Income Calculation', () => {
        
        it('should calculate monthly income correctly for exactly 1 month of data', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2024-01-01' },
                { direction: 'Income', amount: 500, occurred_date: '2024-01-15' },
                { direction: 'Income', amount: 200, occurred_date: '2024-01-30' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            
            // Total: 5700, Period: ~1 month
            assert.strictEqual(Math.round(monthlyIncome), 5700);
        });
        
        it('should calculate monthly income correctly for partial month (15 days)', () => {
            const transactions = [
                { direction: 'Income', amount: 3000, occurred_date: '2024-01-01' },
                { direction: 'Income', amount: 2000, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            
            // Total: 5000, Period: ~0.46 months (14 days)
            // Expected: 5000 / 0.46 ≈ 10,870
            assert(monthlyIncome > 10000 && monthlyIncome < 11000, 
                `Expected ~10,870 but got ${monthlyIncome}`);
        });
        
        it('should handle 3 months of data correctly (original bug test)', () => {
            const transactions = [];
            
            // Generate 3 months of income
            for (let month = 1; month <= 3; month++) {
                transactions.push({
                    direction: 'Income',
                    amount: 5000,
                    occurred_date: `2024-0${month}-15`
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            
            // Total: 15000, Period: ~2 months (from Jan 15 to Mar 15)
            // NOT divided by 3 (the bug we fixed)
            assert(monthlyIncome > 7000 && monthlyIncome < 8000,
                `Expected ~7500 but got ${monthlyIncome}`);
        });
        
        it('should handle irregular income patterns', () => {
            const transactions = [
                { direction: 'Income', amount: 8000, occurred_date: '2024-01-05' },
                { direction: 'Income', amount: 3000, occurred_date: '2024-02-20' },
                { direction: 'Income', amount: 12000, occurred_date: '2024-03-01' },
                { direction: 'Income', amount: 500, occurred_date: '2024-03-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            const stability = calculator.profile.cashflowVitals.income_stability.value;
            
            // Total: 23500, Period: ~2.3 months
            assert(monthlyIncome > 9500 && monthlyIncome < 11000);
            assert.strictEqual(stability, 'irregular'); // High variance should be irregular
        });
        
        it('should handle zero income gracefully', () => {
            const transactions = [
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-01' },
                { direction: 'Expense', amount: 200, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            
            assert.strictEqual(monthlyIncome, 0);
        });
        
        it('should handle single income transaction', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            const confidence = calculator.profile.cashflowVitals.net_income_avg.confidence;
            
            assert.strictEqual(monthlyIncome, 5000);
            assert(confidence <= 0.5, 'Single transaction should have low confidence');
        });
        
        it('should calculate income correctly across year boundary', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2023-12-15' },
                { direction: 'Income', amount: 5000, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const monthlyIncome = calculator.profile.cashflowVitals.net_income_avg.value;
            
            // Total: 10000, Period: 1 month
            assert(monthlyIncome > 9500 && monthlyIncome < 10500);
        });
    });
    
    // =================================================================
    // SECTION 2: EXPENSE CALCULATION TESTS
    // =================================================================
    
    describe('Expense Calculation', () => {
        
        it('should separate fixed and discretionary expenses', () => {
            const transactions = [
                { direction: 'Expense', amount: 2000, occurred_date: '2024-01-01', 
                  category1: '房租', title: '月租' },
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-05', 
                  category1: '通讯', title: '手机费' },
                { direction: 'Expense', amount: 500, occurred_date: '2024-01-10', 
                  category1: '餐饮', title: '外卖' },
                { direction: 'Expense', amount: 300, occurred_date: '2024-01-15', 
                  category1: '娱乐', title: '电影' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const fixed = calculator.profile.cashflowVitals.fixed_costs_monthly.value;
            const discretionary = calculator.profile.cashflowVitals.discretionary_baseline.value;
            
            // Fixed: 2000 (rent) + 100 (phone) = 2100
            assert.strictEqual(fixed, 2100);
            // Discretionary: 500 + 300 = 800
            assert.strictEqual(discretionary, 800);
        });
        
        it('should handle expenses with missing categories', () => {
            const transactions = [
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-01' },
                { direction: 'Expense', amount: 200, occurred_date: '2024-01-15', 
                  category1: null, category2: null }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const discretionary = calculator.profile.cashflowVitals.discretionary_baseline.value;
            
            // All should be discretionary since no category
            assert.strictEqual(discretionary, 300);
        });
    });
    
    // =================================================================
    // SECTION 3: SAVINGS RATE CALCULATION TESTS
    // =================================================================
    
    describe('Savings Rate Calculation', () => {
        
        it('should calculate positive savings rate correctly', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: 3000, occurred_date: '2024-01-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const savingsRate = calculator.profile.cashflowVitals.savings_rate_current.value;
            
            // Savings: 2000, Income: 5000, Rate: 40%
            assert(Math.abs(savingsRate - 0.4) < 0.01);
        });
        
        it('should handle negative savings rate', () => {
            const transactions = [
                { direction: 'Income', amount: 3000, occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: 4000, occurred_date: '2024-01-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const savingsRate = calculator.profile.cashflowVitals.savings_rate_current.value;
            
            // Should be 0 (clamped), not negative
            assert.strictEqual(savingsRate, 0);
        });
        
        it('should handle zero income for savings rate', () => {
            const transactions = [
                { direction: 'Expense', amount: 1000, occurred_date: '2024-01-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            const savingsRate = calculator.profile.cashflowVitals.savings_rate_current.value;
            
            assert.strictEqual(savingsRate, 0);
        });
    });
    
    // =================================================================
    // SECTION 4: RECURRING TRANSACTION DETECTION TESTS
    // =================================================================
    
    describe('Recurring Transaction Detection', () => {
        
        it('should detect monthly recurring bills', () => {
            const transactions = [];
            
            // Generate monthly recurring bill
            for (let month = 1; month <= 6; month++) {
                transactions.push({
                    direction: 'Expense',
                    amount: 100,
                    occurred_date: `2024-0${month}-01`,
                    merchant: 'Netflix',
                    category1: '订阅'
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.detectRecurringBills();
            
            const recurring = calculator.profile.obligationsSinkingFunds.recurring_bills.value;
            
            assert(recurring.length > 0);
            assert(recurring.some(bill => bill.merchant === 'Netflix'));
        });
        
        it('should detect weekly recurring transactions', () => {
            const transactions = [];
            const startDate = new Date('2024-01-01');
            
            // Generate weekly transactions
            for (let week = 0; week < 8; week++) {
                const date = new Date(startDate);
                date.setDate(date.getDate() + (week * 7));
                
                transactions.push({
                    direction: 'Expense',
                    amount: 50,
                    occurred_date: date.toISOString().split('T')[0],
                    merchant: 'Weekly Cleaner',
                    category1: '服务'
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.detectRecurringBills();
            
            const recurring = calculator.profile.obligationsSinkingFunds.recurring_bills.value;
            
            assert(recurring.some(bill => 
                bill.merchant === 'Weekly Cleaner' && 
                bill.frequency === 'weekly'
            ));
        });
        
        it('should handle amount variations in recurring detection', () => {
            const transactions = [
                { direction: 'Expense', amount: 98, occurred_date: '2024-01-01', 
                  merchant: 'Utility Co' },
                { direction: 'Expense', amount: 102, occurred_date: '2024-02-01', 
                  merchant: 'Utility Co' },
                { direction: 'Expense', amount: 100, occurred_date: '2024-03-01', 
                  merchant: 'Utility Co' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.detectRecurringBills();
            
            const recurring = calculator.profile.obligationsSinkingFunds.recurring_bills.value;
            
            // Should detect as recurring despite small variations
            assert(recurring.some(bill => bill.merchant === 'Utility Co'));
        });
        
        it('should not detect irregular transactions as recurring', () => {
            const transactions = [
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-01', 
                  merchant: 'Random Store' },
                { direction: 'Expense', amount: 250, occurred_date: '2024-02-15', 
                  merchant: 'Random Store' },
                { direction: 'Expense', amount: 50, occurred_date: '2024-03-20', 
                  merchant: 'Random Store' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.detectRecurringBills();
            
            const recurring = calculator.profile.obligationsSinkingFunds.recurring_bills.value;
            
            // Should not detect as recurring due to irregular intervals and amounts
            assert(!recurring.some(bill => bill.merchant === 'Random Store'));
        });
    });
    
    // =================================================================
    // SECTION 5: SPENDING PATTERN ANALYSIS TESTS
    // =================================================================
    
    describe('Spending Pattern Analysis', () => {
        
        it('should identify top spending merchants', () => {
            const transactions = [
                { direction: 'Expense', amount: 500, merchant: 'Supermarket A', 
                  occurred_date: '2024-01-01' },
                { direction: 'Expense', amount: 600, merchant: 'Supermarket A', 
                  occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: 200, merchant: 'Restaurant B', 
                  occurred_date: '2024-01-10' },
                { direction: 'Expense', amount: 100, merchant: 'Coffee Shop', 
                  occurred_date: '2024-01-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.identifyTopMerchants();
            
            const topMerchants = calculator.profile.behaviorPatterns.top_merchants.value;
            
            assert(topMerchants[0].merchant === 'Supermarket A');
            assert(topMerchants[0].total_spend === 1100);
        });
        
        it('should detect spending cadence patterns', () => {
            const transactions = [];
            
            // Generate weekend spending pattern
            for (let week = 0; week < 8; week++) {
                // Friday evening spending
                const friday = new Date('2024-01-05');
                friday.setDate(friday.getDate() + (week * 7));
                
                transactions.push({
                    direction: 'Expense',
                    amount: 200,
                    occurred_date: friday.toISOString().split('T')[0],
                    occurred_time: friday.toISOString(),
                    category1: '娱乐'
                });
                
                // Saturday spending
                const saturday = new Date(friday);
                saturday.setDate(saturday.getDate() + 1);
                
                transactions.push({
                    direction: 'Expense',
                    amount: 300,
                    occurred_date: saturday.toISOString().split('T')[0],
                    occurred_time: saturday.toISOString(),
                    category1: '餐饮'
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.analyzeSpendCadence();
            
            const cadence = calculator.profile.behaviorPatterns.spend_cadence.value;
            
            // Should identify weekend as peak spending time
            assert(cadence.peak_days.includes('Friday') || cadence.peak_days.includes('Saturday'));
        });
        
        it('should calculate category elasticity', () => {
            const transactions = [
                // Fixed expense - consistent amounts
                { direction: 'Expense', amount: 2000, category1: '房租', 
                  occurred_date: '2024-01-01' },
                { direction: 'Expense', amount: 2000, category1: '房租', 
                  occurred_date: '2024-02-01' },
                { direction: 'Expense', amount: 2000, category1: '房租', 
                  occurred_date: '2024-03-01' },
                
                // Variable expense - varying amounts
                { direction: 'Expense', amount: 100, category1: '娱乐', 
                  occurred_date: '2024-01-10' },
                { direction: 'Expense', amount: 500, category1: '娱乐', 
                  occurred_date: '2024-02-15' },
                { direction: 'Expense', amount: 50, category1: '娱乐', 
                  occurred_date: '2024-03-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCategoryElasticity();
            
            const elasticity = calculator.profile.behaviorPatterns.category_elasticity.value;
            
            assert.strictEqual(elasticity['房租'].value, 'rigid');
            assert.strictEqual(elasticity['娱乐'].value, 'elastic');
        });
    });
    
    // =================================================================
    // SECTION 6: DATA QUALITY AND CONFIDENCE TESTS
    // =================================================================
    
    describe('Data Quality and Confidence Scoring', () => {
        
        it('should calculate data coverage correctly', () => {
            const transactions = [];
            const now = new Date();
            const startDate = new Date(now);
            startDate.setDate(startDate.getDate() - 90); // Start 90 days ago
            
            // Generate transactions for 60 days
            for (let day = 0; day < 60; day += 3) {
                const date = new Date(startDate);
                date.setDate(date.getDate() + day);
                
                transactions.push({
                    direction: 'Expense',
                    amount: 100,
                    occurred_date: date.toISOString().split('T')[0]
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateDataQuality();
            
            const coverage = calculator.profile.dataQuality.coverage_90d.value;
            
            console.log('Data coverage test:', { 
                coverage, 
                expected: 0.667,
                daysWithData: new Set(transactions.map(t => t.occurred_date)).size
            });
            
            // We generate 20 transactions (every 3 days for 60 days)
            // So we have 20 unique days out of 90 = 0.222
            assert(Math.abs(coverage - 0.222) < 0.05);
        });
        
        it('should assign low confidence for sparse data', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2024-01-01' },
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateAll();
            
            const confidence = calculator.profile.cashflowVitals.net_income_avg.confidence;
            
            assert(confidence <= 0.5, 'Sparse data should have low confidence');
        });
        
        it('should assign high confidence for dense, consistent data', () => {
            const transactions = [];
            
            // Generate 90 days of consistent data
            for (let day = 0; day < 90; day++) {
                const date = new Date('2024-01-01');
                date.setDate(date.getDate() + day);
                
                // Income every 15 days
                if (day % 15 === 0) {
                    transactions.push({
                        direction: 'Income',
                        amount: 2500,
                        occurred_date: date.toISOString().split('T')[0]
                    });
                }
                
                // Daily expenses
                transactions.push({
                    direction: 'Expense',
                    amount: 50 + (Math.random() * 20),
                    occurred_date: date.toISOString().split('T')[0],
                    category1: '餐饮'
                });
            }
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateAll();
            
            const confidence = calculator.profile.cashflowVitals.net_income_avg.confidence;
            
            assert(confidence >= 0.8, 'Dense, consistent data should have high confidence');
        });
    });
    
    // =================================================================
    // SECTION 7: EDGE CASES AND ERROR HANDLING
    // =================================================================
    
    describe('Edge Cases and Error Handling', () => {
        
        it('should handle empty transaction array', () => {
            const transactions = [];
            
            const calculator = new ProfileCalculator(transactions);
            const profile = calculator.calculateAll();
            
            assert(profile);
            assert.strictEqual(profile.cashflowVitals.net_income_avg.value, 0);
            assert.strictEqual(profile.cashflowVitals.net_income_avg.confidence, 0.5);
        });
        
        it('should handle malformed dates', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: 'invalid-date' },
                { direction: 'Income', amount: 3000, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            
            assert.doesNotThrow(() => {
                calculator.calculateCashflowVitals();
            });
        });
        
        it('should handle negative amounts', () => {
            const transactions = [
                { direction: 'Income', amount: -5000, occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: -100, occurred_date: '2024-01-20' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            // Should treat negative amounts as positive
            const income = calculator.profile.cashflowVitals.net_income_avg.value;
            assert(income >= 0);
        });
        
        it('should handle missing required fields', () => {
            const transactions = [
                { amount: 5000, occurred_date: '2024-01-15' }, // Missing direction
                { direction: 'Income', occurred_date: '2024-01-20' }, // Missing amount
                { direction: 'Income', amount: 3000 } // Missing date
            ];
            
            const calculator = new ProfileCalculator(transactions);
            
            assert.doesNotThrow(() => {
                calculator.calculateAll();
            });
        });
        
        it('should handle very large numbers', () => {
            const transactions = [
                { direction: 'Income', amount: Number.MAX_SAFE_INTEGER, 
                  occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            
            assert.doesNotThrow(() => {
                calculator.calculateCashflowVitals();
            });
        });
        
        it('should handle all expenses in one day', () => {
            const transactions = [
                { direction: 'Expense', amount: 100, occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: 200, occurred_date: '2024-01-15' },
                { direction: 'Expense', amount: 300, occurred_date: '2024-01-15' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            calculator.calculateCashflowVitals();
            
            // Should treat as one day of data but we normalize to 1 month
            const expenses = calculator.profile.cashflowVitals.discretionary_baseline.value;
            
            // With our logic, single-day data is treated as 1 month, so expenses = 600
            assert.strictEqual(expenses, 600);
        });
        
        it('should handle leap year dates', () => {
            const transactions = [
                { direction: 'Income', amount: 5000, occurred_date: '2024-02-29' }, // Leap year
                { direction: 'Income', amount: 3000, occurred_date: '2024-03-01' }
            ];
            
            const calculator = new ProfileCalculator(transactions);
            
            assert.doesNotThrow(() => {
                calculator.calculateCashflowVitals();
            });
        });
    });
    
    // =================================================================
    // SECTION 8: INTEGRATION TESTS
    // =================================================================
    
    describe('Integration Tests', () => {
        
        it('should generate complete profile from real-world-like data', () => {
            const transactions = generateRealisticTransactions();
            
            const calculator = new ProfileCalculator(transactions);
            const profile = calculator.calculateAll();
            
            // Verify all major sections are populated
            assert(profile.identityLocale);
            assert(profile.cashflowVitals);
            assert(profile.obligationsSinkingFunds);
            assert(profile.behaviorPatterns);
            assert(profile.dataQuality);
            
            // Verify calculations are reasonable
            const income = profile.cashflowVitals.net_income_avg.value;
            const expenses = profile.cashflowVitals.fixed_costs_monthly.value + 
                           profile.cashflowVitals.discretionary_baseline.value;
            
            assert(income > 0, 'Should have positive income');
            assert(expenses > 0, 'Should have expenses');
            assert(income > expenses * 0.5, 'Income should be reasonable relative to expenses');
        });
        
        it('should maintain data consistency across calculations', () => {
            const transactions = generateRealisticTransactions();
            
            const calculator = new ProfileCalculator(transactions);
            const profile = calculator.calculateAll();
            
            // Total expenses should equal fixed + discretionary
            const totalExpenses = profile.cashflowVitals.fixed_costs_monthly.value + 
                                profile.cashflowVitals.discretionary_baseline.value;
            
            // Savings rate should be consistent with income and expenses
            const expectedSavingsRate = Math.max(0, 
                (profile.cashflowVitals.net_income_avg.value - totalExpenses) / 
                profile.cashflowVitals.net_income_avg.value
            );
            
            const actualSavingsRate = profile.cashflowVitals.savings_rate_current.value;
            
            assert(Math.abs(expectedSavingsRate - actualSavingsRate) < 0.1, 
                'Savings rate should be consistent with income and expenses');
        });
    });
});

// =================================================================
// HELPER FUNCTIONS
// =================================================================

function generateRealisticTransactions() {
    const transactions = [];
    const startDate = new Date('2024-01-01');
    
    // Generate 3 months of realistic data
    for (let day = 0; day < 90; day++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + day);
        const dateStr = date.toISOString().split('T')[0];
        
        // Bi-weekly income
        if (day % 14 === 0) {
            transactions.push({
                direction: 'Income',
                amount: 2500 + Math.random() * 200,
                occurred_date: dateStr,
                merchant: 'Employer',
                category1: '工资'
            });
        }
        
        // Monthly rent (1st of month)
        if (date.getDate() === 1) {
            transactions.push({
                direction: 'Expense',
                amount: 1500,
                occurred_date: dateStr,
                merchant: 'Property Management',
                category1: '房租'
            });
        }
        
        // Weekly groceries (Sundays)
        if (date.getDay() === 0) {
            transactions.push({
                direction: 'Expense',
                amount: 150 + Math.random() * 50,
                occurred_date: dateStr,
                merchant: 'Supermarket',
                category1: '日用品'
            });
        }
        
        // Random daily expenses
        if (Math.random() > 0.3) {
            transactions.push({
                direction: 'Expense',
                amount: 20 + Math.random() * 80,
                occurred_date: dateStr,
                merchant: ['Restaurant', 'Coffee Shop', 'Store'][Math.floor(Math.random() * 3)],
                category1: ['餐饮', '娱乐', '购物'][Math.floor(Math.random() * 3)]
            });
        }
        
        // Occasional large purchases
        if (Math.random() > 0.95) {
            transactions.push({
                direction: 'Expense',
                amount: 200 + Math.random() * 300,
                occurred_date: dateStr,
                merchant: 'Online Store',
                category1: '购物'
            });
        }
    }
    
    return transactions;
}

// =================================================================
// TEST EXECUTION
// =================================================================

if (require.main === module) {
    console.log('Running Financial Profile Calculation Tests...\n');
    
    const startTime = Date.now();
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = [];
    
    // Run all test suites
    Object.entries(describe.suites).forEach(([suiteName, suite]) => {
        console.log(`\n${suiteName}`);
        console.log('='.repeat(50));
        
        suite.tests.forEach(test => {
            totalTests++;
            try {
                test.fn();
                console.log(`  ✓ ${test.name}`);
                passedTests++;
            } catch (error) {
                console.log(`  ✗ ${test.name}`);
                console.log(`    Error: ${error.message}`);
                failedTests.push({ suite: suiteName, test: test.name, error });
            }
        });
    });
    
    // Print summary
    const duration = Date.now() - startTime;
    console.log('\n' + '='.repeat(50));
    console.log('TEST SUMMARY');
    console.log('='.repeat(50));
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests} (${(passedTests/totalTests*100).toFixed(1)}%)`);
    console.log(`Failed: ${failedTests.length} (${(failedTests.length/totalTests*100).toFixed(1)}%)`);
    console.log(`Duration: ${duration}ms`);
    
    if (failedTests.length > 0) {
        console.log('\nFailed Tests:');
        failedTests.forEach(({ suite, test, error }) => {
            console.log(`  - ${suite} > ${test}`);
            console.log(`    ${error.stack}`);
        });
        process.exit(1);
    }
    
    console.log('\n✅ All tests passed!');
}

module.exports = { generateRealisticTransactions };