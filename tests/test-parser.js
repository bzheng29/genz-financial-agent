const FinancialDataParser = require('../src/parser');
const path = require('path');

function runTests() {
    console.log('Starting Financial Data Parser Tests...\n');
    
    const parser = new FinancialDataParser();
    
    console.log('Test 1: Loading single file');
    try {
        const sampleFile = path.join(__dirname, '../data/samples/800028445.json');
        const count = parser.loadFile(sampleFile);
        console.log(`✓ Loaded ${count} transactions from single file\n`);
    } catch (error) {
        console.error('✗ Failed to load file:', error.message);
        return;
    }

    console.log('Test 2: Parsing transactions');
    try {
        const parsed = parser.parseTransactions();
        console.log(`✓ Parsed ${parsed.length} transactions`);
        console.log('Sample parsed transaction:', JSON.stringify(parsed[0], null, 2).substring(0, 500) + '...\n');
    } catch (error) {
        console.error('✗ Failed to parse transactions:', error.message);
        return;
    }

    console.log('Test 3: Calculating statistics');
    try {
        const stats = parser.calculateStatistics();
        console.log('✓ Statistics calculated:');
        console.log(`  - Total transactions: ${stats.totalTransactions}`);
        console.log(`  - Total expenses: ¥${stats.totalExpenses.toFixed(2)}`);
        console.log(`  - Total income: ¥${stats.totalIncome.toFixed(2)}`);
        console.log(`  - Balance: ¥${stats.balance.toFixed(2)}`);
        console.log(`  - Daily average expense: ¥${stats.dailyAverage.toFixed(2)}`);
        console.log(`  - Date range: ${stats.dateRange.start?.toISOString().split('T')[0]} to ${stats.dateRange.end?.toISOString().split('T')[0]}\n`);
    } catch (error) {
        console.error('✗ Failed to calculate statistics:', error.message);
        return;
    }

    console.log('Test 4: Getting top categories');
    try {
        const topCategories = parser.getTopCategories(5);
        console.log('✓ Top 5 spending categories:');
        topCategories.forEach((cat, index) => {
            console.log(`  ${index + 1}. ${cat.name}: ¥${cat.total.toFixed(2)} (${cat.count} transactions, avg: ¥${cat.average.toFixed(2)})`);
        });
        console.log();
    } catch (error) {
        console.error('✗ Failed to get top categories:', error.message);
        return;
    }

    console.log('Test 5: Filtering transactions');
    try {
        const mayTransactions = parser.filterTransactions({
            startDate: '2025-05-01',
            endDate: '2025-05-31',
            direction: 'Expense'
        });
        console.log(`✓ Found ${mayTransactions.length} expense transactions in May 2025`);
        
        const foodTransactions = parser.filterTransactions({
            category: '餐饮'
        });
        console.log(`✓ Found ${foodTransactions.length} food-related transactions`);
        
        const largeTransactions = parser.filterTransactions({
            minAmount: 100
        });
        console.log(`✓ Found ${largeTransactions.length} transactions over ¥100\n`);
    } catch (error) {
        console.error('✗ Failed to filter transactions:', error.message);
        return;
    }

    console.log('Test 6: Loading directory');
    try {
        const newParser = new FinancialDataParser();
        const result = newParser.loadDirectory(path.join(__dirname, '../data/samples'));
        console.log(`✓ Loaded ${result.filesLoaded} files with ${result.totalTransactions} total transactions\n`);
        
        const dirStats = newParser.calculateStatistics();
        console.log('Directory-wide statistics:');
        console.log(`  - Total expenses: ¥${dirStats.totalExpenses.toFixed(2)}`);
        console.log(`  - Total income: ¥${dirStats.totalIncome.toFixed(2)}`);
        console.log(`  - Net balance: ¥${dirStats.balance.toFixed(2)}\n`);
    } catch (error) {
        console.error('✗ Failed to load directory:', error.message);
        return;
    }

    console.log('Test 7: Monthly breakdown');
    try {
        const stats = parser.calculateStatistics();
        console.log('✓ Monthly breakdown:');
        Object.entries(stats.monthlyBreakdown).forEach(([month, data]) => {
            console.log(`  ${month}: Expenses: ¥${data.expenses.toFixed(2)}, Income: ¥${data.income.toFixed(2)}, Transactions: ${data.transactionCount}`);
        });
        console.log();
    } catch (error) {
        console.error('✗ Failed to get monthly breakdown:', error.message);
        return;
    }

    console.log('Test 8: Export summary');
    try {
        const outputPath = path.join(__dirname, '../data/summary.json');
        parser.exportSummary(outputPath);
        console.log(`✓ Summary exported to ${outputPath}\n`);
    } catch (error) {
        console.error('✗ Failed to export summary:', error.message);
        return;
    }

    console.log('All tests completed successfully! ✨');
}

runTests();