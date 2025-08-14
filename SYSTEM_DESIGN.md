# Gen Z Financial Agent - System Design & Architecture

## Table of Contents
1. [System Overview](#system-overview)
2. [Architecture](#architecture)
3. [Core Algorithms](#core-algorithms)
4. [Data Flow](#data-flow)
5. [Key Components](#key-components)
6. [API Design](#api-design)
7. [Security Considerations](#security-considerations)

## System Overview

The Gen Z Financial Agent is an AI-powered financial advisory system that analyzes transaction data to provide personalized budgeting recommendations. It uses machine learning to understand spending patterns and creates adaptive budget plans tailored to individual financial behaviors.

### Core Features
- **Transaction Analysis**: Processes bank transaction data to extract financial insights
- **Profile Generation**: Creates comprehensive financial profiles using AI/ML
- **Intelligent Budgeting**: Generates personalized budget recommendations
- **Adaptive Advisor**: Step-by-step budget setup with confidence scoring
- **Multi-language Support**: Currently supports English and Chinese

## Architecture

### High-Level Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│   Web Client    │────▶│   Express.js    │────▶│  Google Gemini  │
│   (React-like)  │◀────│     Server      │◀────│      API        │
│                 │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                       │                        
        │                       │                        
        ▼                       ▼                        
┌─────────────────┐     ┌─────────────────┐     
│                 │     │                 │     
│   WebSocket     │     │   File System   │     
│   (Real-time)   │     │   (Uploads)     │     
│                 │     │                 │     
└─────────────────┘     └─────────────────┘     
```

### Component Architecture

```
src/
├── Core Components
│   ├── profile-generator.js     # AI-powered profile generation
│   ├── profile-calculator.js    # Financial metrics calculation
│   ├── budget-algorithm.js      # Budget calculation engine
│   └── profile-schema.js        # Data structure definitions
│
├── Advisor System V2
│   ├── advisor-engine-v2.js     # Intelligent advisor logic
│   ├── advisor-api-v2.js        # RESTful API endpoints
│   └── advisor-chinese-config.js # Localization configuration
│
├── Flow Controllers
│   ├── complete-flow.js         # End-to-end orchestration
│   ├── data-upload-flow.js      # File upload handling
│   └── advisor-flow.js          # Step-by-step guidance
│
└── Utilities
    ├── llm-analyzer.js          # LLM integration
    ├── parser.js                # Data parsing utilities
    └── profile-adapter.js       # Data format adaptation
```

## Core Algorithms

### 1. Income Calculation Algorithm

The income calculation properly handles variable date ranges:

```javascript
function calculateMonthlyIncome(transactions) {
    // Filter income transactions
    const incomeTransactions = transactions.filter(t => t.direction === 'Income');
    
    // Calculate actual date range
    const dates = incomeTransactions.map(t => new Date(t.occurred_date));
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    
    // Calculate months covered (critical fix: not hardcoded to 3)
    const daysDiff = (maxDate - minDate) / (1000 * 60 * 60 * 24);
    const monthsDiff = Math.max(1, daysDiff / 30.44);
    
    // Calculate average monthly income
    const totalIncome = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const avgMonthlyIncome = totalIncome / monthsDiff;
    
    return {
        value: avgMonthlyIncome,
        confidence: calculateConfidence(incomeTransactions.length, monthsDiff)
    };
}
```

### 2. Smart Budget Allocation Algorithm

The budget allocation uses a zero-based approach with intelligent distribution:

```javascript
function calculateSmartAllocation(profile, responses) {
    const income = profile.netIncome.value;
    
    // Fixed allocations (user-defined or detected)
    const savings = responses.savings || income * 0.1;
    const essentials = sumEssentials(responses);
    const sinking = calculateSinkingFunds(responses.irregulars);
    const debtMin = sumDebtMinimums(responses.debts);
    
    // Calculate discretionary (wants) budget
    const monthlyWants = income - savings - essentials - sinking - debtMin;
    const weeklyWants = monthlyWants / 4.33; // Average weeks per month
    
    // Distribute wants across categories based on archetype
    const categories = allocateWantCategories(monthlyWants, profile.archetype);
    
    // Apply weekly distribution strategy
    const weeklyDistribution = profile.endOfCycleSqueeze 
        ? frontLoadDistribution(weeklyWants)  // More money early in month
        : evenDistribution(weeklyWants);       // Even across all weeks
    
    return {
        income,
        savings,
        essentials,
        sinking,
        debtMin,
        monthlyWants,
        weeklyWants,
        categories,
        weeklyDistribution
    };
}
```

### 3. Spending Pattern Detection Algorithm

```javascript
function detectSpendingPatterns(transactions) {
    // Group by merchant and category
    const merchantGroups = groupBy(transactions, 'merchant');
    const categoryGroups = groupBy(transactions, 'category1');
    
    // Detect recurring patterns
    const recurringBills = detectRecurringTransactions(merchantGroups);
    
    // Analyze spending cadence
    const spendingCadence = analyzeTemporalPatterns(transactions);
    
    // Identify overspend triggers
    const triggers = identifyOverspendTriggers(categoryGroups, spendingCadence);
    
    // Determine user archetype
    const archetype = classifySpendingArchetype({
        categoryDistribution: calculateCategoryDistribution(categoryGroups),
        temporalPatterns: spendingCadence,
        merchantDiversity: calculateMerchantDiversity(merchantGroups)
    });
    
    return {
        archetype,
        recurringBills,
        triggers,
        temptationWindows: spendingCadence.peaks
    };
}
```

### 4. Confidence Scoring Algorithm

```javascript
function calculateConfidence(dataPoints) {
    const factors = {
        dataCompleteness: assessDataCompleteness(dataPoints),
        dataRecency: assessDataRecency(dataPoints),
        patternConsistency: assessPatternConsistency(dataPoints),
        outlierRatio: calculateOutlierRatio(dataPoints)
    };
    
    // Weighted confidence calculation
    const weights = {
        dataCompleteness: 0.3,
        dataRecency: 0.2,
        patternConsistency: 0.3,
        outlierRatio: 0.2
    };
    
    const confidence = Object.entries(factors).reduce((sum, [key, value]) => {
        return sum + (value * weights[key]);
    }, 0);
    
    return Math.min(0.95, Math.max(0.5, confidence));
}
```

### 5. Category Elasticity Calculation

```javascript
function calculateCategoryElasticity(transactions) {
    const categories = groupBy(transactions, 'category');
    const elasticity = {};
    
    for (const [category, txns] of Object.entries(categories)) {
        // Calculate spending variance
        const amounts = txns.map(t => t.amount);
        const mean = average(amounts);
        const stdDev = standardDeviation(amounts);
        const cv = stdDev / mean; // Coefficient of variation
        
        // Classify elasticity
        if (cv < 0.2) {
            elasticity[category] = 'fixed';      // Low variance (e.g., rent)
        } else if (cv < 0.5) {
            elasticity[category] = 'semi-fixed'; // Medium variance (e.g., groceries)
        } else {
            elasticity[category] = 'elastic';    // High variance (e.g., entertainment)
        }
    }
    
    return elasticity;
}
```

## Data Flow

### Transaction Upload & Processing Flow

```
1. User uploads transaction file (JSON/CSV)
   ↓
2. Parser extracts and validates transactions
   ↓
3. ProfileCalculator computes basic metrics
   - Monthly income/expenses
   - Fixed vs. variable costs
   - Savings rate
   ↓
4. LLM Analyzer (Gemini) performs deep analysis
   - Spending archetype classification
   - Behavioral pattern detection
   - Risk assessment
   ↓
5. ProfileGenerator creates comprehensive profile
   ↓
6. Advisor Engine generates personalized recommendations
   ↓
7. Interactive budget setup flow
   ↓
8. Final budget allocation and commitment
```

### Real-time Communication Flow

```
Client ←→ WebSocket ←→ Server
         ├── Progress updates
         ├── Step transitions
         └── Validation feedback
```

## Key Components

### 1. Profile Generator
- **Purpose**: Orchestrates the entire profile generation process
- **Key Methods**:
  - `generateProfile()`: Main entry point
  - `parseTransactions()`: Data extraction
  - `calculateMetrics()`: Financial calculations
  - `analyzeBehavior()`: Pattern detection via LLM

### 2. Advisor Engine V2
- **Purpose**: Intelligent step-by-step budget setup
- **Features**:
  - Dynamic step generation based on profile
  - Confidence-based auto-skip logic
  - Multi-language support
  - Adaptive questioning

### 3. Budget Algorithm
- **Purpose**: Core budget calculation engine
- **Key Calculations**:
  - Conservative income estimation
  - Essential vs. discretionary separation
  - Sinking fund allocation
  - Debt prioritization

### 4. Profile Adapter
- **Purpose**: Handles multiple data format versions
- **Functionality**:
  - Camelcase ↔ snake_case conversion
  - Version compatibility
  - Missing field handling

## API Design

### RESTful Endpoints

```javascript
// Profile Generation
POST /api/upload/file/:sessionId
Response: { profile, summary, confidence }

// Advisor V2 API
POST /api/advisor-v2/init/:sessionId
GET  /api/advisor-v2/step/:sessionId
POST /api/advisor-v2/respond/:sessionId
POST /api/advisor-v2/finalize/:sessionId

// Budget Operations
POST /api/budget/calculate
GET  /api/budget/:sessionId
PUT  /api/budget/:sessionId

// Session Management
POST /api/flow/init
GET  /api/session/:sessionId
```

### WebSocket Events

```javascript
// Server → Client
socket.emit('processing_started')
socket.emit('step_complete', { step, progress })
socket.emit('profile_ready', { profile })
socket.emit('error', { message })

// Client → Server
socket.emit('start_flow', { sessionId })
socket.emit('submit_response', { stepId, response })
```

## Security Considerations

### Data Protection
1. **No persistent storage** of sensitive financial data
2. **Session-based** temporary storage only
3. **HTTPS-only** deployment on Cloud Run
4. **Input validation** at every entry point

### API Security
1. **Rate limiting** on upload endpoints
2. **File size limits** (10MB max)
3. **File type validation** (JSON/CSV only)
4. **Sanitization** of user inputs

### Environment Variables
```bash
GEMINI_API_KEY      # Secured via Google Secret Manager
NODE_ENV            # Production/Development flag
PORT                # Dynamic port binding
CORS_ORIGIN         # CORS policy control
```

## Performance Optimizations

### 1. Caching Strategy
- LLM responses cached for 15 minutes
- Profile calculations memoized
- Static assets served with long cache headers

### 2. Async Processing
- All I/O operations use async/await
- Parallel processing where possible
- Stream processing for large files

### 3. Resource Management
- Memory limit: 1GB on Cloud Run
- Timeout: 60 seconds for requests
- Auto-scaling: 1-10 instances

## Deployment Architecture

### Google Cloud Run Configuration
```yaml
Service: genz-financial-agent
Region: us-central1
Memory: 1Gi
CPU: 1
Timeout: 60s
Max Instances: 10
Min Instances: 1
Concurrency: 80
```

### CI/CD Pipeline
1. Push to GitHub main branch
2. Cloud Build triggers automatically
3. Docker image built and pushed to GCR
4. Cloud Run service updated with new image
5. Traffic gradually shifted to new revision

## Future Enhancements

### Planned Features
1. **Multi-currency support** beyond CNY
2. **Bank API integrations** for real-time data
3. **Mobile app** development
4. **Advanced ML models** for prediction
5. **Social features** for peer comparison

### Scalability Considerations
1. **Database integration** for user persistence
2. **Redis caching** for session management
3. **CDN integration** for global distribution
4. **Microservices architecture** for modularity

---

## Contributing

For detailed implementation specifics, refer to the source code in the `/src` directory. Each module contains inline documentation explaining the implementation details.

## License

MIT License - See LICENSE file for details