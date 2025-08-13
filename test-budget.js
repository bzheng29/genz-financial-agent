require('dotenv').config();
const ProfileGenerator = require('./src/profile-generator');
const BudgetAlgorithm = require('./src/budget-algorithm');
const path = require('path');

async function testBudgetAlgorithm() {
    console.log('\n' + '='.repeat(70));
    console.log('   💰 MONTHLY BUDGET ALGORITHM TEST');
    console.log('='.repeat(70));
    
    const apiKey = process.env.GEMINI_API_KEY;
    const generator = new ProfileGenerator(apiKey);
    
    const userFile = path.join(__dirname, 'data/samples/800028445.json');
    
    console.log('\n📊 Loading user profile...');
    const profile = await generator.generateProfile(userFile);
    
    profile.transactions = generator.parser.transactions;
    
    console.log('✅ Profile loaded with', profile.transactions.length, 'transactions\n');
    
    const budgetAlgo = new BudgetAlgorithm(profile);
    const budget = budgetAlgo.calculateMonthlyBudget();
    
    console.log('=' .repeat(70));
    console.log('📋 MONTHLY BUDGET BREAKDOWN');
    console.log('=' .repeat(70));
    
    console.log('\n1️⃣  INCOME CALCULATION');
    console.log('-'.repeat(40));
    console.log(`   Raw Income: ¥${profile.cashflowVitals.net_income_avg?.value?.toFixed(2) || '0.00'}`);
    console.log(`   Stability: ${profile.cashflowVitals.income_stability?.value || 'Unknown'}`);
    console.log(`   Conservative NI: ¥${budget.NI.toFixed(2)}`);
    console.log(`   Applied Haircut: ${profile.cashflowVitals.income_stability?.value === 'irregular' ? '15%' : '5%'}`);
    
    console.log('\n2️⃣  PAY-YOURSELF-FIRST ALLOCATION');
    console.log('-'.repeat(40));
    console.log(`   Savings Target: ¥${budget.S.toFixed(2)} (${(budget.S/budget.NI*100).toFixed(1)}% of NI)`);
    console.log(`   Archetype: ${profile.llmInferences.spending_archetype?.value || 'Unknown'}`);
    if (budget.debt_extra_payments) {
        Object.entries(budget.debt_extra_payments).forEach(([debt, amount]) => {
            console.log(`   Debt Payment (${debt}): ¥${amount.toFixed(2)}`);
        });
    }
    
    console.log('\n3️⃣  ESSENTIALS & OBLIGATIONS');
    console.log('-'.repeat(40));
    console.log(`   Essentials (E): ¥${budget.E.toFixed(2)}`);
    console.log(`   Sinking Funds (SF): ¥${budget.SF.toFixed(2)}`);
    console.log(`   Debt Minimums (Dmin): ¥${budget.Dmin.toFixed(2)}`);
    console.log(`   Total Fixed: ¥${(budget.E + budget.SF + budget.Dmin).toFixed(2)}`);
    
    console.log('\n4️⃣  DISCRETIONARY POOL');
    console.log('-'.repeat(40));
    console.log(`   Available for Wants (W): ¥${budget.W.toFixed(2)}`);
    console.log(`   Grace Bucket (${(budget.grace_bucket/budget.W*100).toFixed(0)}%): ¥${budget.grace_bucket.toFixed(2)}`);
    
    if (budget.stabilization_needed) {
        console.log('\n   ⚠️  STABILIZATION NEEDED - Expenses exceed income!');
        if (budget.stabilization_plan) {
            console.log(`   Deficit: ¥${budget.stabilization_plan.deficit.toFixed(2)}`);
            console.log('   Suggested cuts:');
            budget.stabilization_plan.cuts.forEach(cut => {
                console.log(`     • ${cut.description}: ¥${cut.amount.toFixed(2)}`);
            });
        }
    }
    
    console.log('\n5️⃣  ENVELOPE ALLOCATION');
    console.log('-'.repeat(40));
    if (Object.keys(budget.envelopes).length > 0) {
        Object.entries(budget.envelopes)
            .sort((a, b) => b[1].monthly - a[1].monthly)
            .slice(0, 5)
            .forEach(([category, envelope]) => {
                console.log(`   ${category}:`);
                console.log(`     Monthly: ¥${envelope.monthly.toFixed(2)} (${(envelope.share*100).toFixed(1)}%)`);
                console.log(`     Weekly: ¥${(envelope.monthly/4).toFixed(2)}`);
            });
    } else {
        console.log('   No discretionary spending available');
    }
    
    console.log('\n6️⃣  WEEKLY SMOOTHING');
    console.log('-'.repeat(40));
    console.log(`   Safe-to-Spend Weekly: ¥${budget.safe_to_spend_weekly?.toFixed(2) || '0.00'}`);
    console.log(`   Daily Average: ¥${(budget.safe_to_spend_weekly/7)?.toFixed(2) || '0.00'}`);
    
    console.log('\n7️⃣  OVERSPEND SIMULATION');
    console.log('-'.repeat(40));
    
    const testCategory = Object.keys(budget.envelopes)[0] || '餐饮';
    const testAmount = budget.envelopes[testCategory]?.monthly * 1.2 || 100;
    
    console.log(`   Testing overspend: ¥${testAmount.toFixed(2)} in ${testCategory}`);
    const overspendResult = budgetAlgo.processOverspend(testCategory, testAmount);
    console.log(`   Result: ${overspendResult.message}`);
    if (overspendResult.grace_used) {
        console.log(`   Grace used: ¥${overspendResult.grace_used.toFixed(2)}`);
    }
    if (overspendResult.rebalanced_from) {
        console.log('   Rebalanced from:');
        overspendResult.rebalanced_from.forEach(transfer => {
            console.log(`     • ${transfer.from}: ¥${transfer.amount.toFixed(2)}`);
        });
    }
    
    console.log('\n8️⃣  FORECAST & NUDGES');
    console.log('-'.repeat(40));
    const forecast = budgetAlgo.forecastEndOfPeriod();
    console.log(`   Daily Safe-to-Spend: ¥${forecast.safe_to_spend_daily.toFixed(2)}`);
    
    if (forecast.breach_warnings.length > 0) {
        console.log('   ⚠️  Breach Warnings:');
        forecast.breach_warnings.forEach(warning => {
            console.log(`     • ${warning.category}: ${warning.percent.toFixed(0)}% of budget`);
        });
    }
    
    const nudge = budgetAlgo.generateNudge('safe_to_spend', { 
        amount: forecast.safe_to_spend_daily * 7 
    });
    console.log(`\n   Sample Nudge: "${nudge.message}"`);
    console.log(`   Priority: ${nudge.priority}`);
    console.log(`   Best Time: ${nudge.timing}`);
    
    console.log('\n9️⃣  BUDGET SUMMARY');
    console.log('-'.repeat(40));
    const summary = budgetAlgo.getSummary();
    
    console.log('   Budget Allocation:');
    console.log(`     Income: ¥${summary.monthly_income.toFixed(2)}`);
    console.log(`     ├─ Savings: ¥${summary.allocations.savings.toFixed(2)}`);
    console.log(`     ├─ Essentials: ¥${summary.allocations.essentials.toFixed(2)}`);
    console.log(`     ├─ Sinking: ¥${summary.allocations.sinking_funds.toFixed(2)}`);
    console.log(`     ├─ Debts: ¥${summary.allocations.debt_minimums.toFixed(2)}`);
    console.log(`     └─ Wants: ¥${summary.allocations.wants.toFixed(2)}`);
    
    console.log('\n🎯 RECOMMENDATIONS');
    console.log('-'.repeat(40));
    summary.recommendations.forEach(rec => {
        const icon = rec.priority === 'critical' ? '🔴' : 
                    rec.priority === 'high' ? '🟡' : '🟢';
        console.log(`   ${icon} ${rec.message}`);
    });
    
    console.log('\n' + '='.repeat(70));
    console.log('   ✅ Budget Algorithm Test Complete!');
    console.log('=' .repeat(70) + '\n');
}

testBudgetAlgorithm().catch(console.error);