const http = require('http');

async function testEnhancedFlow() {
    console.log('🧪 Testing Enhanced Budget Flow\n');
    console.log('=' .repeat(50));
    
    // Step 1: Initialize session
    console.log('\n1️⃣  Creating session...');
    const sessionId = await initSession();
    if (!sessionId) {
        console.log('   ❌ Failed to create session');
        return;
    }
    console.log(`   ✅ Session: ${sessionId}`);
    
    // Step 2: Load demo data
    console.log('\n2️⃣  Loading demo data...');
    const demoResult = await loadDemoData(sessionId);
    if (demoResult) {
        console.log('   ✅ Demo data loaded');
    } else {
        console.log('   ❌ Failed to load demo data');
        return;
    }
    
    // Step 3: Test enhanced flow steps
    const steps = [
        'profile-review',
        'missing-info',
        'recurring-bills',
        'wants-needs',
        'financial-goals',
        'budget-preview',
        'recommendations'
    ];
    
    console.log('\n3️⃣  Testing Enhanced Flow Steps...');
    for (const step of steps) {
        const stepData = await getEnhancedStep(sessionId, step);
        if (stepData) {
            console.log(`   ✅ ${step}: ${stepData.title || 'OK'}`);
        } else {
            console.log(`   ❌ ${step}: Failed`);
        }
    }
    
    console.log('\n' + '=' .repeat(50));
    console.log('✨ Enhanced flow test completed!');
}

function initSession() {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: '/api/flow/init',
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        };
        
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result.success ? result.sessionId : null);
                } catch (e) {
                    resolve(null);
                }
            });
        });
        
        req.on('error', () => resolve(null));
        req.end();
    });
}

function loadDemoData(sessionId) {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/upload/demo/${sessionId}`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Socket-ID': 'test'
            }
        };
        
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                // Wait for processing to complete
                setTimeout(() => {
                    resolve(res.statusCode === 200);
                }, 15000); // Wait 15 seconds for LLM processing
            });
        });
        
        req.on('error', () => resolve(false));
        req.end();
    });
}

function getEnhancedStep(sessionId, stepId) {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/enhanced-flow/${sessionId}/step/${stepId}`,
            method: 'GET'
        };
        
        http.get(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result.success ? result.step : null);
                } catch (e) {
                    console.error(`     Error parsing ${stepId}:`, e.message);
                    resolve(null);
                }
            });
        }).on('error', () => resolve(null));
    });
}

// Run test
testEnhancedFlow().catch(console.error);