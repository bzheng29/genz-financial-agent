const ProfileCalculator = require('./src/profile-calculator');
const fs = require('fs');
const path = require('path');

// Load sample data
const transactions = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'data/samples/800109097.json'), 'utf8')
);

console.log('Testing ProfileCalculator with', transactions.length, 'transactions');

try {
    const calculator = new ProfileCalculator(transactions);
    const profile = calculator.calculateAll();
    
    console.log('\n=== PROFILE CALCULATED ===');
    console.log('Income:', profile.cashflowVitals.net_income_avg);
    console.log('Done!');
} catch (error) {
    console.error('Error:', error);
    console.error(error.stack);
}