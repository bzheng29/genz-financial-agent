require('dotenv').config();
const CompleteFinancialFlow = require('./src/complete-flow');
const DataUploadFlow = require('./src/data-upload-flow');
const path = require('path');

async function testCompleteFlow() {
    console.log('\n' + '='.repeat(80));
    console.log('   🚀 COMPLETE FINANCIAL AGENT FLOW TEST');
    console.log('='.repeat(80));
    
    const apiKey = process.env.GEMINI_API_KEY;
    const flow = new CompleteFinancialFlow(apiKey);
    
    // Step 1: Show Upload Interface
    console.log('\n' + '─'.repeat(80));
    console.log('STEP 1: DATA UPLOAD INTERFACE');
    console.log('─'.repeat(80));
    
    const uploadStep = await flow.start();
    displayUploadInterface(uploadStep.steps.upload);
    
    // Step 2: Simulate Loading Demo Data
    console.log('\n' + '─'.repeat(80));
    console.log('STEP 2: LOADING DEMO DATA (with loading states)');
    console.log('─'.repeat(80));
    
    console.log('\n🎮 User selects: Load Demo Data');
    console.log('Starting processing with loading states...\n');
    
    // Create a separate upload flow to show loading states
    const uploadFlow = new DataUploadFlow(apiKey);
    
    // Subscribe to state changes for visualization
    let lastState = null;
    uploadFlow.on('stateChange', (event) => {
        if (event.state !== lastState) {
            displayLoadingState(event);
            lastState = event.state;
        }
    });
    
    uploadFlow.on('stepProgress', (event) => {
        console.log(`  ↳ ${event.stepId}: ✓`);
    });
    
    // Process demo file
    const demoFile = path.join(__dirname, 'data/samples/800028445.json');
    const processingResult = await uploadFlow.processUpload(demoFile);
    
    if (processingResult.success) {
        console.log('\n✅ Profile processing complete!');
        
        // Step 3: Budget Setup Flow
        console.log('\n' + '─'.repeat(80));
        console.log('STEP 3: TRANSITIONING TO BUDGET SETUP');
        console.log('─'.repeat(80));
        
        // Initialize budget flow with the profile
        flow.profile = processingResult.profile;
        const budgetSetup = await flow.startBudgetSetup();
        
        console.log('\n📊 Budget Setup Flow Ready');
        console.log('Profile loaded with:');
        console.log(`  • Spending Personality: ${flow.profile.llmInferences?.spending_archetype?.value || 'Unknown'}`);
        console.log(`  • Monthly Income: ¥${flow.profile.cashflowVitals?.net_income_avg?.value?.toFixed(2) || '0.00'}`);
        console.log(`  • Data Quality: ${(flow.profile.dataQuality?.coverage_90d?.value * 100)?.toFixed(1)}% coverage`);
        
        console.log('\n🎯 Budget setup would continue with:');
        console.log('  1. Profile Overview');
        console.log('  2. Micro-asks for missing info');
        console.log('  3. Auto-draft review');
        console.log('  4. Goals & personalization');
        console.log('  5. Final budget activation');
        
        // Step 4: Show Flow Progress
        console.log('\n' + '─'.repeat(80));
        console.log('STEP 4: OVERALL FLOW PROGRESS');
        console.log('─'.repeat(80));
        
        const progress = flow.getFlowProgress();
        displayFlowProgress(progress);
        
    } else {
        console.log('\n❌ Processing failed:', processingResult.errors);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('   ✅ Complete Flow Test Finished!');
    console.log('='.repeat(80) + '\n');
}

function displayUploadInterface(uploadInterface) {
    console.log(`\n${uploadInterface.title}`);
    console.log(uploadInterface.subtitle);
    
    console.log('\n📁 Upload Options:');
    uploadInterface.upload_options.forEach(option => {
        const status = option.coming_soon ? ' (Coming Soon)' : 
                      option.instant ? ' (Instant)' : '';
        console.log(`\n  ${option.icon} ${option.title}${status}`);
        console.log(`     ${option.description}`);
        
        if (option.instructions) {
            option.instructions.forEach(instruction => {
                console.log(`     • ${instruction}`);
            });
        }
        
        if (option.banks) {
            console.log(`     Supported: ${option.banks.join(', ')}`);
        }
    });
    
    console.log('\n🔒 Privacy Notice:');
    uploadInterface.privacy_notice.points.forEach(point => {
        console.log(`  • ${point}`);
    });
    
    console.log('\n📋 Supported Formats:');
    uploadInterface.help_section.examples.forEach(example => {
        console.log(`\n  ${example.format}:`);
        console.log('  ' + example.sample.split('\n').join('\n  '));
    });
}

function displayLoadingState(event) {
    const state = event.data;
    
    console.log('\n' + '─'.repeat(50));
    console.log(`${state.icon} ${state.title}`);
    console.log(state.subtitle);
    
    if (state.progress && state.progress !== 'indeterminate') {
        const progressBar = getProgressBar(state.progress);
        console.log(progressBar);
    } else if (state.progress === 'indeterminate') {
        console.log('[████████████████████████████████████████] ...');
    }
    
    if (state.steps) {
        console.log('\nProcessing Steps:');
        state.steps.forEach(step => {
            const icon = step.complete ? '✅' : '⏳';
            console.log(`  ${icon} ${step.label}`);
        });
    }
    
    if (state.summary) {
        console.log('\n📊 Analysis Summary:');
        state.summary.quick_stats.forEach(stat => {
            const trend = stat.trend === 'positive' ? '↑' : 
                         stat.trend === 'negative' ? '↓' : '';
            console.log(`  ${stat.icon} ${stat.label}: ${stat.value} ${trend}`);
        });
        
        if (state.summary.insights_preview) {
            console.log('\n💡 Insights:');
            state.summary.insights_preview.forEach(insight => {
                console.log(`  • ${insight}`);
            });
        }
    }
    
    // Simulate animation
    if (state.animation === 'pulse') {
        console.log('  ' + '◉'.repeat(3) + ' ' + '○'.repeat(3) + ' ' + '◉'.repeat(3));
    } else if (state.animation === 'spin') {
        console.log('  ⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏');
    }
}

function getProgressBar(progress) {
    const width = 40;
    const filled = Math.round((progress / 100) * width);
    const empty = width - filled;
    
    return `[${' '.repeat(filled)}${'░'.repeat(empty)}] ${progress}%`;
}

function displayFlowProgress(progress) {
    console.log('\n📈 Flow Progress:');
    console.log(`Progress: ${progress.progress_percentage.toFixed(0)}%`);
    console.log(`Steps: ${progress.steps_completed}/${progress.total_steps}`);
    
    console.log('\nStep Status:');
    progress.step_details.forEach((step, index) => {
        const statusIcon = step.status === 'complete' ? '✅' : 
                          step.status === 'active' ? '🔄' : '⏳';
        const connector = index < progress.step_details.length - 1 ? '│' : ' ';
        
        console.log(`  ${statusIcon} ${step.icon} ${step.name}`);
        if (index < progress.step_details.length - 1) {
            console.log(`  ${connector}`);
        }
    });
    
    const progressBar = getProgressBar(progress.progress_percentage);
    console.log(`\nOverall: ${progressBar}`);
}

// Run the test
testCompleteFlow().catch(console.error);