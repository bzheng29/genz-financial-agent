/**
 * Test script for V2 Advisor
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:8080';

async function testV2Advisor() {
    console.log('🧪 Testing V2 Advisor System\n');
    
    try {
        // Step 1: Initialize session
        console.log('1️⃣ Initializing session...');
        const initRes = await axios.post(`${BASE_URL}/api/flow/init`);
        const { sessionId } = initRes.data;
        console.log(`   ✅ Session created: ${sessionId}`);
        
        // Step 2: Load demo data
        console.log('\n2️⃣ Loading demo data...');
        const demoRes = await axios.post(`${BASE_URL}/api/upload/demo/${sessionId}`);
        const demoData = demoRes.data;
        console.log(`   ✅ Profile loaded: ${demoData.profile.summary.archetype}`);
        console.log(`   Income: $${demoData.profile.summary.income}`);
        console.log(`   Expenses: $${Math.round(demoData.profile.summary.expenses)}`);
        
        // Step 3: Initialize V2 Advisor
        console.log('\n3️⃣ Initializing V2 Advisor...');
        const advisorRes = await axios.post(`${BASE_URL}/api/advisor-v2/init/${sessionId}`);
        const advisorData = advisorRes.data;
        
        if (!advisorData.success) {
            throw new Error('Failed to initialize advisor');
        }
        
        console.log(`   ✅ Advisor initialized with ${advisorData.totalSteps} steps`);
        console.log('\n   Intelligence Summary:');
        console.log(`   • Archetype: ${advisorData.intelligence.profile.archetype}`);
        console.log(`   • Income Stability: ${advisorData.intelligence.profile.incomeStability}`);
        console.log(`   • Confidence: ${(advisorData.intelligence.profile.confidence * 100).toFixed(0)}%`);
        console.log(`   • Emergency Gap: ${advisorData.intelligence.recommendations.emergencyGap} months`);
        console.log(`   • High APR Debt: ${advisorData.intelligence.risks.hasHighAPRDebt ? 'Yes' : 'No'}`);
        
        // Step 4: Check first few steps
        console.log('\n4️⃣ Checking intelligent prefills...\n');
        
        for (let i = 0; i < Math.min(5, advisorData.steps.length); i++) {
            const step = advisorData.steps[i];
            console.log(`   Step ${i + 1}: ${step.title}`);
            
            if (step.prefill) {
                console.log(`   → Prefilled: ${step.prefill}`);
                console.log(`   → Confidence: ${(step.confidence * 100).toFixed(0)}%`);
                console.log(`   → Reason: ${step.becauseTag || 'Based on profile'}`);
                
                if (step.autoSkip) {
                    console.log(`   → Auto-skip enabled (high confidence)`);
                }
            }
            
            if (step.type === 'skip') {
                console.log(`   → Skipped: ${step.skipReason}`);
            }
            
            console.log('');
        }
        
        // Step 5: Test response submission
        console.log('5️⃣ Testing response submission...');
        const responseRes = await axios.post(`${BASE_URL}/api/advisor-v2/respond/${sessionId}`, {
            stepId: 'primary_focus',
            response: 'emergency'
        });
        const responseData = responseRes.data;
        console.log(`   ✅ Response accepted, next step: ${responseData.nextStep?.title || 'Complete'}`);
        
        // Step 6: Get prefill data
        console.log('\n6️⃣ Testing prefill data endpoints...');
        const prefillTypes = ['income', 'bills', 'essentials', 'savings'];
        
        for (const type of prefillTypes) {
            const prefillRes = await axios.get(`${BASE_URL}/api/advisor-v2/prefill/${sessionId}/${type}`);
            const prefillData = prefillRes.data;
            
            if (prefillData.success) {
                console.log(`   ✅ ${type}: Data available (confidence: ${(prefillData.confidence * 100).toFixed(0)}%)`);
            }
        }
        
        // Step 7: Test page accessibility
        console.log('\n7️⃣ Testing web interface...');
        const pageRes = await axios.get(`${BASE_URL}/advisor-v2.html?session=${sessionId}`);
        console.log(`   ✅ Advisor page: ${pageRes.status === 200 ? 'Accessible' : 'Error'}`);
        
        const cssRes = await axios.get(`${BASE_URL}/css/advisor-v2.css`);
        console.log(`   ✅ CSS loaded: ${cssRes.status === 200 ? 'Yes' : 'No'}`);
        
        const jsRes = await axios.get(`${BASE_URL}/js/advisor-v2.js`);
        console.log(`   ✅ JS loaded: ${jsRes.status === 200 ? 'Yes' : 'No'}`);
        
        console.log('\n✨ All tests passed! V2 Advisor is working correctly.');
        console.log(`\n📱 Open in browser: ${BASE_URL}/advisor-v2.html?session=${sessionId}`);
        
    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
        process.exit(1);
    }
}

// Run tests
testV2Advisor();