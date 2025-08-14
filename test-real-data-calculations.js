/**
 * Test Advisor V2 calculations with real sample user data
 */

const fs = require('fs');
const path = require('path');
const ProfileGenerator = require('./src/profile-generator');
const AdvisorEngineV2 = require('./src/advisor-engine-v2');
const ProfileAdapter = require('./src/profile-adapter');

// Initialize LLM analyzer
const apiKey = process.env.GEMINI_API_KEY;
const profileGen = new ProfileGenerator(apiKey);

console.log('=== TESTING ADVISOR V2 WITH REAL SAMPLE DATA ===\n');

// Function to test a single user
async function testUser(filename) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`TESTING USER: ${filename}`);
    console.log('='.repeat(60));
    
    try {
        // Load raw transaction data
        const transactions = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'data/samples', filename), 'utf8')
        );
        
        console.log(`\n📊 Raw data loaded: ${transactions.length} transactions`);
        
        // Wrap in expected format
        const rawData = { transactions };
        
        // Generate profile using ProfileGenerator
        console.log('\n🔄 Generating financial profile...');
        const profile = await profileGen.generateProfile(rawData);
        
        if (!profile) {
            console.log('❌ Failed to generate profile');
            return;
        }
        
        console.log('✅ Profile generated successfully');
        
        // Adapt profile for Advisor V2
        const adapter = new ProfileAdapter(profile);
        const adaptedProfile = adapter.getAdaptedProfile();
        
        // Display profile summary
        console.log('\n📋 PROFILE SUMMARY:');
        console.log(`- Archetype: ${adaptedProfile.archetype}`);
        console.log(`- Monthly Income: ¥${adaptedProfile.netIncome.value}`);
        console.log(`- Income Confidence: ${(adaptedProfile.netIncome.confidence * 100).toFixed(0)}%`);
        console.log(`- Fixed Bills Count: ${adaptedProfile.fixedBills?.length || 0}`);
        console.log(`- Has High APR Debt: ${adaptedProfile.hasHighAPRDebt ? 'Yes' : 'No'}`);
        console.log(`- End of Cycle Squeeze: ${adaptedProfile.endOfCycleSqueeze ? 'Yes' : 'No'}`);
        
        // Create advisor engine
        const engine = new AdvisorEngineV2(adaptedProfile);
        
        // Simulate typical user responses based on profile
        const simulatedResponses = {
            primaryFocus: adaptedProfile.hasHighAPRDebt ? 'debt' : 
                         adaptedProfile.emergencyGap > 0 ? 'emergency' : 'squeeze',
            
            // Use detected income
            income: adaptedProfile.netIncome.value,
            
            // Use detected bills
            bills: adaptedProfile.fixedBills.reduce((acc, bill) => {
                acc[bill.name.toLowerCase().replace(/\s+/g, '')] = bill.amount;
                return acc;
            }, {}),
            
            // Essential expenses (from baseline)
            essentials: {
                groceries: adaptedProfile.essentialBaseline?.groceries?.value || 800,
                transport: adaptedProfile.essentialBaseline?.transport?.value || 300
            },
            
            // Savings based on income level
            savings: Math.round(adaptedProfile.netIncome.value * 
                    (adaptedProfile.netIncome.value > 10000 ? 0.20 : 
                     adaptedProfile.netIncome.value > 5000 ? 0.10 : 0.05)),
            
            // Debt payments if any
            debts: adaptedProfile.debtPayments?.reduce((acc, debt) => {
                acc[debt.name.toLowerCase().replace(/\s+/g, '')] = debt.minimum || debt.amount || 0;
                return acc;
            }, {}) || {},
            
            // Select some irregular expenses
            irregulars: ['gifts', 'medical'],
            
            // Guardrail settings
            strictness: adaptedProfile.adherenceStyle === 'strict' ? 'strict' : 
                       adaptedProfile.adherenceStyle === 'variable' ? 'balanced' : 'relaxed'
        };
        
        // Update engine state with responses
        engine.state.responses = simulatedResponses;
        
        console.log('\n💰 SIMULATED USER INPUTS:');
        console.log(`- Savings Goal: ¥${simulatedResponses.savings}/month`);
        console.log(`- Bills Total: ¥${Object.values(simulatedResponses.bills).reduce((a,b) => a+b, 0)}`);
        console.log(`- Essentials Total: ¥${Object.values(simulatedResponses.essentials).reduce((a,b) => a+b, 0)}`);
        console.log(`- Debt Payments: ¥${Object.values(simulatedResponses.debts).reduce((a,b) => a+b, 0)}`);
        
        // Calculate smart allocation
        console.log('\n🧮 CALCULATING BUDGET ALLOCATION...');
        const allocation = engine.calculateSmartAllocation();
        
        console.log('\n📊 BUDGET CALCULATION RESULTS:');
        console.log(`├─ Income:         ¥${allocation.income.toLocaleString()}`);
        console.log(`├─ Savings:        ¥${allocation.savings.toLocaleString()} (${((allocation.savings/allocation.income)*100).toFixed(1)}%)`);
        console.log(`├─ Essentials:     ¥${allocation.essentials.toLocaleString()} (${((allocation.essentials/allocation.income)*100).toFixed(1)}%)`);
        console.log(`├─ Sinking Funds:  ¥${allocation.sinking.toLocaleString()} (${((allocation.sinking/allocation.income)*100).toFixed(1)}%)`);
        console.log(`├─ Debt Minimum:   ¥${allocation.debtMin.toLocaleString()} (${((allocation.debtMin/allocation.income)*100).toFixed(1)}%)`);
        console.log(`├─ Monthly Wants:  ¥${allocation.monthlyWants.toLocaleString()} (${((allocation.monthlyWants/allocation.income)*100).toFixed(1)}%)`);
        console.log(`└─ Weekly Wants:   ¥${allocation.weeklyWants.toLocaleString()}`);
        
        // Verification
        const totalAllocated = allocation.savings + allocation.essentials + 
                              allocation.sinking + allocation.debtMin + allocation.monthlyWants;
        
        console.log('\n✅ VERIFICATION:');
        console.log(`- Total Allocated: ¥${totalAllocated.toLocaleString()}`);
        console.log(`- Income:          ¥${allocation.income.toLocaleString()}`);
        console.log(`- Difference:      ¥${(allocation.income - totalAllocated).toLocaleString()}`);
        
        if (Math.abs(allocation.income - totalAllocated) > 1) {
            console.log('⚠️  WARNING: Allocation doesn\'t match income!');
        } else {
            console.log('✅ Budget balances correctly!');
        }
        
        // Weekly distribution
        console.log('\n📅 WEEKLY DISTRIBUTION:');
        if (allocation.frontLoad) {
            console.log('   (Front-loaded due to end-of-cycle squeeze)');
        }
        allocation.weeklyDistribution.forEach((amount, i) => {
            const bar = '█'.repeat(Math.round(amount / allocation.weeklyWants * 20));
            console.log(`   Week ${i + 1}: ¥${amount.toString().padEnd(6)} ${bar}`);
        });
        
        // Want categories
        console.log('\n🛍️  WANT CATEGORIES:');
        allocation.wantCategories.forEach(cat => {
            const percentage = ((cat.amount / allocation.monthlyWants) * 100).toFixed(0);
            console.log(`   ${cat.label.padEnd(15)} ¥${cat.amount.toString().padEnd(6)} (${percentage}%)${cat.adjustment ? ' ⚠️ ' + cat.reason : ''}`);
        });
        
        // Budget health analysis
        console.log('\n💊 BUDGET HEALTH ANALYSIS:');
        const wantsRatio = allocation.monthlyWants / allocation.income;
        const savingsRatio = allocation.savings / allocation.income;
        const essentialsRatio = (allocation.essentials + allocation.sinking + allocation.debtMin) / allocation.income;
        
        if (wantsRatio < 0.1) {
            console.log('   ⚠️  Very tight wants budget (<10%) - may be hard to maintain');
        } else if (wantsRatio < 0.2) {
            console.log('   ⚡ Lean wants budget (10-20%) - requires discipline');
        } else if (wantsRatio < 0.3) {
            console.log('   ✅ Healthy wants budget (20-30%)');
        } else {
            console.log('   🎉 Generous wants budget (>30%)');
        }
        
        if (savingsRatio < 0.05) {
            console.log('   ⚠️  Low savings rate (<5%)');
        } else if (savingsRatio < 0.10) {
            console.log('   📊 Moderate savings rate (5-10%)');
        } else if (savingsRatio < 0.20) {
            console.log('   ✅ Good savings rate (10-20%)');
        } else {
            console.log('   🌟 Excellent savings rate (>20%)');
        }
        
        if (essentialsRatio > 0.7) {
            console.log('   ⚠️  High essential costs (>70%) - limited flexibility');
        } else if (essentialsRatio > 0.5) {
            console.log('   📊 Moderate essential costs (50-70%)');
        } else {
            console.log('   ✅ Low essential costs (<50%) - good flexibility');
        }
        
        return {
            filename,
            income: allocation.income,
            allocation,
            balanced: Math.abs(allocation.income - totalAllocated) <= 1
        };
        
    } catch (error) {
        console.error(`\n❌ Error testing ${filename}:`, error.message);
        return { filename, error: error.message };
    }
}

// Main test function
async function runTests() {
    // Get first 3 sample files for testing
    const sampleFiles = fs.readdirSync(path.join(__dirname, 'data/samples'))
        .filter(f => f.endsWith('.json'))
        .slice(0, 3);  // Test first 3 users
    
    console.log(`Found ${sampleFiles.length} sample files to test\n`);
    
    const results = [];
    
    for (const file of sampleFiles) {
        const result = await testUser(file);
        results.push(result);
        
        // Add delay between tests to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('TEST SUMMARY');
    console.log('='.repeat(60));
    
    const successful = results.filter(r => !r.error);
    const balanced = results.filter(r => r.balanced);
    
    console.log(`\n📊 Results:`);
    console.log(`   Total tested: ${results.length}`);
    console.log(`   Successful: ${successful.length}`);
    console.log(`   Balanced correctly: ${balanced.length}`);
    console.log(`   Errors: ${results.length - successful.length}`);
    
    if (successful.length > 0) {
        const avgIncome = successful.reduce((sum, r) => sum + r.income, 0) / successful.length;
        const avgWants = successful.reduce((sum, r) => sum + r.allocation.monthlyWants, 0) / successful.length;
        const avgSavings = successful.reduce((sum, r) => sum + r.allocation.savings, 0) / successful.length;
        
        console.log(`\n📈 Averages across successful tests:`);
        console.log(`   Avg Income: ¥${Math.round(avgIncome).toLocaleString()}`);
        console.log(`   Avg Wants: ¥${Math.round(avgWants).toLocaleString()} (${((avgWants/avgIncome)*100).toFixed(1)}%)`);
        console.log(`   Avg Savings: ¥${Math.round(avgSavings).toLocaleString()} (${((avgSavings/avgIncome)*100).toFixed(1)}%)`);
    }
    
    // Show any errors
    const errors = results.filter(r => r.error);
    if (errors.length > 0) {
        console.log('\n❌ Errors encountered:');
        errors.forEach(e => {
            console.log(`   ${e.filename}: ${e.error}`);
        });
    }
}

// Run the tests
runTests().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});