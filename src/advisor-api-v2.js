/**
 * Advisor API V2 - Backend endpoints for intelligent advisor
 */

const express = require('express');
const AdvisorEngineV2 = require('./advisor-engine-v2');
const ProfileAdapter = require('./profile-adapter');

class AdvisorAPIV2 {
    constructor() {
        this.router = express.Router();
        this.sessions = new Map();
        this.setupRoutes();
    }
    
    setupRoutes() {
        // Initialize advisor session
        this.router.post('/init/:sessionId', this.initSession.bind(this));
        
        // Get current step
        this.router.get('/step/:sessionId', this.getCurrentStep.bind(this));
        
        // Submit response
        this.router.post('/respond/:sessionId', this.submitResponse.bind(this));
        
        // Skip step
        this.router.post('/skip/:sessionId', this.skipStep.bind(this));
        
        // Get prefill data
        this.router.get('/prefill/:sessionId/:field', this.getPrefillData.bind(this));
        
        // Finalize budget
        this.router.post('/finalize/:sessionId', this.finalizeBudget.bind(this));
        
        // Get intelligence summary
        this.router.get('/intelligence/:sessionId', this.getIntelligence.bind(this));
    }
    
    async initSession(req, res) {
        const { sessionId } = req.params;
        const session = req.app.locals.sessions?.get(sessionId);
        
        console.log('\n=== ADVISOR V2 API: INIT SESSION ===');
        console.log('Session ID:', sessionId);
        
        if (!session || !session.profile) {
            console.error('Session not found or profile not loaded');
            return res.status(404).json({ 
                error: 'Session not found or profile not loaded' 
            });
        }
        
        console.log('Profile found, analyzing data...');
        
        try {
            // Adapt profile for both naming conventions
            const adapter = new ProfileAdapter(session.profile);
            const adaptedProfile = adapter.getAdaptedProfile();
            
            // Create advisor engine
            const engine = new AdvisorEngineV2(adaptedProfile);
            
            console.log('=== PROFILE INTELLIGENCE ===');
            console.log('Archetype:', engine.intelligence.archetype);
            console.log('Income:', engine.intelligence.netIncome);
            console.log('Essential costs:', engine.intelligence.essentialBaseline);
            console.log('Fixed bills:', engine.intelligence.fixedBills);
            console.log('Debt payments:', engine.intelligence.debtPayments);
            console.log('Confidence:', engine.intelligence.confidence);
            
            // Store engine in session
            this.sessions.set(sessionId, {
                engine,
                startTime: Date.now(),
                responses: {}
            });
            
            // Get all steps
            const steps = engine.getSteps();
            console.log('Generated', steps.length, 'advisor steps');
            
            // Return initial data
            res.json({
                success: true,
                steps: steps.map(this.sanitizeStep),
                intelligence: this.getIntelligenceSummary(engine),
                totalSteps: steps.length
            });
        } catch (error) {
            console.error('Failed to initialize advisor:', error);
            res.status(500).json({ 
                error: 'Failed to initialize advisor' 
            });
        }
    }
    
    getCurrentStep(req, res) {
        const { sessionId } = req.params;
        const session = this.sessions.get(sessionId);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        const steps = session.engine.getSteps();
        const currentStep = steps[session.engine.state.currentStep];
        
        res.json({
            success: true,
            step: this.sanitizeStep(currentStep),
            stepNumber: session.engine.state.currentStep + 1,
            totalSteps: steps.length,
            canGoBack: session.engine.state.currentStep > 0
        });
    }
    
    submitResponse(req, res) {
        const { sessionId } = req.params;
        const { stepId, response } = req.body;
        const session = this.sessions.get(sessionId);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        try {
            // Store response
            session.engine.state.responses[stepId] = response;
            session.responses[stepId] = response;
            
            // Advance to next step
            session.engine.state.currentStep++;
            
            // Get next step
            const steps = session.engine.getSteps();
            const nextStep = steps[session.engine.state.currentStep];
            
            // Check if we should auto-skip
            if (nextStep && nextStep.type === 'skip') {
                session.engine.state.skipLog.push({
                    stepId: nextStep.id,
                    reason: nextStep.skipReason
                });
                session.engine.state.currentStep++;
            }
            
            res.json({
                success: true,
                nextStep: this.sanitizeStep(steps[session.engine.state.currentStep]),
                progress: {
                    current: session.engine.state.currentStep + 1,
                    total: steps.length
                }
            });
        } catch (error) {
            console.error('Failed to submit response:', error);
            res.status(500).json({ 
                error: 'Failed to process response' 
            });
        }
    }
    
    skipStep(req, res) {
        const { sessionId } = req.params;
        const { reason } = req.body;
        const session = this.sessions.get(sessionId);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        const steps = session.engine.getSteps();
        const currentStep = steps[session.engine.state.currentStep];
        
        // Log the skip
        session.engine.state.skipLog.push({
            stepId: currentStep.id,
            reason: reason || 'User skipped',
            timestamp: Date.now()
        });
        
        // Advance
        session.engine.state.currentStep++;
        
        res.json({
            success: true,
            nextStep: this.sanitizeStep(steps[session.engine.state.currentStep])
        });
    }
    
    getPrefillData(req, res) {
        const { sessionId, field } = req.params;
        const session = this.sessions.get(sessionId);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        try {
            // Get prefill data for specific field
            const prefillMethods = {
                'income': () => session.engine.getConservativeIncome(),
                'bills': () => session.engine.extractFixedBills(),
                'essentials': () => session.engine.calculateEssentialBaselines(),
                'debts': () => session.engine.extractDebts(),
                'irregulars': () => session.engine.detectIrregulars(),
                'savings': () => session.engine.calculateSavingsRecommendation(),
                'guardrails': () => session.engine.recommendGuardrails()
            };
            
            const method = prefillMethods[field];
            if (!method) {
                return res.status(400).json({ error: 'Unknown field' });
            }
            
            const data = method();
            
            res.json({
                success: true,
                field,
                data,
                confidence: session.engine.intelligence.confidence
            });
        } catch (error) {
            console.error('Failed to get prefill data:', error);
            res.status(500).json({ 
                error: 'Failed to get prefill data' 
            });
        }
    }
    
    async finalizeBudget(req, res) {
        const { sessionId } = req.params;
        const { responses } = req.body;
        const session = this.sessions.get(sessionId);
        
        console.log('\n=== FINALIZING BUDGET ===');
        console.log('Session ID:', sessionId);
        console.log('User responses:', responses);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        try {
            // Merge all responses
            const finalResponses = {
                ...session.responses,
                ...responses
            };
            
            console.log('\n=== BUDGET INPUTS ===');
            console.log('Final responses:', finalResponses);
            
            // Update engine state
            session.engine.state.responses = finalResponses;
            
            // Calculate final allocation
            const allocation = session.engine.calculateSmartAllocation();
            
            console.log('\n=== BUDGET CALCULATION ===');
            console.log('Income:', allocation.income);
            console.log('Savings:', allocation.savings);
            console.log('Essentials:', allocation.essentials);
            console.log('Sinking funds:', allocation.sinking);
            console.log('Debt minimum:', allocation.debtMin);
            console.log('Monthly wants:', allocation.monthlyWants);
            console.log('Weekly wants:', allocation.weeklyWants);
            console.log('\nWeekly distribution:', allocation.weeklyDistribution);
            console.log('\nWant categories:', allocation.wantCategories);
            
            // Verify calculation
            const totalAllocated = allocation.savings + allocation.essentials + allocation.sinking + allocation.debtMin + allocation.monthlyWants;
            console.log('\n=== VERIFICATION ===');
            console.log('Total allocated:', totalAllocated);
            console.log('Income:', allocation.income);
            console.log('Difference:', allocation.income - totalAllocated);
            
            // Generate commitment summary
            const commitment = session.engine.generateCommitmentSummary();
            
            // Create budget object
            const budget = {
                weeklyBudget: allocation.weeklyWants,
                monthlyBreakdown: {
                    income: allocation.income,
                    savings: allocation.savings,
                    essentials: allocation.essentials,
                    sinking: allocation.sinking,
                    debt: allocation.debtMin,
                    wants: allocation.monthlyWants
                },
                weeklyDistribution: allocation.weeklyDistribution,
                categories: allocation.wantCategories,
                guardrails: {
                    strictness: finalResponses.strictness || 'balanced',
                    temptationWindows: session.engine.intelligence.temptationWindows,
                    speedBumps: finalResponses.speedBumps || []
                },
                intelligence: {
                    archetype: session.engine.intelligence.archetype,
                    adherenceStyle: session.engine.intelligence.adherenceStyle,
                    primaryFocus: finalResponses.primaryFocus,
                    savingsGoal: finalResponses.savingsGoal
                },
                commitment,
                createdAt: new Date().toISOString()
            };
            
            // Store budget in main session
            const mainSession = req.app.locals.sessions?.get(sessionId);
            if (mainSession) {
                mainSession.budget = budget;
                mainSession.budgetV2 = true;
            }
            
            res.json({
                success: true,
                budget,
                weeklyBudget: allocation.weeklyWants,
                dashboardUrl: `/dashboard/${sessionId}`
            });
        } catch (error) {
            console.error('Failed to finalize budget:', error);
            res.status(500).json({ 
                error: 'Failed to create budget' 
            });
        }
    }
    
    getIntelligence(req, res) {
        const { sessionId } = req.params;
        const session = this.sessions.get(sessionId);
        
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        res.json({
            success: true,
            intelligence: this.getIntelligenceSummary(session.engine)
        });
    }
    
    // Helper methods
    sanitizeStep(step) {
        if (!step) return null;
        
        // Remove internal methods and circular references
        const clean = { ...step };
        delete clean.engine;
        delete clean._internal;
        
        return clean;
    }
    
    getIntelligenceSummary(engine) {
        const intel = engine.intelligence;
        
        return {
            profile: {
                archetype: intel.archetype,
                adherenceStyle: intel.adherenceStyle,
                incomeStability: intel.incomeStability,
                confidence: intel.confidence
            },
            risks: {
                endOfCycleSqueeze: intel.endOfCycleSqueeze,
                hasHighAPRDebt: intel.hasHighAPRDebt,
                subscriptionBloat: intel.subscriptionBloat > 0.3,
                temptationWindows: intel.temptationWindows.length
            },
            recommendations: {
                payFrequency: intel.payFrequency,
                emergencyGap: intel.emergencyGap,
                savingsTarget: Math.round(intel.netIncome.value * 0.15)
            },
            dataQuality: {
                coverage: intel.coverage90d,
                confidence: intel.confidence
            }
        };
    }
}

module.exports = AdvisorAPIV2;