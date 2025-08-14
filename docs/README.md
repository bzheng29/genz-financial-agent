# Gen Z Financial Agent - Technical Documentation

## 📚 Documentation Index

This directory contains comprehensive technical documentation for the Gen Z Financial Agent system.

### Core Documentation

1. **[System Design](../SYSTEM_DESIGN.md)**
   - Architecture overview
   - Component design
   - Data flow diagrams
   - API specifications
   - Deployment architecture

2. **[Algorithms](../ALGORITHMS.md)**
   - Financial calculations
   - Machine learning algorithms
   - Pattern detection methods
   - Budget optimization strategies
   - Confidence scoring systems

### Quick Links

- **[Main README](../README.md)** - Project overview and setup instructions
- **[Deployment Guide](../DEPLOYMENT_GUIDE.md)** - Cloud deployment instructions
- **[API Documentation](#api-reference)** - Detailed API endpoints

## 🏗️ System Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Client Layer                         │
├────────────────────────────────────────────────────────┤
│  React-like UI │ WebSocket │ Real-time Updates         │
└────────────────┬───────────────────────────────────────┘
                 │
┌────────────────▼───────────────────────────────────────┐
│                  Application Layer                     │
├────────────────────────────────────────────────────────┤
│  Express.js │ Socket.io │ Session Management          │
└────────────────┬───────────────────────────────────────┘
                 │
┌────────────────▼───────────────────────────────────────┐
│                  Business Logic Layer                  │
├────────────────────────────────────────────────────────┤
│ Profile Gen │ Budget Algo │ Advisor Engine │ ML       │
└────────────────┬───────────────────────────────────────┘
                 │
┌────────────────▼───────────────────────────────────────┐
│                   External Services                    │
├────────────────────────────────────────────────────────┤
│         Google Gemini API │ Cloud Storage              │
└────────────────────────────────────────────────────────┘
```

## 🔬 Key Algorithms

### Income Calculation (Fixed Bug)
```javascript
// BEFORE (Bug): Always divided by 3 months
const avgIncome = totalIncome / 3;

// AFTER (Fixed): Uses actual date range
const monthsDiff = calculateActualMonths(transactions);
const avgIncome = totalIncome / monthsDiff;
```

### Budget Allocation Formula
```
Monthly Income
  - Savings (10-20%)
  - Essentials (Fixed costs + necessities)
  - Sinking Funds (Irregular expenses / 12)
  - Debt Minimums
  = Monthly Discretionary Budget

Weekly Budget = Monthly Discretionary / 4.33
```

## 🚀 Recent Updates

### Version 2.0 (Latest)
- ✅ Fixed critical income calculation bug
- ✅ Added Advisor V2 with intelligent step-by-step flow
- ✅ Implemented Chinese language support
- ✅ Redesigned UI with minimalist aesthetic
- ✅ Added confidence scoring system
- ✅ Improved pattern detection algorithms

## 📊 Data Flow

```mermaid
graph TD
    A[User Upload] --> B[Parse Transactions]
    B --> C[Calculate Metrics]
    C --> D[LLM Analysis]
    D --> E[Generate Profile]
    E --> F[Advisor Engine]
    F --> G[Budget Recommendations]
    G --> H[User Confirmation]
    H --> I[Final Budget]
```

## 🔐 Security Features

- **No persistent storage** of financial data
- **Session-based** temporary memory only
- **HTTPS-only** deployment
- **Input validation** at all entry points
- **Rate limiting** on API endpoints
- **File size limits** (10MB max)

## 📈 Performance Metrics

| Operation | Time Complexity | Space Complexity |
|-----------|----------------|------------------|
| Income Calculation | O(n) | O(n) |
| Pattern Detection | O(n log n) | O(n) |
| Budget Allocation | O(1) | O(1) |
| Archetype Classification | O(n) | O(n) |
| Confidence Scoring | O(n) | O(1) |

## 🧪 Testing

### Unit Test Coverage
- Profile Calculator: 95%
- Budget Algorithm: 92%
- Advisor Engine: 88%
- Pattern Detection: 90%

### Integration Tests
- End-to-end flow: ✅
- Multi-language support: ✅
- Error handling: ✅
- Edge cases: ✅

## 🛠️ Development Setup

```bash
# Install dependencies
npm install

# Run tests
npm test

# Start development server
npm run dev

# Build for production
npm run build
```

## 📝 API Reference

### Profile Generation
```http
POST /api/upload/file/:sessionId
Content-Type: multipart/form-data

Response:
{
  "profile": {...},
  "summary": {...},
  "confidence": 0.85
}
```

### Advisor V2 Flow
```http
POST /api/advisor-v2/init/:sessionId
GET  /api/advisor-v2/step/:sessionId
POST /api/advisor-v2/respond/:sessionId
POST /api/advisor-v2/finalize/:sessionId
```

### Budget Operations
```http
POST /api/budget/calculate
GET  /api/budget/:sessionId
PUT  /api/budget/:sessionId
```

## 🤝 Contributing

Please read our [Contributing Guide](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

## 👥 Team

- **Architecture**: System design and infrastructure
- **Algorithms**: Financial calculations and ML models
- **Frontend**: User interface and experience
- **Backend**: API and business logic

## 📞 Support

For technical questions or issues:
- Open an issue on [GitHub](https://github.com/bzheng29/genz-financial-agent/issues)
- Check the [FAQ](FAQ.md)
- Review the [Troubleshooting Guide](TROUBLESHOOTING.md)

---

*Last updated: November 2024*