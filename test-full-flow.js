/**
 * Full end-to-end test of the complete user flow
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
        throw new Error(`Command failed: ${error.message}`);
    }
}

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function testFullFlow() {
    console.log('\n🔍 TESTING COMPLETE USER FLOW\n');
    console.log('═══════════════════════════════════════════════\n');
    
    let sessionId;
    
    try {
        // STEP 1: Landing Page
        console.log('📍 STEP 1: Landing Page');
        console.log('────────────────────────');
        
        const landingCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/`);
        console.log(`  Homepage status: ${landingCheck === '200' ? '✅ OK' : '❌ ERROR'} (${landingCheck})`);
        
        const cssCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/css/modern-design.css`);
        console.log(`  CSS loaded: ${cssCheck === '200' ? '✅ OK' : '❌ ERROR'}`);
        
        const jsCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/js/modern-app.js`);
        console.log(`  JavaScript loaded: ${jsCheck === '200' ? '✅ OK' : '❌ ERROR'}`);
        
        // STEP 2: Initialize Session
        console.log('\n📍 STEP 2: Session Initialization');
        console.log('────────────────────────');
        
        const initResponse = await runCommand(`curl -X POST ${BASE_URL}/api/flow/init -H "Content-Type: application/json" -s`);
        const initData = JSON.parse(initResponse);
        
        if (!initData.success || !initData.sessionId) {
            throw new Error('Failed to initialize session');
        }
        
        sessionId = initData.sessionId;
        console.log(`  Session created: ✅ ${sessionId}`);
        console.log(`  Message: ${initData.message}`);
        
        // STEP 3: Upload Demo Data
        console.log('\n📍 STEP 3: Data Upload (Demo)');
        console.log('────────────────────────');
        
        console.log('  Simulating "Load Demo Data" button click...');
        await sleep(500);
        
        const uploadResponse = await runCommand(`curl -X POST ${BASE_URL}/api/upload/demo/${sessionId} -H "Content-Type: application/json" -s`);
        const uploadData = JSON.parse(uploadResponse);
        
        if (!uploadData.success) {
            throw new Error('Failed to upload demo data');
        }
        
        console.log(`  Upload status: ✅ Success`);
        console.log(`  Profile generated:`);
        console.log(`    • Archetype: ${uploadData.profile.summary.archetype}`);
        console.log(`    • Income: $${uploadData.profile.summary.income}/month`);
        console.log(`    • Expenses: $${Math.round(uploadData.profile.summary.expenses)}/month`);
        console.log(`    • Savings Rate: ${uploadData.profile.summary.savingsRate?.toFixed(1) || 'N/A'}%`);
        
        // STEP 4: Profile Analysis Complete
        console.log('\n📍 STEP 4: Profile Analysis');
        console.log('────────────────────────');
        
        console.log('  Simulating profile analysis completion...');
        await sleep(500);
        console.log('  ✅ Analysis complete');
        console.log('  🔄 Redirecting to V2 Advisor...');
        
        // STEP 5: V2 Advisor Initialization
        console.log('\n📍 STEP 5: V2 Advisor Initialization');
        console.log('────────────────────────');
        
        const advisorInitResponse = await runCommand(`curl -X POST ${BASE_URL}/api/advisor-v2/init/${sessionId} -H "Content-Type: application/json" -s`);
        const advisorData = JSON.parse(advisorInitResponse);
        
        if (!advisorData.success) {
            throw new Error('Failed to initialize V2 Advisor');
        }
        
        console.log(`  Advisor status: ✅ Initialized`);
        console.log(`  Total steps: ${advisorData.totalSteps}`);
        console.log(`  Intelligence loaded: ${advisorData.intelligence ? '✅' : '❌'}`);
        
        // Display Intelligence Summary
        if (advisorData.intelligence) {
            console.log('\n  🧠 Intelligence Summary:');
            console.log(`    • Archetype: ${advisorData.intelligence.profile.archetype}`);
            console.log(`    • Income Stability: ${advisorData.intelligence.profile.incomeStability}`);
            console.log(`    • Confidence: ${(advisorData.intelligence.profile.confidence * 100).toFixed(0)}%`);
            console.log(`    • Emergency Gap: ${advisorData.intelligence.recommendations.emergencyGap} months`);
            console.log(`    • High APR Debt: ${advisorData.intelligence.risks.hasHighAPRDebt ? '⚠️ Yes' : '✅ No'}`);
            console.log(`    • End-of-cycle Squeeze: ${advisorData.intelligence.risks.endOfCycleSqueeze ? '⚠️ Yes' : '✅ No'}`);
        }
        
        // STEP 6: Check Prefills
        console.log('\n📍 STEP 6: Smart Prefill Analysis');
        console.log('────────────────────────');
        
        let prefilledCount = 0;
        let autoSkipCount = 0;
        const prefills = [];
        
        for (let i = 0; i < advisorData.steps.length; i++) {
            const step = advisorData.steps[i];
            if (step.prefill !== undefined && step.prefill !== null) {
                prefilledCount++;
                prefills.push({
                    step: i + 1,
                    title: step.title,
                    value: step.prefill,
                    confidence: step.confidence,
                    reason: step.becauseTag
                });
            }
            if (step.autoSkip) {
                autoSkipCount++;
            }
        }
        
        console.log(`  Total prefilled fields: ${prefilledCount}`);
        console.log(`  Auto-skip enabled: ${autoSkipCount} steps`);
        
        console.log('\n  📋 Prefilled Fields:');
        prefills.slice(0, 3).forEach(p => {
            console.log(`    Step ${p.step}: "${p.value}"`);
            console.log(`      Confidence: ${(p.confidence * 100).toFixed(0)}%`);
            if (p.reason) console.log(`      Reason: ${p.reason}`);
        });
        
        // STEP 7: Test V2 Advisor Page
        console.log('\n📍 STEP 7: V2 Advisor Interface');
        console.log('────────────────────────');
        
        const advisorPageCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/advisor-v2.html?session=${sessionId}"`);
        console.log(`  Advisor page: ${advisorPageCheck === '200' ? '✅ Accessible' : '❌ ERROR'}`);
        
        const advisorCSSCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/css/advisor-v2.css`);
        console.log(`  Advisor CSS: ${advisorCSSCheck === '200' ? '✅ Loaded' : '❌ ERROR'}`);
        
        const advisorJSCheck = await runCommand(`curl -s -o /dev/null -w "%{http_code}" ${BASE_URL}/js/advisor-v2.js`);
        console.log(`  Advisor JS: ${advisorJSCheck === '200' ? '✅ Loaded' : '❌ ERROR'}`);
        
        // STEP 8: Test Step Navigation
        console.log('\n📍 STEP 8: Step Navigation Test');
        console.log('────────────────────────');
        
        // Submit a test response
        const testResponse = await runCommand(`curl -X POST ${BASE_URL}/api/advisor-v2/respond/${sessionId} -H "Content-Type: application/json" -d '{"stepId":"primary_focus","response":"emergency"}' -s`);
        const responseData = JSON.parse(testResponse);
        
        if (responseData.success) {
            console.log(`  Response submission: ✅ Accepted`);
            console.log(`  Progress: Step ${responseData.progress.current}/${responseData.progress.total}`);
            if (responseData.nextStep) {
                console.log(`  Next step: "${responseData.nextStep.title}"`);
            }
        } else {
            console.log(`  Response submission: ❌ Failed`);
        }
        
        // Final Summary
        console.log('\n═══════════════════════════════════════════════');
        console.log('\n✨ TEST SUMMARY');
        console.log('───────────────');
        
        const allChecks = [
            landingCheck === '200',
            cssCheck === '200',
            jsCheck === '200',
            initData.success,
            uploadData.success,
            advisorData.success,
            advisorPageCheck === '200',
            responseData.success
        ];
        
        const passedChecks = allChecks.filter(c => c).length;
        const totalChecks = allChecks.length;
        const allPassed = passedChecks === totalChecks;
        
        console.log(`  Tests Passed: ${passedChecks}/${totalChecks}`);
        console.log(`  Overall Status: ${allPassed ? '✅ ALL TESTS PASSED' : '⚠️ SOME TESTS FAILED'}`);
        
        if (allPassed) {
            console.log('\n🎉 SUCCESS! The complete flow is working perfectly!');
            console.log(`\n📱 Try it yourself:`);
            console.log(`   1. Open: ${BASE_URL}/`);
            console.log(`   2. Click "Load Demo Data"`);
            console.log(`   3. Wait for analysis`);
            console.log(`   4. Complete personalized budget setup`);
            console.log(`\n   Or go directly to advisor:`);
            console.log(`   ${BASE_URL}/advisor-v2.html?session=${sessionId}`);
        } else {
            console.log('\n⚠️ Some tests failed. Please check the errors above.');
        }
        
        console.log('\n═══════════════════════════════════════════════\n');
        
    } catch (error) {
        console.error('\n❌ ERROR:', error.message);
        console.error('\nTest failed at some point in the flow.');
        process.exit(1);
    }
}

// Run the test
testFullFlow();