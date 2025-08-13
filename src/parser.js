const fs = require('fs');
const path = require('path');

class FinancialDataParser {
    constructor() {
        this.transactions = [];
        this.statistics = {};
    }

    loadFile(filePath) {
        try {
            const rawData = fs.readFileSync(filePath, 'utf8');
            const data = JSON.parse(rawData);
            
            if (!Array.isArray(data)) {
                throw new Error('Invalid data format: expected array of transactions');
            }
            
            this.transactions = data;
            return data.length;
        } catch (error) {
            throw new Error(`Failed to load file: ${error.message}`);
        }
    }

    loadDirectory(dirPath) {
        const files = fs.readdirSync(dirPath)
            .filter(file => file.endsWith('.json'));
        
        let totalTransactions = 0;
        const allTransactions = [];
        
        files.forEach(file => {
            const filePath = path.join(dirPath, file);
            const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            allTransactions.push(...data);
            totalTransactions += data.length;
        });
        
        this.transactions = allTransactions;
        return {
            filesLoaded: files.length,
            totalTransactions: totalTransactions
        };
    }

    parseTransactions() {
        if (this.transactions.length === 0) {
            throw new Error('No transactions loaded');
        }

        const parsed = this.transactions.map(transaction => ({
            id: transaction.record_id,
            date: new Date(transaction.occurred_date),
            time: new Date(transaction.occurred_time),
            amount: parseFloat(transaction.amount),
            direction: transaction.direction,
            category: {
                primary: transaction.category1,
                secondary: transaction.category2
            },
            title: transaction.title,
            content: transaction.content,
            location: transaction.location,
            type: transaction.atype,
            metadata: {
                createdAt: new Date(transaction.created_at),
                updatedAt: new Date(transaction.updated_at),
                editTimes: transaction.edit_times,
                isPreciseTime: transaction.is_precise_time === 1
            }
        }));

        return parsed;
    }

    calculateStatistics() {
        if (this.transactions.length === 0) {
            throw new Error('No transactions loaded');
        }

        const stats = {
            totalTransactions: this.transactions.length,
            totalExpenses: 0,
            totalIncome: 0,
            balance: 0,
            dateRange: {
                start: null,
                end: null
            },
            categoryBreakdown: {},
            monthlyBreakdown: {},
            dailyAverage: 0
        };

        const dates = [];

        this.transactions.forEach(transaction => {
            const amount = parseFloat(transaction.amount);
            const date = new Date(transaction.occurred_date);
            dates.push(date);

            if (transaction.direction === 'Expense') {
                stats.totalExpenses += amount;
            } else if (transaction.direction === 'Income') {
                stats.totalIncome += amount;
            }

            const category = transaction.category1 || 'Uncategorized';
            if (!stats.categoryBreakdown[category]) {
                stats.categoryBreakdown[category] = {
                    total: 0,
                    count: 0,
                    subcategories: {}
                };
            }
            stats.categoryBreakdown[category].total += amount;
            stats.categoryBreakdown[category].count += 1;

            const subcategory = transaction.category2 || 'Other';
            if (!stats.categoryBreakdown[category].subcategories[subcategory]) {
                stats.categoryBreakdown[category].subcategories[subcategory] = {
                    total: 0,
                    count: 0
                };
            }
            stats.categoryBreakdown[category].subcategories[subcategory].total += amount;
            stats.categoryBreakdown[category].subcategories[subcategory].count += 1;

            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            if (!stats.monthlyBreakdown[monthKey]) {
                stats.monthlyBreakdown[monthKey] = {
                    expenses: 0,
                    income: 0,
                    transactionCount: 0
                };
            }
            
            if (transaction.direction === 'Expense') {
                stats.monthlyBreakdown[monthKey].expenses += amount;
            } else if (transaction.direction === 'Income') {
                stats.monthlyBreakdown[monthKey].income += amount;
            }
            stats.monthlyBreakdown[monthKey].transactionCount += 1;
        });

        stats.balance = stats.totalIncome - stats.totalExpenses;

        if (dates.length > 0) {
            dates.sort((a, b) => a - b);
            stats.dateRange.start = dates[0];
            stats.dateRange.end = dates[dates.length - 1];
            
            const daysDiff = Math.ceil((stats.dateRange.end - stats.dateRange.start) / (1000 * 60 * 60 * 24)) + 1;
            stats.dailyAverage = stats.totalExpenses / daysDiff;
        }

        this.statistics = stats;
        return stats;
    }

    getTopCategories(limit = 5) {
        const categories = Object.entries(this.statistics.categoryBreakdown || {})
            .map(([name, data]) => ({
                name,
                total: data.total,
                count: data.count,
                average: data.total / data.count
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, limit);
        
        return categories;
    }

    filterTransactions(filters = {}) {
        let filtered = [...this.transactions];

        if (filters.startDate) {
            const startDate = new Date(filters.startDate);
            filtered = filtered.filter(t => new Date(t.occurred_date) >= startDate);
        }

        if (filters.endDate) {
            const endDate = new Date(filters.endDate);
            filtered = filtered.filter(t => new Date(t.occurred_date) <= endDate);
        }

        if (filters.direction) {
            filtered = filtered.filter(t => t.direction === filters.direction);
        }

        if (filters.category) {
            filtered = filtered.filter(t => 
                t.category1 === filters.category || 
                t.category2 === filters.category
            );
        }

        if (filters.minAmount !== undefined) {
            filtered = filtered.filter(t => parseFloat(t.amount) >= filters.minAmount);
        }

        if (filters.maxAmount !== undefined) {
            filtered = filtered.filter(t => parseFloat(t.amount) <= filters.maxAmount);
        }

        if (filters.searchText) {
            const searchLower = filters.searchText.toLowerCase();
            filtered = filtered.filter(t => 
                t.title?.toLowerCase().includes(searchLower) ||
                t.content?.toLowerCase().includes(searchLower) ||
                t.category1?.toLowerCase().includes(searchLower) ||
                t.category2?.toLowerCase().includes(searchLower)
            );
        }

        return filtered;
    }

    exportSummary(outputPath) {
        const summary = {
            statistics: this.statistics,
            topCategories: this.getTopCategories(10),
            transactionCount: this.transactions.length,
            generatedAt: new Date().toISOString()
        };

        fs.writeFileSync(outputPath, JSON.stringify(summary, null, 2));
        return outputPath;
    }
}

module.exports = FinancialDataParser;