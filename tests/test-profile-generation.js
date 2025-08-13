require('dotenv').config();
const ProfileGenerator = require('../src/profile-generator');
const path = require('path');
const fs = require('fs');

async function testProfileGeneration() {
    console.log('='.repeat(60));
    console.log('FINANCIAL PROFILE GENERATION TEST');
    console.log('='.repeat(60));
    
    const apiKey = process.env.GEMINI_API_KEY;
    const generator = new ProfileGenerator(apiKey);
    
    const sampleFile = path.join(__dirname, '../data/samples/800028445.json');
    const outputPath = path.join(__dirname, '../data/profile-output.json');
    
    try {
        console.log('\n1. Testing with single user file...');
        console.log('-'.repeat(40));
        
        const profile = await generator.generateProfile(sampleFile);
        
        console.log('\n2. Profile Summary:');
        console.log('-'.repeat(40));
        
        const summary = generator.generateSummaryReport(profile);
        console.log(JSON.stringify(summary, null, 2));
        
        console.log('\n3. Detailed Profile Sections:');
        console.log('-'.repeat(40));
        
        console.log('\nIdentity & Locale:');
        console.log(`- Currency: ${profile.identityLocale.currency.value}`);
        console.log(`- Country/Region: ${profile.identityLocale.country_region.value}`);
        console.log(`- Student Status: ${profile.identityLocale.student_status?.value || 'Unknown'}`);
        console.log(`- Living Situation: ${profile.identityLocale.living_situation?.value || 'Unknown'}`);
        console.log(`- Pay Cycle: ${profile.identityLocale.pay_cycle?.value || 'Unknown'}`);
        
        console.log('\nCashflow Vitals:');
        console.log(`- Net Income (avg): ¥${profile.cashflowVitals.net_income_avg?.value?.toFixed(2) || 'N/A'}`);
        console.log(`- Income Stability: ${profile.cashflowVitals.income_stability?.value || 'Unknown'}`);
        console.log(`- Fixed Costs: ¥${profile.cashflowVitals.fixed_costs_monthly?.value?.toFixed(2) || 'N/A'}`);
        console.log(`- Discretionary: ¥${profile.cashflowVitals.discretionary_baseline?.value?.toFixed(2) || 'N/A'}`);
        console.log(`- Savings Rate: ${(profile.cashflowVitals.savings_rate_current?.value * 100)?.toFixed(1) || 'N/A'}%`);
        console.log(`- Emergency Fund: ${profile.cashflowVitals.emergency_fund_months?.value?.toFixed(1) || 'N/A'} months`);
        
        console.log('\nBehavior Patterns:');
        console.log(`- Spend Cadence: ${JSON.stringify(profile.behaviorPatterns.spend_cadence?.value)}`);
        console.log(`- Top Merchants (first 3):`);
        profile.behaviorPatterns.top_merchants?.slice(0, 3).forEach(m => {
            console.log(`  * ${m.merchant} (${m.category}): ¥${m.total_spend.toFixed(2)}`);
        });
        
        if (apiKey) {
            console.log('\nLLM Behavioral Inferences:');
            console.log(`- Spending Archetype: ${profile.llmInferences.spending_archetype?.value || 'Unknown'}`);
            console.log(`- Budget Style: ${profile.llmInferences.budget_adherence_style?.value || 'Unknown'}`);
            console.log(`- End-of-cycle Squeeze: ${profile.llmInferences.end_of_cycle_squeeze?.value || 'Unknown'}`);
            console.log(`- Subscription Bloat Score: ${profile.llmInferences.subscription_bloat_score?.value || 'N/A'}`);
            console.log(`- Merchant Dependency: ${profile.llmInferences.merchant_dependency_index?.value || 'N/A'}`);
            
            if (profile.llmInferences.temptation_windows?.length > 0) {
                console.log(`- Temptation Windows:`);
                profile.llmInferences.temptation_windows.forEach(w => {
                    console.log(`  * ${w.time_period}: ${w.risk_level} risk (${w.typical_category})`);
                });
            }
            
            if (profile.llmInferences.life_event_flags?.length > 0) {
                console.log(`- Life Events Detected:`);
                profile.llmInferences.life_event_flags.forEach(e => {
                    console.log(`  * ${e.event} (${e.confidence} confidence)`);
                });
            }
        }
        
        console.log('\nData Quality:');
        console.log(`- 90-day Coverage: ${(profile.dataQuality.coverage_90d?.value * 100)?.toFixed(1)}%`);
        console.log(`- Income Confidence: ${profile.dataQuality.income_confidence?.value || 'N/A'}`);
        console.log(`- Last Refresh: ${profile.dataQuality.last_refresh?.value}`);
        
        console.log('\n4. Saving full profile to file...');
        console.log('-'.repeat(40));
        await generator.generateAndSave(sampleFile, outputPath, apiKey);
        
        console.log('\n5. Testing with full directory (all users)...');
        console.log('-'.repeat(40));
        const dirPath = path.join(__dirname, '../data/samples');
        const dirOutputPath = path.join(__dirname, '../data/all-users-profile.json');
        
        const dirProfile = await generator.generateProfile(dirPath);
        const dirStats = {
            total_income: dirProfile.cashflowVitals.net_income_avg?.value,
            total_expenses: (dirProfile.cashflowVitals.fixed_costs_monthly?.value || 0) + 
                           (dirProfile.cashflowVitals.discretionary_baseline?.value || 0),
            avg_savings_rate: dirProfile.cashflowVitals.savings_rate_current?.value
        };
        
        console.log('\nAggregate Statistics (All Users):');
        console.log(`- Average Monthly Income: ¥${dirStats.total_income?.toFixed(2) || 'N/A'}`);
        console.log(`- Average Monthly Expenses: ¥${dirStats.total_expenses?.toFixed(2) || 'N/A'}`);
        console.log(`- Average Savings Rate: ${(dirStats.avg_savings_rate * 100)?.toFixed(1) || 'N/A'}%`);
        
        await generator.generateAndSave(dirPath, dirOutputPath, apiKey);
        
        console.log('\n' + '='.repeat(60));
        console.log('PROFILE GENERATION TEST COMPLETED SUCCESSFULLY!');
        console.log('='.repeat(60));
        
    } catch (error) {
        console.error('\nTest failed:', error.message);
        console.error(error.stack);
    }
}

testProfileGeneration();