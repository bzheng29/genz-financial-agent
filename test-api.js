const http = require('http');

async function testAPI() {
    console.log('🧪 Testing Gen Z Financial Agent API\n');
    console.log('=' .repeat(50));
    
    // Test 1: Initialize session
    console.log('\n1️⃣  Testing Session Initialization...');
    const sessionId = await testInitSession();
    if (sessionId) {
        console.log(`   ✅ Session created: ${sessionId}`);
    } else {
        console.log('   ❌ Failed to create session');
        return;
    }
    
    // Test 2: Load demo data
    console.log('\n2️⃣  Testing Demo Data Loading...');
    const demoResult = await testDemoData(sessionId);
    if (demoResult) {
        console.log(`   ✅ Demo loaded successfully`);
        console.log(`   📊 Income: ¥${demoResult.summary.income.toFixed(2)}`);
        console.log(`   📊 Expenses: ¥${demoResult.summary.expenses.toFixed(2)}`);
        console.log(`   🎭 Archetype: ${demoResult.summary.archetype}`);
    } else {
        console.log('   ❌ Failed to load demo data');
    }
    
    // Test 3: Get profile
    console.log('\n3️⃣  Testing Profile Retrieval...');
    const profile = await testGetProfile(sessionId);
    if (profile) {
        console.log('   ✅ Profile retrieved successfully');
        console.log(`   💰 Savings Rate: ${(profile.cashflow?.savings_rate_current?.value * 100).toFixed(1)}%`);
    } else {
        console.log('   ❌ Failed to get profile');
    }
    
    // Test 4: Calculate budget
    console.log('\n4️⃣  Testing Budget Calculation...');
    const budget = await testBudgetCalculation(sessionId);
    if (budget) {
        console.log('   ✅ Budget calculated successfully');
        console.log(`   💵 Monthly Income: ¥${budget.monthly_income.toFixed(2)}`);
        console.log(`   🎯 Savings: ¥${budget.allocations.savings.toFixed(2)}`);
        console.log(`   📅 Weekly Safe: ¥${budget.weekly_safe_to_spend.toFixed(2)}`);
    } else {
        console.log('   ❌ Failed to calculate budget');
    }
    
    console.log('\n' + '=' .repeat(50));
    console.log('✨ All API tests completed!');
}

function testInitSession() {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: '/api/flow/init',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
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

function testDemoData(sessionId) {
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
                try {
                    const result = JSON.parse(data);
                    resolve(result.success ? result.profile : null);
                } catch (e) {
                    resolve(null);
                }
            });
        });
        
        req.on('error', () => resolve(null));
        req.end();
    });
}

function testGetProfile(sessionId) {
    return new Promise((resolve) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/profile/${sessionId}`,
            method: 'GET'
        };
        
        http.get(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    resolve(result.error ? null : result);
                } catch (e) {
                    resolve(null);
                }
            });
        }).on('error', () => resolve(null));
    });
}

function testBudgetCalculation(sessionId) {
    return new Promise((resolve) => {
        const postData = JSON.stringify({
            adjustments: {
                income: 5000,
                savings_rate: 20
            }
        });
        
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: `/api/budget/calculate/${sessionId}`,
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
                    resolve(result.success ? result.budget : null);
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

// Run tests
testAPI().catch(console.error);