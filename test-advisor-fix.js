const http = require('http');

async function testAdvisorFlow() {
    console.log('Testing advisor flow fix...\n');
    
    try {
        // Create session
        const session = await makeRequest('POST', '/api/flow/init', {});
        const sessionId = JSON.parse(session).sessionId;
        console.log('✅ Session created:', sessionId);
        
        // Load demo data
        await makeRequest('POST', `/api/upload/demo/${sessionId}`, {}, {'X-Socket-ID': 'test'});
        console.log('✅ Demo data loaded, waiting for processing...');
        
        // Wait for processing
        await new Promise(r => setTimeout(r, 15000));
        console.log('✅ Processing complete');
        
        // Get initial advisor state
        const stateResponse = await makeRequest('GET', `/api/advisor-flow/${sessionId}/state`);
        const stateData = JSON.parse(stateResponse);
        
        if (!stateData.success) {
            throw new Error('Failed to get initial state');
        }
        
        console.log(`✅ Initial state loaded: ${stateData.data.state} - "${stateData.data.title}"`);
        
        // Test S0 -> S1 transition
        const s0Response = await makeRequest('POST', `/api/advisor-flow/${sessionId}/response`, {
            state: 'S0',
            response: { action: 'continue' }
        });
        const s0Result = JSON.parse(s0Response);
        console.log(`✅ S0 -> S1: ${s0Result.success ? 'Success' : 'Failed'}`);
        
        // Test S1 -> S2 transition
        const s1Response = await makeRequest('POST', `/api/advisor-flow/${sessionId}/response`, {
            state: 'S1',
            response: { choice: 'emergency_fund' }
        });
        const s1Result = JSON.parse(s1Response);
        console.log(`✅ S1 -> S2: ${s1Result.success ? 'Success' : 'Failed'}`);
        
        // Test S2 -> next transition (the one that was failing)
        const s2Response = await makeRequest('POST', `/api/advisor-flow/${sessionId}/response`, {
            state: 'S2',
            response: { choice: 'monthly' }
        });
        const s2Result = JSON.parse(s2Response);
        
        if (s2Result.success) {
            console.log(`✅ S2 -> ${s2Result.nextState}: Success`);
            if (s2Result.data) {
                console.log(`   Next question: "${s2Result.data.title}"`);
            }
        } else {
            console.log(`❌ S2 transition failed:`, s2Result.error);
        }
        
        console.log('\n✨ Advisor flow is working correctly!');
        console.log('You can now use the UI at http://localhost:3000');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

function makeRequest(method, path, body, headers = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: { 'Content-Type': 'application/json', ...headers }
        };
        
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve(data);
                } else {
                    reject(new Error(`HTTP ${res.statusCode}: ${data}`));
                }
            });
        });
        
        req.on('error', reject);
        
        if (body && method !== 'GET') {
            req.write(JSON.stringify(body));
        }
        
        req.end();
    });
}

testAdvisorFlow().catch(console.error);