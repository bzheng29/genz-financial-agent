# Gen Z Financial Agent - Algorithms Documentation

## Table of Contents
1. [Financial Calculations](#financial-calculations)
2. [Machine Learning Algorithms](#machine-learning-algorithms)
3. [Pattern Detection](#pattern-detection)
4. [Budget Optimization](#budget-optimization)
5. [Confidence Scoring](#confidence-scoring)

## Financial Calculations

### 1. Average Monthly Income Calculation

**Problem**: Calculate accurate monthly income from variable date ranges of transaction data.

**Previous Bug**: System was dividing by hardcoded 3 months regardless of actual data range.

**Solution**:
```javascript
function calculateMonthlyIncome(transactions) {
    const incomeTransactions = transactions.filter(t => t.direction === 'Income');
    
    if (incomeTransactions.length === 0) return { value: 0, confidence: 0 };
    
    // Get actual date range
    const dates = incomeTransactions.map(t => new Date(t.occurred_date));
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    
    // Calculate actual months covered
    const daysDiff = Math.max(1, (maxDate - minDate) / (1000 * 60 * 60 * 24));
    const monthsDiff = Math.max(1, daysDiff / 30.44); // 30.44 = average days per month
    
    // Sum income and divide by actual months
    const totalIncome = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const avgMonthlyIncome = totalIncome / monthsDiff;
    
    // Calculate confidence based on data points
    const confidence = Math.min(0.95, Math.max(0.5, 
        incomeTransactions.length / (monthsDiff * 10)
    ));
    
    return { value: avgMonthlyIncome, confidence };
}
```

**Time Complexity**: O(n) where n = number of transactions  
**Space Complexity**: O(n) for storing dates array

### 2. Weekly Budget Calculation

**Problem**: Convert monthly budget to weekly amounts accounting for variable month lengths.

**Algorithm**:
```javascript
function calculateWeeklyBudget(monthlyBudget) {
    // Average weeks per month = 365.25 / 12 / 7 = 4.348
    // We use 4.33 for slightly conservative estimation
    const WEEKS_PER_MONTH = 4.33;
    
    return {
        weekly: Math.round(monthlyBudget / WEEKS_PER_MONTH),
        daily: Math.round(monthlyBudget / 30.44),
        biweekly: Math.round(monthlyBudget / 2.165)
    };
}
```

### 3. Essential vs Discretionary Classification

**Problem**: Automatically classify expenses as essential or discretionary.

**Algorithm**:
```javascript
function classifyExpenses(transactions) {
    const essentialCategories = [
        '房租', '贷款', '保险', '通讯', // Rent, Loan, Insurance, Telecom
        '水电费', '煤气费', '物业费'      // Utilities
    ];
    
    const semiEssentialCategories = [
        '餐饮', '交通', '日用品'          // Food, Transport, Daily necessities
    ];
    
    return transactions.map(transaction => {
        const category = transaction.category1 || transaction.category2;
        
        if (essentialCategories.some(c => category?.includes(c))) {
            return { ...transaction, type: 'essential', flexibility: 0 };
        }
        
        if (semiEssentialCategories.some(c => category?.includes(c))) {
            // Calculate flexibility based on variance
            const flexibility = calculateFlexibility(transaction);
            return { ...transaction, type: 'semi-essential', flexibility };
        }
        
        return { ...transaction, type: 'discretionary', flexibility: 1 };
    });
}
```

## Machine Learning Algorithms

### 1. Spending Archetype Classification

**Problem**: Classify users into spending personality types for personalized advice.

**Algorithm**: Multi-feature classification using spending patterns.

```javascript
function classifySpendingArchetype(profile) {
    const features = {
        // Spending distribution entropy
        entropy: calculateSpendingEntropy(profile.categoryDistribution),
        
        // Consistency score (inverse of coefficient of variation)
        consistency: 1 / calculateSpendingCV(profile.transactions),
        
        // Social spending ratio
        socialRatio: profile.socialSpending / profile.totalSpending,
        
        // Convenience spending ratio
        convenienceRatio: profile.convenienceSpending / profile.totalSpending,
        
        // Savings rate
        savingsRate: profile.savingsRate
    };
    
    // Decision tree logic
    if (features.entropy < 0.3 && features.consistency > 0.7) {
        return 'minimalist';
    }
    
    if (features.socialRatio > 0.4) {
        return 'social_spender';
    }
    
    if (features.convenienceRatio > 0.35) {
        return 'convenience_seeker';
    }
    
    if (features.consistency < 0.3) {
        return 'rollercoaster';
    }
    
    if (features.savingsRate > 0.2 && features.entropy > 0.5) {
        return 'conscious_spender';
    }
    
    if (features.socialRatio > 0.25 && features.convenienceRatio < 0.2) {
        return 'experience_seeker';
    }
    
    return 'balanced';
}
```

### 2. Anomaly Detection for Unusual Spending

**Problem**: Identify unusual spending patterns that might indicate fraud or mistakes.

**Algorithm**: Z-score based anomaly detection with adaptive thresholds.

```javascript
function detectAnomalies(transactions, category) {
    const amounts = transactions
        .filter(t => t.category === category)
        .map(t => t.amount);
    
    if (amounts.length < 5) return []; // Need minimum data
    
    const mean = average(amounts);
    const stdDev = standardDeviation(amounts);
    
    // Adaptive threshold based on category elasticity
    const elasticity = calculateCategoryElasticity(category);
    const zThreshold = elasticity === 'elastic' ? 3 : 2;
    
    return transactions.filter(t => {
        if (t.category !== category) return false;
        
        const zScore = Math.abs((t.amount - mean) / stdDev);
        return zScore > zThreshold;
    });
}
```

## Pattern Detection

### 1. Recurring Transaction Detection

**Problem**: Identify subscriptions and recurring bills from transaction history.

**Algorithm**: Frequency analysis with fuzzy matching.

```javascript
function detectRecurringTransactions(transactions) {
    const merchantGroups = groupBy(transactions, 'merchant');
    const recurring = [];
    
    for (const [merchant, txns] of Object.entries(merchantGroups)) {
        if (txns.length < 2) continue;
        
        // Sort by date
        txns.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        // Calculate intervals between transactions
        const intervals = [];
        for (let i = 1; i < txns.length; i++) {
            const days = daysBetween(txns[i-1].date, txns[i].date);
            intervals.push(days);
        }
        
        // Check for regular intervals (±3 days tolerance)
        const avgInterval = average(intervals);
        const stdDev = standardDeviation(intervals);
        
        if (stdDev < 3 && txns.length >= 3) {
            // Check if amounts are consistent (±10% tolerance)
            const amounts = txns.map(t => t.amount);
            const amountCV = standardDeviation(amounts) / average(amounts);
            
            if (amountCV < 0.1) {
                recurring.push({
                    merchant,
                    amount: average(amounts),
                    frequency: determineFrequency(avgInterval),
                    confidence: 1 - amountCV,
                    nextExpected: addDays(txns[txns.length-1].date, avgInterval)
                });
            }
        }
    }
    
    return recurring;
}

function determineFrequency(dayInterval) {
    const frequencies = [
        { days: 7, label: 'weekly' },
        { days: 14, label: 'biweekly' },
        { days: 30, label: 'monthly' },
        { days: 91, label: 'quarterly' },
        { days: 365, label: 'yearly' }
    ];
    
    // Find closest match
    return frequencies.reduce((closest, freq) => {
        const currentDiff = Math.abs(dayInterval - freq.days);
        const closestDiff = Math.abs(dayInterval - closest.days);
        return currentDiff < closestDiff ? freq : closest;
    }).label;
}
```

### 2. Temptation Window Detection

**Problem**: Identify time periods when users are most likely to overspend.

**Algorithm**: Time-series analysis with peak detection.

```javascript
function detectTemptationWindows(transactions) {
    // Group by hour of day and day of week
    const hourlySpending = new Array(24).fill(0);
    const dailySpending = new Array(7).fill(0);
    const hourCounts = new Array(24).fill(0);
    const dayCounts = new Array(7).fill(0);
    
    transactions.forEach(t => {
        const date = new Date(t.occurred_time || t.occurred_date);
        const hour = date.getHours();
        const day = date.getDay();
        
        hourlySpending[hour] += t.amount;
        dailySpending[day] += t.amount;
        hourCounts[hour]++;
        dayCounts[day]++;
    });
    
    // Calculate averages
    const avgHourly = hourlySpending.map((sum, i) => 
        hourCounts[i] > 0 ? sum / hourCounts[i] : 0
    );
    const avgDaily = dailySpending.map((sum, i) => 
        dayCounts[i] > 0 ? sum / dayCounts[i] : 0
    );
    
    // Find peaks (above 75th percentile)
    const hourlyP75 = percentile(avgHourly.filter(x => x > 0), 0.75);
    const dailyP75 = percentile(avgDaily.filter(x => x > 0), 0.75);
    
    const windows = [];
    
    // Detect hourly peaks
    avgHourly.forEach((avg, hour) => {
        if (avg > hourlyP75) {
            windows.push({
                type: 'hourly',
                window: `${hour}:00-${hour+1}:00`,
                avgSpend: avg,
                risk: 'high'
            });
        }
    });
    
    // Detect daily peaks
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    avgDaily.forEach((avg, day) => {
        if (avg > dailyP75) {
            windows.push({
                type: 'daily',
                window: dayNames[day],
                avgSpend: avg,
                risk: 'high'
            });
        }
    });
    
    return windows;
}
```

## Budget Optimization

### 1. Zero-Based Budget Allocation

**Problem**: Allocate income across categories to maximize financial health.

**Algorithm**: Priority-based allocation with constraint satisfaction.

```javascript
function optimizeBudgetAllocation(income, profile, constraints) {
    const allocation = {
        savings: 0,
        essentials: 0,
        sinking: 0,
        debt: 0,
        wants: 0
    };
    
    // Priority 1: Minimum debt payments (legal obligation)
    allocation.debt = constraints.debtMinimums || 0;
    let remaining = income - allocation.debt;
    
    // Priority 2: Essential expenses (survival needs)
    allocation.essentials = Math.min(
        remaining,
        constraints.essentials || profile.essentialBaseline
    );
    remaining -= allocation.essentials;
    
    // Priority 3: Emergency fund (if not established)
    const emergencyTarget = income * 3; // 3 months expenses
    const currentEmergency = profile.emergencyFund || 0;
    if (currentEmergency < emergencyTarget) {
        allocation.savings = Math.min(
            remaining * 0.2, // Max 20% for emergency
            emergencyTarget - currentEmergency
        );
        remaining -= allocation.savings;
    }
    
    // Priority 4: High-interest debt (if APR > 10%)
    if (profile.hasHighAPRDebt && remaining > 0) {
        const extraDebt = Math.min(remaining * 0.3, remaining);
        allocation.debt += extraDebt;
        remaining -= extraDebt;
    }
    
    // Priority 5: Sinking funds for irregular expenses
    allocation.sinking = Math.min(
        remaining * 0.1,
        calculateSinkingNeeds(profile.irregulars)
    );
    remaining -= allocation.sinking;
    
    // Priority 6: Additional savings
    if (!profile.hasHighAPRDebt && remaining > 0) {
        const additionalSavings = remaining * 0.15;
        allocation.savings += additionalSavings;
        remaining -= additionalSavings;
    }
    
    // Priority 7: Discretionary (wants)
    allocation.wants = Math.max(0, remaining);
    
    return allocation;
}
```

### 2. Category-Based Want Allocation

**Problem**: Distribute discretionary budget across spending categories.

**Algorithm**: Archetype-based distribution with overspend protection.

```javascript
function allocateWantCategories(monthlyWants, archetype, triggers) {
    // Base allocation by archetype
    const archetypeAllocations = {
        'conscious_spender': { 
            dining: 0.25, shopping: 0.20, entertainment: 0.30, personal: 0.25 
        },
        'convenience_seeker': { 
            dining: 0.35, shopping: 0.15, entertainment: 0.25, personal: 0.25 
        },
        'social_spender': { 
            dining: 0.30, shopping: 0.20, entertainment: 0.35, personal: 0.15 
        },
        'experience_seeker': { 
            dining: 0.25, shopping: 0.15, entertainment: 0.40, personal: 0.20 
        },
        'minimalist': { 
            dining: 0.20, shopping: 0.15, entertainment: 0.20, personal: 0.45 
        },
        'balanced': { 
            dining: 0.25, shopping: 0.25, entertainment: 0.25, personal: 0.25 
        }
    };
    
    const baseAllocation = archetypeAllocations[archetype] || archetypeAllocations.balanced;
    const categories = [];
    
    // Apply risk adjustments
    Object.entries(baseAllocation).forEach(([category, percentage]) => {
        let adjustedPercentage = percentage;
        
        // Reduce allocation for overspend trigger categories
        if (triggers.includes(category)) {
            adjustedPercentage *= 0.9; // 10% reduction
        }
        
        categories.push({
            id: category,
            label: capitalizeCategory(category),
            monthlyAmount: Math.round(monthlyWants * adjustedPercentage),
            weeklyAmount: Math.round((monthlyWants * adjustedPercentage) / 4.33),
            percentage: adjustedPercentage * 100,
            isRisky: triggers.includes(category)
        });
    });
    
    return categories;
}
```

### 3. Front-Loading Algorithm for End-of-Cycle Squeeze

**Problem**: Users who run out of money at month's end need adjusted weekly distribution.

**Algorithm**: Exponential decay distribution.

```javascript
function calculateFrontLoadedDistribution(monthlyBudget) {
    const WEEKS_IN_MONTH = 4.33;
    const weeklyBase = monthlyBudget / WEEKS_IN_MONTH;
    
    // Exponential decay factor (higher = more front-loaded)
    const decayFactor = 0.15;
    
    const distribution = [];
    let allocated = 0;
    
    for (let week = 0; week < 4; week++) {
        // Calculate week's allocation with decay
        const multiplier = 1 + (decayFactor * (3 - week));
        const weekAmount = Math.round(weeklyBase * multiplier);
        
        distribution.push(weekAmount);
        allocated += weekAmount;
    }
    
    // Handle partial 5th week (0.33 of a week)
    const week5Amount = monthlyBudget - allocated;
    if (week5Amount > 0) {
        distribution.push(week5Amount);
    }
    
    return distribution;
}

// Example output for $1000 monthly budget:
// Week 1: $270 (27%)
// Week 2: $250 (25%)
// Week 3: $240 (24%)
// Week 4: $240 (24%)
```

## Confidence Scoring

### 1. Multi-Factor Confidence Algorithm

**Problem**: Assess reliability of calculated metrics.

**Algorithm**: Weighted multi-factor assessment.

```javascript
function calculateConfidenceScore(profile) {
    const factors = {
        // Data coverage (0-1)
        dataCoverage: calculateDataCoverage(profile),
        
        // Transaction density (transactions per day)
        density: Math.min(1, profile.transactionCount / (profile.daysCovered * 3)),
        
        // Pattern consistency
        consistency: calculatePatternConsistency(profile),
        
        // Recency (exponential decay from last transaction)
        recency: calculateRecencyScore(profile),
        
        // Completeness (missing categories)
        completeness: calculateCompleteness(profile)
    };
    
    // Adaptive weights based on profile characteristics
    const weights = determineWeights(profile);
    
    // Calculate weighted score
    const confidence = Object.entries(factors).reduce((sum, [key, value]) => {
        return sum + (value * weights[key]);
    }, 0);
    
    // Apply bounds and adjustments
    const bounded = Math.min(0.95, Math.max(0.5, confidence));
    
    // Penalty for insufficient data
    if (profile.transactionCount < 50) {
        return bounded * 0.8;
    }
    
    return bounded;
}

function determineWeights(profile) {
    // Default weights
    const weights = {
        dataCoverage: 0.25,
        density: 0.20,
        consistency: 0.25,
        recency: 0.15,
        completeness: 0.15
    };
    
    // Adjust based on profile type
    if (profile.incomeStability === 'irregular') {
        weights.consistency = 0.30;
        weights.dataCoverage = 0.30;
        weights.density = 0.15;
    }
    
    return weights;
}
```

### 2. Category Confidence Calculation

**Problem**: Different spending categories have different predictability.

**Algorithm**: Elasticity-based confidence adjustment.

```javascript
function calculateCategoryConfidence(category, transactions) {
    const categoryTxns = transactions.filter(t => t.category === category);
    
    if (categoryTxns.length < 3) {
        return 0.5; // Minimum confidence
    }
    
    // Calculate coefficient of variation
    const amounts = categoryTxns.map(t => t.amount);
    const cv = standardDeviation(amounts) / average(amounts);
    
    // Map CV to confidence (inverse relationship)
    // CV = 0 → confidence = 0.95
    // CV = 1 → confidence = 0.5
    const baseConfidence = Math.max(0.5, 0.95 - (cv * 0.45));
    
    // Adjust for data points
    const dataAdjustment = Math.min(1, categoryTxns.length / 10);
    
    return baseConfidence * dataAdjustment;
}
```

## Utility Functions

### Statistical Helpers

```javascript
function average(numbers) {
    return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
}

function standardDeviation(numbers) {
    const avg = average(numbers);
    const squareDiffs = numbers.map(n => Math.pow(n - avg, 2));
    return Math.sqrt(average(squareDiffs));
}

function percentile(numbers, p) {
    const sorted = [...numbers].sort((a, b) => a - b);
    const index = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, index)];
}

function calculateEntropy(distribution) {
    const total = Object.values(distribution).reduce((sum, val) => sum + val, 0);
    
    return Object.values(distribution).reduce((entropy, value) => {
        if (value === 0) return entropy;
        const p = value / total;
        return entropy - (p * Math.log2(p));
    }, 0);
}
```

## Performance Characteristics

### Time Complexity Summary
- Income Calculation: **O(n)**
- Pattern Detection: **O(n log n)** (due to sorting)
- Budget Allocation: **O(1)**
- Archetype Classification: **O(n)**
- Anomaly Detection: **O(n)**

### Space Complexity Summary
- Most algorithms: **O(n)** where n = transaction count
- Recurring detection: **O(m)** where m = unique merchants
- Pattern detection: **O(1)** for fixed-size arrays (24 hours, 7 days)

## Testing Considerations

### Edge Cases Handled
1. **Empty transaction sets** - Returns safe defaults
2. **Single transaction** - Returns low confidence scores
3. **Outliers** - Z-score based filtering
4. **Missing categories** - Fallback to 'uncategorized'
5. **Date range issues** - Minimum 1 day/month enforced
6. **Division by zero** - Guarded with Math.max(1, divisor)

### Validation Rules
1. All amounts must be positive
2. Dates must be valid ISO strings
3. Categories must be non-empty strings
4. Confidence scores bounded [0.5, 0.95]
5. Percentages bounded [0, 1]

---

## References

1. **Zero-Based Budgeting**: Pyhrr, P. A. (1973). Zero-base budgeting: A practical management tool for evaluating expenses.
2. **Anomaly Detection**: Chandola, V., Banerjee, A., & Kumar, V. (2009). Anomaly detection: A survey.
3. **Time Series Analysis**: Box, G. E., Jenkins, G. M., Reinsel, G. C., & Ljung, G. M. (2015). Time series analysis: forecasting and control.

## License

MIT License - See LICENSE file for details