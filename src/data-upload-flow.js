const fs = require('fs');
const path = require('path');
const ProfileGenerator = require('./profile-generator');
const { EventEmitter } = require('events');

class DataUploadFlow extends EventEmitter {
    constructor(apiKey) {
        super();
        this.apiKey = apiKey;
        this.supportedFormats = ['.json', '.csv', '.xlsx'];
        this.maxFileSize = 10 * 1024 * 1024; // 10MB
        this.uploadedFiles = [];
        this.processingState = 'idle';
        this.processingSteps = [];
        this.profile = null;
    }

    getUploadInterface() {
        return {
            type: 'upload',
            title: '📁 Upload Your Financial Data',
            subtitle: 'We support multiple formats and keep your data secure',
            
            upload_options: [
                {
                    id: 'file_upload',
                    type: 'file',
                    icon: '📤',
                    title: 'Upload Files',
                    description: 'JSON, CSV, or Excel files',
                    accept: this.supportedFormats.join(','),
                    multiple: true,
                    max_size: this.maxFileSize,
                    instructions: [
                        'Select one or more transaction files',
                        'Files should contain date, amount, and description',
                        'Maximum 10MB per file'
                    ]
                },
                {
                    id: 'bank_connect',
                    type: 'integration',
                    icon: '🏦',
                    title: 'Connect Bank',
                    description: 'Secure connection to your bank',
                    coming_soon: true,
                    banks: ['工商银行', '建设银行', '支付宝', '微信支付']
                },
                {
                    id: 'manual_entry',
                    type: 'manual',
                    icon: '✍️',
                    title: 'Manual Entry',
                    description: 'Enter transactions manually',
                    action: 'open_manual_entry'
                },
                {
                    id: 'demo_data',
                    type: 'demo',
                    icon: '🎮',
                    title: 'Try Demo',
                    description: 'Use sample data to explore',
                    action: 'load_demo_data',
                    instant: true
                }
            ],
            
            privacy_notice: {
                icon: '🔒',
                title: 'Your Privacy Matters',
                points: [
                    'Data processed locally on your device',
                    'AI analysis uses secure API',
                    'We never store your financial data',
                    'You can delete everything anytime'
                ]
            },
            
            help_section: {
                title: 'Data Format Help',
                examples: [
                    {
                        format: 'JSON',
                        sample: '[\n  {"date": "2024-01-15", "amount": 52.30, "description": "Grocery Store"},\n  {"date": "2024-01-16", "amount": -1500, "description": "Salary"}\n]'
                    },
                    {
                        format: 'CSV',
                        sample: 'Date,Amount,Description\n2024-01-15,52.30,Grocery Store\n2024-01-16,-1500,Salary'
                    }
                ]
            }
        };
    }

    async validateFileWithName(filePath, originalName) {
        return this.validateFile(filePath, originalName);
    }

    async validateFile(filePath, originalName = null) {
        const validation = {
            valid: true,
            errors: [],
            warnings: [],
            fileInfo: {}
        };

        try {
            // Check file exists
            if (!fs.existsSync(filePath)) {
                validation.valid = false;
                validation.errors.push('File not found');
                return validation;
            }

            // Check file size
            const stats = fs.statSync(filePath);
            validation.fileInfo.size = stats.size;
            validation.fileInfo.name = originalName || path.basename(filePath);
            validation.fileInfo.extension = path.extname(originalName || filePath).toLowerCase();

            if (stats.size > this.maxFileSize) {
                validation.valid = false;
                validation.errors.push(`File too large (${(stats.size / 1024 / 1024).toFixed(2)}MB). Maximum is 10MB`);
                return validation;
            }

            // Check file format
            if (!this.supportedFormats.includes(validation.fileInfo.extension)) {
                validation.valid = false;
                validation.errors.push(`Unsupported format. Please use: ${this.supportedFormats.join(', ')}`);
                return validation;
            }

            // Validate content structure
            if (validation.fileInfo.extension === '.json') {
                const content = fs.readFileSync(filePath, 'utf8');
                try {
                    const data = JSON.parse(content);
                    
                    if (!Array.isArray(data)) {
                        validation.errors.push('JSON must be an array of transactions');
                        validation.valid = false;
                    } else {
                        validation.fileInfo.transactionCount = data.length;
                        
                        // Check for required fields
                        if (data.length > 0) {
                            const sample = data[0];
                            const hasDate = sample.occurred_date || sample.date || sample.occurred_time;
                            const hasAmount = sample.amount !== undefined;
                            
                            if (!hasDate) validation.warnings.push('Date field not found in standard format');
                            if (!hasAmount) validation.warnings.push('Amount field not found');
                            
                            // Detect date range
                            const dates = data.map(t => new Date(t.occurred_date || t.date || t.occurred_time))
                                            .filter(d => !isNaN(d));
                            if (dates.length > 0) {
                                dates.sort((a, b) => a - b);
                                validation.fileInfo.dateRange = {
                                    start: dates[0].toISOString().split('T')[0],
                                    end: dates[dates.length - 1].toISOString().split('T')[0]
                                };
                            }
                        }
                    }
                } catch (e) {
                    validation.valid = false;
                    validation.errors.push('Invalid JSON format: ' + e.message);
                }
            }

        } catch (error) {
            validation.valid = false;
            validation.errors.push('Error reading file: ' + error.message);
        }

        return validation;
    }

    getLoadingStates() {
        return {
            uploading: {
                title: '📤 Uploading Files',
                subtitle: 'Securely transferring your data...',
                progress: 'indeterminate',
                icon: '📤',
                animation: 'pulse'
            },
            
            validating: {
                title: '🔍 Validating Data',
                subtitle: 'Checking file format and structure...',
                progress: 10,
                icon: '🔍',
                animation: 'spin'
            },
            
            parsing: {
                title: '📊 Parsing Transactions',
                subtitle: 'Reading {count} transactions...',
                progress: 25,
                icon: '📊',
                animation: 'spin',
                details: []
            },
            
            analyzing_basic: {
                title: '🧮 Calculating Metrics',
                subtitle: 'Analyzing spending patterns...',
                progress: 40,
                icon: '🧮',
                animation: 'pulse',
                steps: [
                    { id: 'income', label: 'Detecting income', complete: false },
                    { id: 'categories', label: 'Categorizing expenses', complete: false },
                    { id: 'patterns', label: 'Finding patterns', complete: false },
                    { id: 'bills', label: 'Identifying bills', complete: false }
                ]
            },
            
            ai_processing: {
                title: '🤖 AI Analysis',
                subtitle: 'Understanding your financial behavior...',
                progress: 60,
                icon: '🤖',
                animation: 'pulse',
                steps: [
                    { id: 'personality', label: 'Analyzing spending personality', complete: false },
                    { id: 'risks', label: 'Identifying risk patterns', complete: false },
                    { id: 'opportunities', label: 'Finding opportunities', complete: false },
                    { id: 'recommendations', label: 'Generating insights', complete: false }
                ]
            },
            
            generating_profile: {
                title: '✨ Creating Profile',
                subtitle: 'Building your personalized financial profile...',
                progress: 85,
                icon: '✨',
                animation: 'spin'
            },
            
            complete: {
                title: '✅ Analysis Complete!',
                subtitle: 'Your financial profile is ready',
                progress: 100,
                icon: '✅',
                animation: 'none',
                summary: null
            },
            
            error: {
                title: '❌ Processing Error',
                subtitle: 'Something went wrong',
                progress: 0,
                icon: '❌',
                animation: 'none',
                error: null,
                retry_action: 'retry_upload'
            }
        };
    }

    async processUploadWithName(filePath, originalName, options = {}) {
        return this.processUpload(filePath, { ...options, originalName });
    }

    async processUpload(filePath, options = {}) {
        const states = this.getLoadingStates();
        const results = {
            success: false,
            profile: null,
            errors: [],
            processingLog: []
        };

        try {
            // Step 1: Validation
            this.updateState('validating', states.validating);
            const validation = await this.validateFile(filePath, options.originalName);
            
            if (!validation.valid) {
                throw new Error(validation.errors.join('; '));
            }
            
            results.processingLog.push({
                step: 'validation',
                status: 'success',
                details: validation.fileInfo
            });

            // Step 2: Parsing
            const parsingState = { ...states.parsing };
            parsingState.subtitle = parsingState.subtitle.replace('{count}', validation.fileInfo.transactionCount || 'your');
            this.updateState('parsing', parsingState);
            
            await this.simulateDelay(1000); // Simulate parsing time
            
            // Step 3: Basic Analysis
            this.updateState('analyzing_basic', states.analyzing_basic);
            
            // Simulate step completion
            for (let step of states.analyzing_basic.steps) {
                await this.simulateDelay(500);
                step.complete = true;
                this.updateStepProgress('analyzing_basic', step.id, true);
            }
            
            // Step 4: Generate Profile
            this.updateState('generating_profile', states.generating_profile);
            
            const generator = new ProfileGenerator(this.apiKey);
            const profile = await generator.generateProfile(filePath);
            
            // Step 5: AI Analysis (if API key available)
            if (this.apiKey) {
                this.updateState('ai_processing', states.ai_processing);
                
                for (let step of states.ai_processing.steps) {
                    await this.simulateDelay(800);
                    step.complete = true;
                    this.updateStepProgress('ai_processing', step.id, true);
                }
            }
            
            // Step 6: Complete
            const completeState = { ...states.complete };
            completeState.summary = this.generateProcessingSummary(profile, validation.fileInfo);
            this.updateState('complete', completeState);
            
            results.success = true;
            results.profile = profile;
            this.profile = profile;
            
        } catch (error) {
            const errorState = { ...states.error };
            errorState.error = error.message;
            errorState.subtitle = error.message;
            this.updateState('error', errorState);
            
            results.errors.push(error.message);
        }

        return results;
    }

    updateState(state, data) {
        this.processingState = state;
        this.emit('stateChange', { state, data });
    }

    updateStepProgress(state, stepId, complete) {
        this.emit('stepProgress', { state, stepId, complete });
    }

    async simulateDelay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    generateProcessingSummary(profile, fileInfo) {
        const income = profile.cashflowVitals?.net_income_avg?.value || 0;
        const expenses = (profile.cashflowVitals?.fixed_costs_monthly?.value || 0) + 
                        (profile.cashflowVitals?.discretionary_baseline?.value || 0);
        const archetype = profile.llmInferences?.spending_archetype?.value || 'Unknown';
        
        return {
            quick_stats: [
                {
                    label: 'Transactions Analyzed',
                    value: fileInfo.transactionCount || 0,
                    icon: '📊'
                },
                {
                    label: 'Date Range',
                    value: fileInfo.dateRange ? 
                        `${fileInfo.dateRange.start} to ${fileInfo.dateRange.end}` : 
                        'Unknown',
                    icon: '📅'
                },
                {
                    label: 'Monthly Cash Flow',
                    value: `¥${(income - expenses).toFixed(2)}`,
                    icon: '💰',
                    trend: income > expenses ? 'positive' : 'negative'
                },
                {
                    label: 'Spending Personality',
                    value: archetype,
                    icon: '🎭'
                }
            ],
            
            insights_preview: [
                'Financial profile created successfully',
                `Identified as ${archetype}`,
                profile.llmInferences?.life_event_flags?.length > 0 ? 
                    `Detected ${profile.llmInferences.life_event_flags.length} life events` : 
                    null
            ].filter(Boolean),
            
            next_action: {
                label: 'Continue to Budget Setup',
                action: 'start_budget_setup'
            }
        };
    }

    getDemoData() {
        return {
            type: 'demo_confirm',
            title: '🎮 Load Demo Data?',
            description: 'This will load sample transaction data so you can explore the app',
            benefits: [
                '348 real transactions to analyze',
                'See all features in action',
                'No personal data needed',
                'Can switch to real data anytime'
            ],
            actions: [
                {
                    label: 'Load Demo Data',
                    action: 'confirm_demo',
                    primary: true
                },
                {
                    label: 'Upload My Data',
                    action: 'back_to_upload'
                }
            ]
        };
    }

    async loadDemoData() {
        const demoFilePath = path.join(__dirname, '../data/samples/800028445.json');
        return await this.processUpload(demoFilePath, { isDemo: true });
    }

    getManualEntryInterface() {
        return {
            type: 'manual_entry',
            title: '✍️ Manual Transaction Entry',
            description: 'Add your recent transactions manually',
            
            quick_add: {
                title: 'Quick Add Transaction',
                fields: [
                    {
                        id: 'date',
                        label: 'Date',
                        type: 'date',
                        required: true,
                        default: new Date().toISOString().split('T')[0]
                    },
                    {
                        id: 'amount',
                        label: 'Amount',
                        type: 'number',
                        required: true,
                        placeholder: '0.00',
                        prefix: '¥',
                        help: 'Positive for income, negative for expense'
                    },
                    {
                        id: 'description',
                        label: 'Description',
                        type: 'text',
                        required: true,
                        placeholder: 'e.g., Grocery shopping'
                    },
                    {
                        id: 'category',
                        label: 'Category',
                        type: 'select',
                        options: [
                            '餐饮', '交通', '购物', '娱乐', 
                            '医疗', '教育', '房租', '工资', '其他'
                        ]
                    }
                ],
                
                actions: [
                    {
                        label: 'Add & Continue',
                        action: 'add_transaction',
                        shortcut: 'Ctrl+Enter'
                    },
                    {
                        label: 'Add & Finish',
                        action: 'add_and_finish'
                    }
                ]
            },
            
            bulk_entry: {
                title: 'Paste Multiple Transactions',
                description: 'Copy from your banking app or spreadsheet',
                format_hint: 'One transaction per line: Date, Amount, Description',
                textarea: {
                    placeholder: '2024-01-15, -52.30, Coffee Shop\n2024-01-16, 1500, Salary\n...',
                    rows: 10
                },
                action: {
                    label: 'Import All',
                    action: 'bulk_import'
                }
            },
            
            transaction_list: {
                title: 'Added Transactions',
                count: 0,
                items: [],
                minimum_hint: 'Add at least 10 transactions for better analysis'
            },
            
            actions: [
                {
                    label: 'Process Transactions',
                    action: 'process_manual',
                    disabled: true,
                    disabled_reason: 'Add at least 10 transactions'
                },
                {
                    label: 'Cancel',
                    action: 'cancel_manual'
                }
            ]
        };
    }

    getProgressBar(progress) {
        const width = 40;
        const filled = Math.round((progress / 100) * width);
        const empty = width - filled;
        
        return {
            bar: '█'.repeat(filled) + '░'.repeat(empty),
            percentage: `${progress}%`,
            display: `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${progress}%`
        };
    }
}

module.exports = DataUploadFlow;