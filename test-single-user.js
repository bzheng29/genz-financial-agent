require('dotenv').config();
const ProfileGenerator = require('./src/profile-generator');
const path = require('path');

async function testSingleUser() {
    console.log('\n' + '='.repeat(70));
    console.log('   SINGLE USER FINANCIAL PROFILE ANALYSIS');
    console.log('='.repeat(70));
    
    const apiKey = process.env.GEMINI_API_KEY;
    const generator = new ProfileGenerator(apiKey);
    
    // Pick a specific user file
    const userFile = path.join(__dirname, 'data/samples/800028445.json');
    
    console.log('\n📊 Analyzing user: 800028445');
    console.log('-'.repeat(70));
    
    try {
        const profile = await generator.generateProfile(userFile);
        
        console.log('\n1️⃣  IDENTITY & DEMOGRAPHICS');
        console.log('-'.repeat(40));
        console.log(`   💰 Currency: ${profile.identityLocale.currency.value}`);
        console.log(`   📍 Location: ${profile.identityLocale.country_region.value}`);
        console.log(`   👤 Status: ${profile.identityLocale.student_status?.value || 'Unknown'}`);
        console.log(`   🏠 Living: ${profile.identityLocale.living_situation?.value || 'Unknown'}`);
        console.log(`   📅 Pay Cycle: ${profile.identityLocale.pay_cycle?.value || 'Unknown'}`);
        
        console.log('\n2️⃣  FINANCIAL HEALTH');
        console.log('-'.repeat(40));
        const monthlyIncome = profile.cashflowVitals.net_income_avg?.value || 0;
        const monthlyExpenses = (profile.cashflowVitals.fixed_costs_monthly?.value || 0) + 
                               (profile.cashflowVitals.discretionary_baseline?.value || 0);
        const savingsRate = profile.cashflowVitals.savings_rate_current?.value || 0;
        
        console.log(`   💵 Monthly Income: ¥${monthlyIncome.toFixed(2)}`);
        console.log(`   💸 Monthly Expenses: ¥${monthlyExpenses.toFixed(2)}`);
        console.log(`   💰 Net Cash Flow: ¥${(monthlyIncome - monthlyExpenses).toFixed(2)}`);
        console.log(`   📈 Savings Rate: ${(savingsRate * 100).toFixed(1)}%`);
        console.log(`   🛡️ Emergency Fund: ${profile.cashflowVitals.emergency_fund_months?.value?.toFixed(1) || '0'} months`);
        console.log(`   📊 Income Stability: ${profile.cashflowVitals.income_stability?.value || 'Unknown'}`);
        
        console.log('\n3️⃣  SPENDING BREAKDOWN');
        console.log('-'.repeat(40));
        console.log('   Top Categories:');
        const topMerchants = profile.behaviorPatterns.top_merchants?.slice(0, 5) || [];
        topMerchants.forEach((m, i) => {
            console.log(`   ${i+1}. ${m.category}: ¥${m.total_spend.toFixed(2)}`);
            console.log(`      └─ ${m.merchant} (${m.transaction_count} transactions)`);
        });
        
        console.log('\n4️⃣  BEHAVIORAL INSIGHTS (AI-Powered)');
        console.log('-'.repeat(40));
        console.log(`   🎭 Personality: ${profile.llmInferences.spending_archetype?.value || 'Analyzing...'}`);
        console.log(`   🎢 Budget Style: ${profile.llmInferences.budget_adherence_style?.value || 'Unknown'}`);
        console.log(`   💳 Subscription Risk: ${profile.llmInferences.subscription_bloat_score?.value || 0}/100`);
        console.log(`   🏪 Merchant Dependency: ${profile.llmInferences.merchant_dependency_index?.value || 0}/100`);
        
        if (profile.llmInferences.temptation_windows?.length > 0) {
            console.log('\n   ⚠️ High-Risk Spending Times:');
            profile.llmInferences.temptation_windows.forEach(w => {
                console.log(`      • ${w.time_period}: ${w.risk_level} risk`);
                console.log(`        Category: ${w.typical_category}`);
            });
        }
        
        if (profile.llmInferences.life_event_flags?.length > 0) {
            console.log('\n   🎯 Life Events Detected:');
            profile.llmInferences.life_event_flags.forEach(e => {
                console.log(`      • ${e.event} (${e.confidence} confidence)`);
                if (e.evidence) {
                    console.log(`        Evidence: ${e.evidence.substring(0, 80)}...`);
                }
            });
        }
        
        if (profile.behaviorPatterns.overspend_triggers?.length > 0) {
            console.log('\n   💸 Overspend Triggers:');
            profile.behaviorPatterns.overspend_triggers.forEach(t => {
                console.log(`      • ${t.trigger}`);
                console.log(`        Frequency: ${t.frequency}, Impact: ${t.average_impact}`);
            });
        }
        
        console.log('\n5️⃣  SPENDING PATTERNS');
        console.log('-'.repeat(40));
        const cadence = profile.behaviorPatterns.spend_cadence?.value;
        if (cadence) {
            console.log(`   📅 Pattern: ${cadence.weekday_vs_weekend || 'Unknown'}`);
            console.log(`   💼 Weekday Total: ¥${cadence.weekday_total?.toFixed(2) || 'N/A'}`);
            console.log(`   🎉 Weekend Total: ¥${cadence.weekend_total?.toFixed(2) || 'N/A'}`);
            if (cadence.peak_hours?.length > 0) {
                console.log(`   ⏰ Peak Hours: ${cadence.peak_hours.map(h => `${h}:00`).join(', ')}`);
            }
        }
        
        console.log('\n6️⃣  RISK ASSESSMENT');
        console.log('-'.repeat(40));
        const healthScore = generator.calculateHealthScore(profile);
        const risks = generator.identifyRisks(profile);
        
        console.log(`   📊 Financial Health Score: ${healthScore}/100`);
        console.log(`   \n   ⚠️ Risk Factors:`);
        risks.forEach(risk => {
            console.log(`      • ${risk}`);
        });
        
        console.log('\n7️⃣  RECOMMENDATIONS');
        console.log('-'.repeat(40));
        const recommendations = generator.generateRecommendations(profile);
        recommendations.forEach((rec, i) => {
            console.log(`   ${i+1}. ${rec}`);
        });
        
        console.log('\n8️⃣  DATA QUALITY');
        console.log('-'.repeat(40));
        console.log(`   📈 90-Day Coverage: ${(profile.dataQuality.coverage_90d?.value * 100)?.toFixed(1)}%`);
        console.log(`   🎯 Income Confidence: ${(profile.dataQuality.income_confidence?.value * 100)?.toFixed(0)}%`);
        console.log(`   🤖 AI Analysis Notes:`);
        const notes = profile.llmInferences.confidence_notes?.value;
        if (notes) {
            // Word wrap the notes
            const words = notes.split(' ');
            let line = '      ';
            words.forEach(word => {
                if (line.length + word.length > 70) {
                    console.log(line);
                    line = '      ';
                }
                line += word + ' ';
            });
            if (line.trim()) console.log(line);
        }
        
        // Save detailed report
        const reportPath = path.join(__dirname, 'data/user-800028445-report.json');
        await generator.generateAndSave(userFile, reportPath, apiKey);
        
        console.log('\n' + '='.repeat(70));
        console.log('   ✅ Analysis Complete! Report saved to:', reportPath.split('/').pop());
        console.log('='.repeat(70) + '\n');
        
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error(error.stack);
    }
}

testSingleUser();