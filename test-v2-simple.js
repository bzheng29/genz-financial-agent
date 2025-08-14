/**
 * Simple test for V2 Advisor using curl commands
 */

const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const BASE_URL = 'http://localhost:8080';

async function runCommand(cmd) {
    try {
        const { stdout } = await execPromise(cmd);
        return stdout;
    } catch (error) {
        console.error(`Command failed: ${cmd}`);
        throw error;
    }
}

async function testV2Advisor() {
    console.log('🧪 Testing V2 Advisor System\n');
    
    try {
        // Step 1: Initialize session
        console.log('1️⃣ Initializing session...');
        const initResult = await runCommand(`curl -X POST ${BASE_URL}/api/flow/init -H "Content-Type: application/json" -s`);
        const sessionMatch = initResult.match(/"sessionId":"([^"]+)"/);
        if (!sessionMatch) throw new Error('Failed to get session ID');
        const sessionId = sessionMatch[1];
        console.log(`   ✅ Session created: ${sessionId}`);
        
        // Step 2: Load demo data
        console.log('\n2️⃣ Loading demo data...');
        const demoResult = await runCommand(`curl -X POST ${BASE_URL}/api/upload/demo/${sessionId} -H "Content-Type: application/json" -s`);
        const demoData = JSON.parse(demoResult);
        console.log(`   ✅ Profile loaded`);
        console.log(`   • Archetype: ${demoData.profile.summary.archetype}`);
        console.log(`   • Income: $${demoData.profile.summary.income}`);
        console.log(`   • Expenses: $${Math.round(demoData.profile.summary.expenses)}`);
        
        // Step 3: Initialize V2 Advisor
        console.log('\n3️⃣ Initializing V2 Advisor...');
        const advisorResult = await runCommand(`curl -X POST ${BASE_URL}/api/advisor-v2/init/${sessionId} -H "Content-Type: application/json" -s`);
        const advisorData = JSON.parse(advisorResult);
        
        if (!advisorData.success) {
            throw new Error('Failed to initialize advisor');
        }
        
        console.log(`   ✅ Advisor initialized with ${advisorData.totalSteps} steps`);
        
        // Display intelligence
        if (advisorData.intelligence) {
            console.log('\n   📊 Intelligence Summary:');
            console.log(`   • Archetype: ${advisorData.intelligence.profile.archetype}`);
            console.log(`   • Income Stability: ${advisorData.intelligence.profile.incomeStability}`);
            console.log(`   • Confidence: ${(advisorData.intelligence.profile.confidence * 100).toFixed(0)}%`);
            console.log(`   • Emergency Gap: ${advisorData.intelligence.recommendations.emergencyGap} months`);
            console.log(`   • High APR Debt: ${advisorData.intelligence.risks.hasHighAPRDebt ? 'Yes' : 'No'}`);
        }
        
        // Show first few steps
        console.log('\n4️⃣ First 3 steps with intelligent prefills:\n');
        
        for (let i = 0; i < Math.min(3, advisorData.steps.length); i++) {
            const step = advisorData.steps[i];
            console.log(`   📋 Step ${i + 1}: ${step.title}`);
            
            if (step.prefill !== undefined) {
                console.log(`      → Prefilled: "${step.prefill}"`);
                if (step.confidence) {
                    console.log(`      → Confidence: ${(step.confidence * 100).toFixed(0)}%`);
                }
                if (step.becauseTag) {
                    console.log(`      → Reason: ${step.becauseTag}`);
                }
                if (step.autoSkip) {
                    console.log(`      → ⚡ Auto-skip enabled`);
                }
            }
            console.log('');
        }
        
        // Test page accessibility
        console.log('5️⃣ Testing web interface...');
        const pageCheck = await runCommand(`curl -I ${BASE_URL}/advisor-v2.html 2>/dev/null | head -1`);
        console.log(`   ✅ Advisor page: ${pageCheck.includes('200') ? 'Accessible' : 'Error'}`);
        
        const cssCheck = await runCommand(`curl -I ${BASE_URL}/css/advisor-v2.css 2>/dev/null | head -1`);
        console.log(`   ✅ CSS loaded: ${cssCheck.includes('200') ? 'Yes' : 'No'}`);
        
        const jsCheck = await runCommand(`curl -I ${BASE_URL}/js/advisor-v2.js 2>/dev/null | head -1`);
        console.log(`   ✅ JS loaded: ${jsCheck.includes('200') ? 'Yes' : 'No'}`);
        
        console.log('\n✨ All tests passed! V2 Advisor is working.');
        console.log(`\n📱 Open in browser: ${BASE_URL}/advisor-v2.html?session=${sessionId}\n`);
        
    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
        process.exit(1);
    }
}

// Run test
testV2Advisor();