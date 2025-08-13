# Gen Z Financial Agent

A modern, AI-powered financial advisor designed specifically for Gen Z users. This application analyzes financial transaction data to provide personalized budgeting advice and financial insights.

## Features

- **Smart Financial Profile Analysis**: Automatically analyzes transaction data to understand spending patterns
- **Personalized Budget Recommendations**: Creates custom budgets based on your financial behavior
- **Gen Z Focused**: Uses language and concepts that resonate with younger users
- **AI-Powered Insights**: Leverages Google's Gemini AI for intelligent financial analysis
- **Interactive Budget Setup**: Guide users through a personalized budget creation process
- **Real-time Processing**: WebSocket support for live updates during analysis

## Tech Stack

- **Backend**: Node.js with Express
- **Frontend**: Modern vanilla JavaScript with component-based architecture
- **AI**: Google Gemini API for intelligent analysis
- **Real-time**: Socket.io for WebSocket communication
- **Deployment**: Google Cloud Run (containerized)

## Project Structure

```
├── src/                    # Core application logic
│   ├── profile-calculator.js   # Financial profile analysis
│   ├── budget-algorithm.js     # Budget calculation engine
│   ├── advisor-flow.js         # Interactive advisor flow
│   ├── budget-setup-flow.js    # Budget setup wizard
│   └── data-upload-flow.js     # File upload processing
├── public/                 # Frontend assets
│   ├── index-modern.html       # Main application UI
│   ├── js/
│   │   ├── modern-app.js       # Main frontend application
│   │   └── debug.js            # Debug panel
│   └── css/
│       └── modern-styles.css   # Application styles
├── server.js               # Express server
└── package.json           # Dependencies
```

## Getting Started

### Prerequisites

- Node.js 18 or higher
- npm or yarn
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/genz-financial-agent.git
cd genz-financial-agent
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```bash
cp .env.example .env
```

4. Add your Gemini API key to `.env`:
```
GEMINI_API_KEY=your_api_key_here
```

5. Start the development server:
```bash
npm start
```

6. Open your browser to `http://localhost:8080`

## Usage

1. **Upload Financial Data**: 
   - Click "Upload Your Data" or "Load Demo Data"
   - Supported formats: JSON, CSV, XLSX

2. **Review Your Profile**: 
   - The AI analyzes your transactions
   - Creates a comprehensive financial profile

3. **Set Up Your Budget**:
   - Answer personalized questions
   - Review AI recommendations
   - Customize your budget

4. **Get Insights**:
   - View your spending archetype
   - Understand improvement areas
   - Track financial goals

## API Endpoints

- `POST /api/flow/init` - Initialize a new session
- `POST /api/upload/file/:sessionId` - Upload transaction data
- `GET /api/budget/setup/:sessionId` - Get budget setup flow
- `POST /api/budget/calculate/:sessionId` - Calculate budget
- `GET /api/profile/:sessionId` - Get financial profile

## Development

### Running Tests
```bash
npm test
```

### Linting
```bash
npm run lint
```

### Debug Mode
Add `?debug=true` to the URL to enable the debug panel

## Deployment

This application is designed to run on Google Cloud Platform. See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for detailed deployment instructions.

### Quick Deploy to Cloud Run
```bash
gcloud run deploy genz-financial-agent \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```

## Security Considerations

- Never commit API keys or `.env` files
- Use environment variables for sensitive data
- Enable CORS restrictions in production
- Implement rate limiting for API endpoints
- Use HTTPS in production

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with Google Gemini AI
- Designed for Gen Z financial empowerment
- Inspired by modern fintech applications

## Support

For issues and questions, please open an issue on GitHub.

---

**Note**: This is a demonstration project. Always consult with qualified financial advisors for important financial decisions.