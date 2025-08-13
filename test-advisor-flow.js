const http = require('http');

async function testAdvisorFlow() {
    console.log('🧪 Testing Advisor-Style Budget Flow\n');
    console.log('=' .repeat(50));
    
    // Step 1: Initialize session
    console.log('\n1️⃣  Creating session...');
    const sessionId = await initSession();
    if (!sessionId) {
        console.log('   ❌ Failed to create session');
        return;
    }
    console.log(`   ✅ Session: ${sessionId}`);
    
    // Step 2: Load demo data for profile
    console.log('\n2️⃣  Loading demo data for profile...');
    const demoResult = await loadDemoData(sessionId);
    if (demoResult) {
        console.log('   ✅ Demo data loaded');
    } else {
        console.log('   ❌ Failed to load demo data');
        return;
    }
    
    // Step 3: Test advisor flow states
    console.log('\n3️⃣  Testing Advisor Flow States...');
    
    // Get initial state (S0 - Welcome)
    let state = await getAdvisorState(sessionId);
    if (state && state.data) {
        console.log(`   ✅ S0 Welcome: "${state.data.title}"`);
        
        // Process through states
        const responses = {
            'S0': { action: 'continue' },
            'S1': { choice: 'emergency_fund' },
            'S2': { choice: 'monthly' },
            'S3': { amount: 5000 },
            'S4': { answer: 'yes', amount: 1500 },
            'S5': { groceries: 800, transit_pass: false },
            'S6': { has_debts: false },
            'S7': { selected: [], amounts: {} },
            'S8': { savings_floor: 500, top_goal: 'emergency' },
            'S9': { 
                strictness: 'standard',
                dnd_hours: { start: '22:00', end: '08:00' },
                speed_bumps: true,
                checkin_time: { day: 'Sunday', time: '19:00' }
            }
        };
        
        // Process each state
        let currentState = 'S0';
        while (currentState !== 'S10') {
            const response = responses[currentState];
            if (response) {
                const result = await submitResponse(sessionId, currentState, response);
                if (result && result.nextState) {
                    currentState = result.nextState;
                    if (result.data) {
                        console.log(`   ✅ ${currentState}: "${result.data.title || 'OK'}"`);
                    }
                } else {
                    console.log(`   ❌ Failed to process ${currentState}`);
                    break;
                }
            } else {
                currentState = 'S10'; // Skip to review
            }
        }
    } else {
        console.log('   ❌ Failed to get initial state');
    }
    
    console.log('\n' + '=' .repeat(50));
    console.log('✨ Advisor flow test completed!');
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
                // Wait for processing
                setTimeout(() => {
                    resolve(res.statusCode === 200);
                }, 15000); // Wait 15 seconds for LLM
            });
        });
        
        req.on('error', () => resolve(false));
        req.end();
    });
}

function getAdvisorState(sessionId) {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/advisor-flow/${sessionId}/state`,
            method: 'GET'
        };
        
        http.get(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result);
                } catch (e) {
                    console.error('     Error parsing state:', e.message);
                    resolve(null);
                }
            });
        }).on('error', () => resolve(null));
    });
}

function submitResponse(sessionId, state, response) {
    return new Promise((resolve) => {
        const postData = JSON.stringify({ state, response });
        
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/advisor-flow/${sessionId}/response`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': postData.length
            }
        };
        
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result);
                } catch (e) {
                    resolve(null);
                }
            });
        });
        
        req.on('error', () => resolve(null));
        req.write(postData);
        req.end();
    });
}

// Run test
testAdvisorFlow().catch(console.error);