const DataUploadFlow = require('./data-upload-flow');
const BudgetSetupFlow = require('./budget-setup-flow');
const BudgetAlgorithm = require('./budget-algorithm');
const DEFAULT_BUDGET_CONFIG = require('./budget-config');

class CompleteFinancialFlow {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.uploadFlow = new DataUploadFlow(apiKey);
        this.budgetFlow = null;
        this.currentStep = 'upload';
        this.profile = null;
        this.budget = null;
    }

    async start(options = {}) {
        const flow = {
            current_step: this.currentStep,
            steps: {
                upload: await this.handleUploadStep(options),
                processing: null,
                budget_setup: null,
                complete: null
            }
        };

        return flow;
    }

    async handleUploadStep(options) {
        const uploadInterface = this.uploadFlow.getUploadInterface();
        
        // Listen for processing state changes
        this.uploadFlow.on('stateChange', (event) => {
            this.handleProcessingState(event);
        });

        this.uploadFlow.on('stepProgress', (event) => {
            this.handleStepProgress(event);
        });

        return {
            ...uploadInterface,
            demo_available: true,
            actions: {
                upload_file: async (filePath) => await this.processFile(filePath),
                load_demo: async () => await this.loadDemo(),
                manual_entry: () => this.startManualEntry()
            }
        };
    }

    async processFile(filePath) {
        this.currentStep = 'processing';
        
        // Validate file first
        const validation = await this.uploadFlow.validateFile(filePath);
        
        if (!validation.valid) {
            return {
                success: false,
                errors: validation.errors,
                step: 'upload'
            };
        }

        // Show validation success briefly
        const validationSuccess = {
            type: 'validation_success',
            title: '✅ File Valid',
            details: validation.fileInfo,
            transitioning_to: 'processing'
        };

        // Start processing with loading states
        const processingResult = await this.uploadFlow.processUpload(filePath);
        
        if (processingResult.success) {
            this.profile = processingResult.profile;
            this.currentStep = 'budget_setup';
            
            // Initialize budget setup flow
            this.budgetFlow = new BudgetSetupFlow(this.profile, DEFAULT_BUDGET_CONFIG);
            
            return {
                success: true,
                profile_ready: true,
                next_step: 'budget_setup',
                transition: await this.startBudgetSetup()
            };
        } else {
            return {
                success: false,
                errors: processingResult.errors,
                retry_available: true
            };
        }
    }

    async loadDemo() {
        this.currentStep = 'processing';
        
        const demoConfirm = this.uploadFlow.getDemoData();
        
        // If confirmed, load demo data
        const processingResult = await this.uploadFlow.loadDemoData();
        
        if (processingResult.success) {
            this.profile = processingResult.profile;
            this.currentStep = 'budget_setup';
            
            this.budgetFlow = new BudgetSetupFlow(this.profile, DEFAULT_BUDGET_CONFIG);
            
            return {
                success: true,
                is_demo: true,
                profile_ready: true,
                next_step: 'budget_setup',
                transition: await this.startBudgetSetup()
            };
        }
        
        return processingResult;
    }

    startManualEntry() {
        return this.uploadFlow.getManualEntryInterface();
    }

    async startBudgetSetup() {
        if (!this.profile) {
            return {
                error: 'No profile available',
                action: 'return_to_upload'
            };
        }

        const budgetSteps = await this.budgetFlow.startFlow(false);
        
        return {
            type: 'budget_setup_flow',
            profile_loaded: true,
            steps: budgetSteps,
            navigation: {
                current: 'intro',
                next: 'profile_overview',
                progress: 0
            }
        };
    }

    handleProcessingState(event) {
        // This would emit to UI in real implementation
        console.log(`Processing State: ${event.state}`);
        
        // Format for UI display
        const uiState = {
            state: event.state,
            ...event.data,
            timestamp: new Date().toISOString()
        };
        
        // In real app, this would update the UI
        this.displayProcessingState(uiState);
    }

    handleStepProgress(event) {
        // Update specific step in the UI
        console.log(`Step Progress: ${event.state} - ${event.stepId} - ${event.complete ? '✓' : '...'}`);
    }

    displayProcessingState(state) {
        // Console visualization of loading states
        const states = this.uploadFlow.getLoadingStates();
        const currentState = states[state.state];
        
        if (!currentState) return;
        
        console.log('\n' + '='.repeat(50));
        console.log(`${currentState.icon} ${currentState.title}`);
        console.log(currentState.subtitle);
        
        if (currentState.progress !== 'indeterminate') {
            const progressBar = this.uploadFlow.getProgressBar(currentState.progress);
            console.log(progressBar.display);
        }
        
        if (currentState.steps) {
            console.log('\nSteps:');
            currentState.steps.forEach(step => {
                const icon = step.complete ? '✅' : '⏳';
                console.log(`  ${icon} ${step.label}`);
            });
        }
        
        if (state.state === 'complete' && state.summary) {
            console.log('\n📊 Summary:');
            state.summary.quick_stats.forEach(stat => {
                console.log(`  ${stat.icon} ${stat.label}: ${stat.value}`);
            });
        }
        
        console.log('='.repeat(50));
    }

    async completeBudgetSetup(budgetData) {
        // Create final budget using the algorithm
        const budgetAlgo = new BudgetAlgorithm(this.profile, DEFAULT_BUDGET_CONFIG);
        
        // Apply user's confirmations and adjustments
        if (budgetData.adjustments) {
            this.applyUserAdjustments(budgetAlgo, budgetData.adjustments);
        }
        
        this.budget = budgetAlgo.calculateMonthlyBudget();
        
        return {
            type: 'setup_complete',
            success: true,
            profile: this.profile,
            budget: this.budget,
            summary: budgetAlgo.getSummary(),
            activation_time: new Date().toISOString(),
            next_actions: [
                {
                    label: 'View Dashboard',
                    action: 'open_dashboard'
                },
                {
                    label: 'Configure Notifications',
                    action: 'setup_notifications'
                },
                {
                    label: 'Connect Bank Account',
                    action: 'connect_bank'
                }
            ]
        };
    }

    applyUserAdjustments(budgetAlgo, adjustments) {
        // Apply user's confirmed values
        if (adjustments.income) {
            budgetAlgo.budget.NI = adjustments.income;
        }
        
        if (adjustments.savings_rate) {
            budgetAlgo.config.savings.default_floor = adjustments.savings_rate / 100;
        }
        
        if (adjustments.goals) {
            // Adjust budget based on selected goals
            adjustments.goals.forEach(goal => {
                switch(goal) {
                    case 'emergency_fund':
                        budgetAlgo.config.savings.default_floor += 0.05;
                        break;
                    case 'pay_debt':
                        budgetAlgo.config.savings.debt_diversion_rate = 0.7;
                        break;
                    case 'control_spending':
                        budgetAlgo.config.overspend.grace_bucket_percent = 0.03;
                        break;
                }
            });
        }
        
        if (adjustments.personalization) {
            const { nudges_level, protections } = adjustments.personalization;
            
            if (nudges_level) {
                budgetAlgo.profile.preferencesGuardrails.nudges_level.value = nudges_level;
            }
            
            if (protections) {
                // Apply protection settings
                budgetAlgo.config.forecast.autofreeze_threshold = 
                    protections.late_night_freeze ? 1.0 : 1.2;
            }
        }
    }

    getFlowProgress() {
        const steps = ['upload', 'processing', 'budget_setup', 'complete'];
        const currentIndex = steps.indexOf(this.currentStep);
        
        return {
            current_step: this.currentStep,
            progress_percentage: ((currentIndex + 1) / steps.length) * 100,
            steps_completed: currentIndex,
            total_steps: steps.length,
            step_details: steps.map((step, index) => ({
                name: step,
                status: index < currentIndex ? 'complete' : 
                       index === currentIndex ? 'active' : 'pending',
                icon: this.getStepIcon(step)
            }))
        };
    }

    getStepIcon(step) {
        const icons = {
            upload: '📤',
            processing: '⚙️',
            budget_setup: '📊',
            complete: '✅'
        };
        return icons[step] || '○';
    }
}

module.exports = CompleteFinancialFlow;