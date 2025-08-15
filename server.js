require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { Server } = require('socket.io');
const http = require('http');
const path = require('path');
const fs = require('fs');

// Import our modules
const CompleteFinancialFlow = require('./src/complete-flow');
const DataUploadFlow = require('./src/data-upload-flow');
const ProfileGenerator = require('./src/profile-generator');
const BudgetAlgorithm = require('./src/budget-algorithm');
const DEFAULT_BUDGET_CONFIG = require('./src/budget-config');
const ProfileAdapter = require('./src/profile-adapter');
const AdvisorAPIV2 = require('./src/advisor-api-v2');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
const corsOptions = {
    origin: process.env.CORS_ORIGIN || true, // In production, set specific origin
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-socket-id']
};
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));

// Serve modern UI as default (before static files)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index-modern.html'));
});

// Serve other static files
app.use(express.static('public'));

// File upload configuration
// Use /tmp for App Engine (read-only filesystem)
const uploadDir = process.env.GAE_APPLICATION ? '/tmp' : 'uploads/';
const upload = multer({ 
    dest: uploadDir,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.json', '.csv', '.xlsx'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type'));
        }
    }
});

// Store active sessions
const sessions = new Map();
app.locals.sessions = sessions;

// Initialize Advisor V2 API
const advisorV2 = new AdvisorAPIV2();
app.use('/api/advisor-v2', advisorV2.router);

// API Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        version: '1.0.0',
        features: ['upload', 'profile', 'budget', 'realtime']
    });
});

// Favicon handler (prevents 404 error)
app.get('/favicon.ico', (req, res) => {
    res.status(204).end();
});

// Initialize flow
app.post('/api/flow/init', (req, res) => {
    const sessionId = generateSessionId();
    const apiKey = process.env.GEMINI_API_KEY;
    
    console.log('Initializing flow with session:', sessionId);
    
    const flow = new CompleteFinancialFlow(apiKey);
    sessions.set(sessionId, { flow, profile: null, budget: null });
    
    console.log('Session created successfully');
    
    res.json({ 
        success: true, 
        sessionId,
        message: 'Flow initialized'
    });
});

// Get upload interface
app.get('/api/upload/interface/:sessionId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    try {
        const uploadInterface = await session.flow.start();
        res.json(uploadInterface.steps.upload);
    } catch (error) {
        console.error('Error getting upload interface:', error);
        res.status(500).json({ error: 'Failed to get upload interface' });
    }
});

// Upload file
app.post('/api/upload/file/:sessionId', upload.single('file'), async (req, res) => {
    console.log('Upload request for session:', req.params.sessionId);
    console.log('File received:', req.file);
    
    const session = sessions.get(req.params.sessionId);
    if (!session) {
        console.error('Session not found:', req.params.sessionId);
        console.log('Available sessions:', Array.from(sessions.keys()));
        return res.status(404).json({ error: 'Session not found' });
    }
    
    try {
        const filePath = req.file.path;
        const originalName = req.file.originalname;
        const uploadFlow = new DataUploadFlow(process.env.GEMINI_API_KEY);
        
        // Emit progress via WebSocket
        const socketId = req.headers['x-socket-id'];
        const socket = io.sockets.sockets.get(socketId);
        
        if (socket) {
            uploadFlow.on('stateChange', (event) => {
                socket.emit('processing-state', event);
            });
            
            uploadFlow.on('stepProgress', (event) => {
                socket.emit('step-progress', event);
            });
        }
        
        // Validate file with original name for extension check
        const validation = await uploadFlow.validateFileWithName(filePath, originalName);
        if (!validation.valid) {
            fs.unlinkSync(filePath); // Clean up
            return res.status(400).json({ 
                success: false, 
                errors: validation.errors 
            });
        }
        
        // Process file with original name
        const result = await uploadFlow.processUploadWithName(filePath, originalName);
        
        if (result.success && result.profile) {
            session.profile = result.profile;
            fs.unlinkSync(filePath); // Clean up
            
            // Log profile structure for debugging
            console.log('Profile keys:', Object.keys(result.profile || {}));
            console.log('Has cashflow_vitals:', !!result.profile.cashflow_vitals);
            console.log('Has cashflowVitals:', !!result.profile.cashflowVitals);
            
            // Create summary
            const summary = {
                income: result.profile.cashflowVitals?.net_income_avg?.value || result.profile.cashflow_vitals?.net_income_avg?.value,
                expenses: ((result.profile.cashflowVitals?.fixed_costs_monthly?.value || result.profile.cashflow_vitals?.fixed_costs_monthly?.value || 0) + 
                          (result.profile.cashflowVitals?.discretionary_baseline?.value || result.profile.cashflow_vitals?.discretionary_baseline?.value || 0)),
                archetype: result.profile.llmInferences?.spending_archetype?.value || result.profile.llm_inferences?.spending_archetype?.value,
                savingsRate: result.profile.cashflowVitals?.savings_rate_current?.value || result.profile.cashflow_vitals?.savings_rate_current?.value
            };
            
            // Send both summary and full profile
            const response = {
                success: true,
                profile: result.profile,  // This IS the full profile
                summary: summary          // Separate summary for UI display
            };
            
            console.log('Sending response with full profile, keys:', Object.keys(result.profile || {}));
            res.json(response);
        } else {
            fs.unlinkSync(filePath); // Clean up
            res.status(500).json({ 
                success: false, 
                errors: result.errors 
            });
        }
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Load demo data
app.post('/api/upload/demo/:sessionId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    try {
        const socketId = req.headers['x-socket-id'];
        const socket = io.sockets.sockets.get(socketId);
        
        const uploadFlow = new DataUploadFlow(process.env.GEMINI_API_KEY);
        
        if (socket) {
            uploadFlow.on('stateChange', (event) => {
                socket.emit('processing-state', event);
            });
            
            uploadFlow.on('stepProgress', (event) => {
                socket.emit('step-progress', event);
            });
        }
        
        const result = await uploadFlow.loadDemoData();
        
        if (result.success) {
            session.profile = result.profile;
            
            res.json({
                success: true,
                isDemo: true,
                profile: {
                    summary: {
                        income: result.profile.cashflowVitals?.net_income_avg?.value,
                        expenses: (result.profile.cashflowVitals?.fixed_costs_monthly?.value || 0) + 
                                 (result.profile.cashflowVitals?.discretionary_baseline?.value || 0),
                        archetype: result.profile.llmInferences?.spending_archetype?.value,
                        savingsRate: result.profile.cashflowVitals?.savings_rate_current?.value
                    }
                }
            });
        } else {
            res.status(500).json({ 
                success: false, 
                errors: result.errors 
            });
        }
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get budget setup flow
app.get('/api/budget/setup/:sessionId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile) {
        return res.status(404).json({ error: 'Profile not found' });
    }
    
    const BudgetSetupFlow = require('./src/budget-setup-flow');
    // Adapt the profile to handle both naming conventions
    const adapter = new ProfileAdapter(session.profile);
    const adaptedProfile = adapter.getAdaptedProfile();
    const budgetFlow = new BudgetSetupFlow(adaptedProfile, DEFAULT_BUDGET_CONFIG);
    const flowSteps = await budgetFlow.startFlow(false);
    
    res.json(flowSteps);
});

// Calculate budget
app.post('/api/budget/calculate/:sessionId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile) {
        return res.status(404).json({ error: 'Profile not found' });
    }
    
    try {
        const adjustments = req.body.adjustments || {};
        const budgetAlgo = new BudgetAlgorithm(session.profile, DEFAULT_BUDGET_CONFIG);
        
        // Apply user adjustments
        if (adjustments.income) {
            session.profile.cashflowVitals.net_income_avg.value = adjustments.income;
        }
        
        const budget = budgetAlgo.calculateMonthlyBudget();
        const summary = budgetAlgo.getSummary();
        
        session.budget = budget;
        
        res.json({
            success: true,
            budget: summary
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get profile details
app.get('/api/profile/:sessionId', (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile) {
        return res.status(404).json({ error: 'Profile not found' });
    }
    
    const profile = session.profile;
    res.json({
        identity: profile.identityLocale,
        cashflow: profile.cashflowVitals,
        behavior: profile.behaviorPatterns,
        insights: profile.llmInferences,
        quality: profile.dataQuality
    });
});

// Advisor flow endpoints
app.get('/api/advisor-flow/:sessionId/state', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile) {
        return res.status(404).json({ error: 'Profile not found' });
    }
    
    try {
        const AdvisorFlow = require('./src/advisor-flow');
        
        // Initialize flow if not exists
        if (!session.advisorFlow) {
            // Adapt the profile to handle both naming conventions
            const adapter = new ProfileAdapter(session.profile);
            const adaptedProfile = adapter.getAdaptedProfile();
            session.advisorFlow = new AdvisorFlow(adaptedProfile, DEFAULT_BUDGET_CONFIG);
        }
        
        const stateData = session.advisorFlow.getCurrentStateData();
        res.json({ success: true, data: stateData });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Process advisor flow response
app.post('/api/advisor-flow/:sessionId/response', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.advisorFlow) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    try {
        const { state, response } = req.body;
        const nextState = await session.advisorFlow.processResponse(state, response);
        session.advisorFlow.currentState = nextState;
        
        res.json({ 
            success: true, 
            nextState,
            data: session.advisorFlow.getCurrentStateData()
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Enhanced budget flow endpoints (keeping for backwards compatibility)
app.get('/api/enhanced-flow/:sessionId/step/:stepId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile) {
        return res.status(404).json({ error: 'Profile not found' });
    }
    
    try {
        const EnhancedBudgetFlow = require('./src/enhanced-budget-flow');
        const enhancedFlow = new EnhancedBudgetFlow(session.profile, DEFAULT_BUDGET_CONFIG);
        
        // Initialize flow state if not exists
        if (!session.enhancedFlow) {
            session.enhancedFlow = enhancedFlow;
        }
        
        let stepData;
        switch(req.params.stepId) {
            case 'profile-review':
                stepData = session.enhancedFlow.getProfileReview();
                break;
            case 'missing-info':
                stepData = session.enhancedFlow.getMissingInfoStep();
                break;
            case 'recurring-bills':
                stepData = session.enhancedFlow.getRecurringBillsStep();
                break;
            case 'wants-needs':
                stepData = session.enhancedFlow.getWantsVsNeedsAnalysis();
                break;
            case 'financial-goals':
                stepData = session.enhancedFlow.getFinancialGoalsStep();
                break;
            case 'budget-preview':
                stepData = session.enhancedFlow.getBudgetPreview();
                break;
            case 'recommendations':
                stepData = session.enhancedFlow.getFinalRecommendations();
                break;
            default:
                return res.status(404).json({ error: 'Unknown step' });
        }
        
        res.json({ success: true, step: stepData });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Update enhanced flow data
app.post('/api/enhanced-flow/:sessionId/step/:stepId', async (req, res) => {
    const session = sessions.get(req.params.sessionId);
    if (!session || !session.profile || !session.enhancedFlow) {
        return res.status(404).json({ error: 'Session not found' });
    }
    
    try {
        const { responses } = req.body;
        
        // Store user responses
        if (!session.userResponses) {
            session.userResponses = {};
        }
        session.userResponses[req.params.stepId] = responses;
        
        // Update profile based on responses
        if (req.params.stepId === 'missing-info' && responses) {
            if (responses.employment_status) {
                session.profile.identityLocale.employment_status = { 
                    value: responses.employment_status, 
                    source: 'user_input', 
                    confidence: 1.0 
                };
            }
            if (responses.monthly_income) {
                session.profile.cashflowVitals.net_income_avg.value = parseFloat(responses.monthly_income);
                session.profile.cashflowVitals.net_income_avg.confidence = 1.0;
            }
        }
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// WebSocket for real-time updates
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    socket.on('join-session', (sessionId) => {
        socket.join(`session-${sessionId}`);
        socket.emit('joined', { sessionId, socketId: socket.id });
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Helper functions
function generateSessionId() {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Error:', error);
    res.status(500).json({ 
        success: false, 
        error: error.message 
    });
});

// Start server
const PORT = process.env.PORT || 8080; // Cloud Run uses PORT env variable, default to 8080
const HOST = '0.0.0.0'; // Important for Cloud Run
server.listen(PORT, HOST, () => {
    console.log(`
    ╔════════════════════════════════════════╗
    ║                                        ║
    ║   💰 Gen Z Financial Agent Server      ║
    ║                                        ║
    ║   Running on: http://localhost:${PORT}    ║
    ║                                        ║
    ║   API Docs: http://localhost:${PORT}/api ║
    ║                                        ║
    ╚════════════════════════════════════════╝
    `);
});