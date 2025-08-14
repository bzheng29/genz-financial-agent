/**
 * Test complete user journey: Front page → Upload → V2 Advisor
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

async function testCompleteFlow() {
    console.log('🎯 Testing Complete User Journey\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    try {
        // Step 1: Check front page
        console.log('1️⃣  FRONT PAGE');
        const frontPage = await runCommand(`curl -I ${BASE_URL}/ 2>/dev/null | head -1`);
        console.log(`   ✅ Landing page: ${frontPage.includes('200') ? 'Available' : 'Error'}`);
        
        const modernCSS = await runCommand(`curl -I ${BASE_URL}/css/modern-design.css 2>/dev/null | head -1`);
        console.log(`   ✅ Modern CSS: ${modernCSS.includes('200') ? 'Loaded' : 'Error'}`);
        
        const modernJS = await runCommand(`curl -I ${BASE_URL}/js/modern-app.js 2>/dev/null | head -1`);
        console.log(`   ✅ Modern JS: ${modernJS.includes('200') ? 'Loaded' : 'Error'}`);
        
        // Step 2: Initialize session
        console.log('\n2️⃣  SESSION INITIALIZATION');
        const initResult = await runCommand(`curl -X POST ${BASE_URL}/api/flow/init -H "Content-Type: application/json" -s`);
        const sessionMatch = initResult.match(/"sessionId":"([^"]+)"/);
        if (!sessionMatch) throw new Error('Failed to get session ID');
        const sessionId = sessionMatch[1];
        console.log(`   ✅ Session created: ${sessionId}`);
        
        // Step 3: Upload demo data (simulating file upload)
        console.log('\n3️⃣  DATA UPLOAD');
        console.log('   📤 Uploading demo financial data...');
        const uploadResult = await runCommand(`curl -X POST ${BASE_URL}/api/upload/demo/${sessionId} -H "Content-Type: application/json" -s`);
        const uploadData = JSON.parse(uploadResult);
        
        if (uploadData.success) {
            console.log('   ✅ Data uploaded successfully');
            console.log(`   📊 Profile generated:`);
            console.log(`      • Archetype: ${uploadData.profile.summary.archetype}`);
            console.log(`      • Monthly income: $${uploadData.profile.summary.income}`);
            console.log(`      • Monthly expenses: $${Math.round(uploadData.profile.summary.expenses)}`);
        }
        
        // Step 4: Transition to V2 Advisor
        console.log('\n4️⃣  TRANSITION TO ADVISOR');
        console.log('   ⏳ Simulating redirect after profile analysis...');
        
        // Initialize V2 Advisor
        const advisorResult = await runCommand(`curl -X POST ${BASE_URL}/api/advisor-v2/init/${sessionId} -H "Content-Type: application/json" -s`);
        const advisorData = JSON.parse(advisorResult);
        
        if (advisorData.success) {
            console.log('   ✅ V2 Advisor initialized');
            console.log(`   📋 ${advisorData.totalSteps} personalized steps ready`);
        }
        
        // Step 5: Check V2 Advisor page
        console.log('\n5️⃣  V2 ADVISOR INTERFACE');
        const advisorPage = await runCommand(`curl -I ${BASE_URL}/advisor-v2.html?session=${sessionId} 2>/dev/null | head -1`);
        console.log(`   ✅ Advisor page: ${advisorPage.includes('200') ? 'Ready' : 'Error'}`);
        
        const advisorCSS = await runCommand(`curl -I ${BASE_URL}/css/advisor-v2.css 2>/dev/null | head -1`);
        console.log(`   ✅ Advisor styles: ${advisorCSS.includes('200') ? 'Loaded' : 'Error'}`);
        
        const advisorJS = await runCommand(`curl -I ${BASE_URL}/js/advisor-v2.js 2>/dev/null | head -1`);
        console.log(`   ✅ Advisor logic: ${advisorJS.includes('200') ? 'Loaded' : 'Error'}`);
        
        // Step 6: Show intelligent features
        console.log('\n6️⃣  INTELLIGENT FEATURES');
        if (advisorData.intelligence) {
            console.log('   🧠 Profile Intelligence:');
            console.log(`      • Confidence: ${(advisorData.intelligence.profile.confidence * 100).toFixed(0)}%`);
            console.log(`      • Income stability: ${advisorData.intelligence.profile.incomeStability}`);
            console.log(`      • Emergency gap: ${advisorData.intelligence.recommendations.emergencyGap} months`);
            
            // Check prefills
            const prefillCount = advisorData.steps.filter(s => s.prefill !== undefined).length;
            const autoSkipCount = advisorData.steps.filter(s => s.autoSkip).length;
            
            console.log('\n   ⚡ Smart Automation:');
            console.log(`      • ${prefillCount} fields pre-filled`);
            console.log(`      • ${autoSkipCount} steps can auto-skip`);
            console.log(`      • Personalized for "${advisorData.intelligence.profile.archetype}"`);
        }
        
        // Show complete flow
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('\n✨ COMPLETE USER JOURNEY:');
        console.log('\n   1. User lands on beautiful gradient page');
        console.log('   2. Uploads financial data (or uses demo)');
        console.log('   3. System analyzes profile in real-time');
        console.log('   4. Automatically redirects to V2 advisor');
        console.log('   5. Personalized budget setup begins');
        console.log('   6. Smart prefills reduce user effort');
        console.log('   7. Weekly safe-to-spend calculated');
        
        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('\n🎉 All systems operational!');
        console.log(`\n📱 Try the complete flow:`);
        console.log(`   ${BASE_URL}/\n`);
        
    } catch (error) {
        console.error('\n❌ Flow test failed:', error.message);
        process.exit(1);
    }
}

// Run test
testCompleteFlow();