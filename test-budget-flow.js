require('dotenv').config();
const ProfileGenerator = require('./src/profile-generator');
const BudgetSetupFlow = require('./src/budget-setup-flow');
const DEFAULT_BUDGET_CONFIG = require('./src/budget-config');
const path = require('path');

async function testBudgetSetupFlow() {
    console.log('\n' + '='.repeat(80));
    console.log('   💰 BUDGET SETUP FLOW TEST');
    console.log('='.repeat(80));
    
    // Check for debug flag
    const showDebug = process.argv.includes('--debug');
    
    // Load user profile
    const apiKey = process.env.GEMINI_API_KEY;
    const generator = new ProfileGenerator(apiKey);
    const userFile = path.join(__dirname, 'data/samples/800028445.json');
    
    console.log('\n📊 Loading user profile...');
    const profile = await generator.generateProfile(userFile);
    profile.transactions = generator.parser.transactions;
    console.log('✅ Profile loaded\n');
    
    // Show debug info if requested
    if (showDebug) {
        displayProfileDebug(profile);
    }
    
    // Initialize budget setup flow
    const setupFlow = new BudgetSetupFlow(profile, DEFAULT_BUDGET_CONFIG);
    const flowSteps = await setupFlow.startFlow(false);
    
    // Display each step of the flow
    console.log('='.repeat(80));
    console.log('STEP 1: INTRODUCTION');
    console.log('='.repeat(80));
    displayIntro(flowSteps.intro);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 2: PROFILE OVERVIEW');
    console.log('='.repeat(80));
    displayProfileOverview(flowSteps.profile_overview);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 3: MICRO-ASKS (Fill Missing Info)');
    console.log('='.repeat(80));
    displayMicroAsks(flowSteps.micro_asks);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 4: AUTO-DRAFT SUMMARY');
    console.log('='.repeat(80));
    displayAutoDraft(flowSteps.auto_draft);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 5: PAY & BILLS CONFIRMATION');
    console.log('='.repeat(80));
    displayPayBills(flowSteps.pay_bills);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 6: GOALS & PRIORITIES');
    console.log('='.repeat(80));
    displayGoals(flowSteps.goals);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 7: PERSONALIZATION');
    console.log('='.repeat(80));
    displayPersonalization(flowSteps.personalization);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 8: PLAN REVIEW');
    console.log('='.repeat(80));
    displayPlanReview(flowSteps.plan_review);
    
    console.log('\n' + '='.repeat(80));
    console.log('STEP 9: FINALIZE');
    console.log('='.repeat(80));
    displayFinalize(flowSteps.finalize);
    
    console.log('\n' + '='.repeat(80));
    console.log('   ✅ Budget Setup Flow Test Complete!');
    console.log('='.repeat(80) + '\n');
}

function displayIntro(intro) {
    console.log(`\n${intro.title}`);
    console.log(intro.subtitle);
    console.log('\nFlow Overview:');
    intro.sections.forEach(section => {
        console.log(`  ${section.icon} ${section.text}`);
    });
    console.log(`\n[${intro.action.label}] → ${intro.action.next}`);
}

function displayProfileOverview(overview) {
    console.log(`\n${overview.title}`);
    
    overview.cards.forEach(card => {
        console.log(`\n📊 ${card.title}:`);
        card.items.forEach(item => {
            const trend = item.trend === 'positive' ? '↑' : 
                         item.trend === 'negative' ? '↓' : '→';
            console.log(`  ${item.label}: ${item.value} ${trend}`);
        });
    });
    
    if (overview.insights && overview.insights.length > 0) {
        console.log('\n💡 Insights:');
        overview.insights.forEach(insight => {
            const icon = insight.type === 'warning' ? '⚠️' :
                        insight.type === 'success' ? '✅' : 'ℹ️';
            console.log(`  ${icon} ${insight.text}`);
        });
    }
}

function displayMicroAsks(microAsks) {
    console.log(`\n${microAsks.title}`);
    console.log(microAsks.subtitle);
    
    if (microAsks.questions.length === 0) {
        console.log('\n✅ No additional information needed!');
    } else {
        console.log('\nQuestions to answer:');
        microAsks.questions.forEach((q, i) => {
            console.log(`\n${i + 1}. ${q.question}`);
            if (q.why) console.log(`   ℹ️ ${q.why}`);
            
            if (q.type === 'select' && q.options) {
                q.options.forEach(opt => {
                    console.log(`   ○ ${opt.label}`);
                });
            } else if (q.type === 'input') {
                console.log(`   Current: ¥${q.current_value?.toFixed(2) || '0.00'}`);
                console.log(`   Enter: ${q.placeholder}`);
            } else if (q.type === 'confirm') {
                console.log(`   ${q.description?.substring(0, 60)}...`);
            }
        });
    }
}

function displayAutoDraft(draft) {
    console.log(`\n${draft.title}`);
    console.log(draft.subtitle);
    
    if (draft.profile_based) {
        console.log('✅ Data prefilled from your transaction history');
    }
    
    draft.sections.forEach(section => {
        console.log(`\n💰 ${section.title}:`);
        section.items.forEach(item => {
            const confidence = `${(item.confidence * 100).toFixed(0)}% confidence`;
            const value = item.percentage ? 
                `¥${item.value.toFixed(2)} (${item.percentage})` : 
                `¥${item.value.toFixed(2)}`;
            
            const prefillIcon = item.prefilled ? '✅' : '📝';
            console.log(`  ${prefillIcon} ${item.label}: ${value}`);
            
            if (item.source) {
                console.log(`    📊 ${item.source}`);
            }
            
            if (item.current_rate) {
                console.log(`    Current: ${item.current_rate}`);
            }
            
            console.log(`    ${item.help} [${confidence}]`);
            
            if (section.editable) {
                console.log(`    ✏️ Editable (min: ¥${item.min}, max: ¥${item.max || 'unlimited'})`);
            }
        });
    });
    
    console.log('\n📊 Summary:');
    console.log(`  Total Income: ¥${draft.summary.total_allocated.toFixed(2)}`);
    console.log(`  Available for Wants: ¥${draft.summary.remaining_for_wants.toFixed(2)}`);
    const statusIcon = draft.summary.status === 'balanced' ? '✅' : '⚠️';
    console.log(`  Status: ${statusIcon} ${draft.summary.status}`);
    
    if (draft.summary.improvement_from_current) {
        const improvement = draft.summary.improvement_from_current;
        if (improvement.savings_increase) {
            console.log(`  💹 Savings Improvement: ${improvement.savings_increase}`);
        }
        if (improvement.better_control) {
            console.log(`  ✅ Better spending control achieved`);
        }
    }
}

function displayPayBills(payBills) {
    console.log(`\n${payBills.title}`);
    
    payBills.sections.forEach(section => {
        console.log(`\n${section.title}`);
        
        if (section.type === 'pay_cycle') {
            console.log(`Current: ${section.current}`);
            section.options.forEach(opt => {
                const selected = opt.value === section.current ? '●' : '○';
                console.log(`  ${selected} ${opt.icon} ${opt.label}`);
            });
        } else if (section.type === 'bills_list') {
            if (section.items.length === 0) {
                console.log('  No recurring bills detected');
            } else {
                section.items.forEach(bill => {
                    console.log(`  ${bill.icon} ${bill.name}: ¥${bill.amount.toFixed(2)}`);
                    if (bill.detected) console.log(`     ✓ Auto-detected`);
                });
            }
            console.log(`\n  [${section.add_button.label}]`);
        }
    });
    
    console.log(`\nDetection confidence: ${(payBills.detected_confidence * 100).toFixed(0)}%`);
}

function displayGoals(goals) {
    console.log(`\n${goals.title}`);
    
    goals.sections.forEach(section => {
        console.log(`\n${section.title}`);
        
        if (section.type === 'priority_selector') {
            console.log(`Select up to ${section.max_selections}:`);
            section.options.forEach(opt => {
                const rec = opt.recommended ? ' ⭐ Recommended' : '';
                console.log(`  □ ${opt.icon} ${opt.label}${rec}`);
                console.log(`     ${opt.description}`);
            });
        } else if (section.type === 'slider') {
            console.log(`Current: ${section.current}${section.unit}`);
            console.log(`Range: ${section.min}-${section.max}${section.unit}`);
            Object.entries(section.labels).forEach(([value, label]) => {
                const marker = value == section.current ? '●' : '○';
                console.log(`  ${marker} ${value}${section.unit}: ${label}`);
            });
        }
    });
    
    if (goals.high_apr_detected) {
        console.log(`\n⚠️ ${goals.high_apr_detected.message}`);
        console.log(`   ${goals.high_apr_detected.recommendation}`);
    }
}

function displayPersonalization(personalization) {
    console.log(`\n${personalization.title}`);
    
    personalization.sections.forEach(section => {
        console.log(`\n${section.title}`);
        
        if (section.type === 'radio') {
            section.options.forEach(opt => {
                const selected = opt.value === section.current ? '●' : '○';
                const rec = opt.recommended ? ' ⭐' : '';
                console.log(`  ${selected} ${opt.icon} ${opt.label}${rec}`);
                console.log(`     ${opt.description}`);
            });
        } else if (section.type === 'time_range') {
            console.log(`  🌙 ${section.start} - ${section.end}`);
            console.log(`     ${section.help}`);
        } else if (section.type === 'toggles') {
            section.items.forEach(item => {
                const toggle = item.enabled ? '✅' : '⬜';
                const rec = item.recommended ? ' ⭐ Recommended' : '';
                console.log(`  ${toggle} ${item.label}${rec}`);
                console.log(`     ${item.description}`);
            });
        }
    });
}

function displayPlanReview(review) {
    console.log(`\n${review.title}`);
    const statusIcon = review.status === 'ready' ? '✅' : '⚠️';
    console.log(`Status: ${statusIcon} ${review.status}`);
    
    console.log('\n📊 Key Metrics:');
    review.hero_metrics.forEach(metric => {
        const status = metric.status === 'good' ? '✅' : '⚠️';
        const percentage = metric.percentage ? ` (${metric.percentage})` : '';
        console.log(`  ${metric.icon} ${metric.label}: ${metric.value}${percentage} ${status}`);
        if (metric.help) console.log(`     ${metric.help}`);
    });
    
    console.log('\n💳 Spending Envelopes:');
    if (review.envelope_preview.status === 'warning') {
        console.log(`  ⚠️ ${review.envelope_preview.message}`);
    } else {
        review.envelope_preview.envelopes.forEach(env => {
            console.log(`  ${env.category}: ¥${env.monthly.toFixed(2)}/mo (¥${env.weekly.toFixed(2)}/wk) - ${env.percentage}%`);
        });
    }
    
    console.log('\n🛡️ Protection Protocols:');
    review.protocols.forEach(protocol => {
        console.log(`  ${protocol.icon} ${protocol.title}`);
        console.log(`     ${protocol.description}`);
    });
    
    if (review.warnings.length > 0) {
        console.log('\n⚠️ Warnings:');
        review.warnings.forEach(warning => {
            const icon = warning.type === 'critical' ? '🔴' :
                        warning.type === 'warning' ? '🟡' : 'ℹ️';
            console.log(`  ${icon} ${warning.message}`);
            console.log(`     Action: ${warning.action}`);
        });
    }
    
    console.log(`\n[${review.action.label}] → ${review.action.next}`);
    if (review.action.secondary) {
        console.log(`[${review.action.secondary.label}] → ${review.action.secondary.next}`);
    }
}

function displayFinalize(finalize) {
    console.log(`\n${finalize.title}`);
    console.log(finalize.message);
    
    if (finalize.personalized_summary) {
        console.log('\n👤 Your Profile:');
        console.log(`  ${finalize.personalized_summary.archetype_icon} Spending Type: ${finalize.personalized_summary.archetype}`);
        if (finalize.personalized_summary.top_categories?.length > 0) {
            console.log(`  📊 Top Categories: ${finalize.personalized_summary.top_categories.join(', ')}`);
        }
        if (finalize.personalized_summary.improvement_areas?.length > 0) {
            console.log(`  🎯 Focus Areas: ${finalize.personalized_summary.improvement_areas.join(', ')}`);
        }
    }
    
    if (finalize.budget_breakdown) {
        console.log('\n💰 Your Budget Breakdown:');
        console.log(`  Monthly Income: ¥${finalize.budget_breakdown.monthly_income.toFixed(2)}`);
        console.log(`  ├─ Essentials: ¥${finalize.budget_breakdown.allocations.essentials.amount.toFixed(2)} (${finalize.budget_breakdown.allocations.essentials.percentage}%)`);
        console.log(`  ├─ Savings: ¥${finalize.budget_breakdown.allocations.savings.amount.toFixed(2)} (${finalize.budget_breakdown.allocations.savings.percentage}%)`);
        console.log(`  └─ Wants: ¥${finalize.budget_breakdown.allocations.wants.amount.toFixed(2)} (${finalize.budget_breakdown.allocations.wants.percentage}%)`);
        console.log(`\n  Weekly Safe-to-Spend: ¥${finalize.budget_breakdown.weekly_safe_to_spend.toFixed(2)}`);
        console.log(`  Emergency Buffer: ¥${finalize.budget_breakdown.grace_buffer.toFixed(2)}`);
    }
    
    if (finalize.envelope_details?.available) {
        console.log('\n📦 Your Spending Envelopes:');
        finalize.envelope_details.envelopes.slice(0, 5).forEach(env => {
            console.log(`  ${env.icon} ${env.category}: ¥${env.monthly.toFixed(2)}/mo (¥${env.daily.toFixed(2)}/day)`);
        });
        if (finalize.envelope_details.envelopes.length > 5) {
            console.log(`  ... and ${finalize.envelope_details.envelopes.length - 5} more categories`);
        }
    }
    
    if (finalize.key_metrics) {
        console.log('\n📈 Key Metrics:');
        console.log(`  Current Savings Rate: ${finalize.key_metrics.current_savings_rate}`);
        console.log(`  Target Savings Rate: ${finalize.key_metrics.target_savings_rate}`);
        console.log(`  Monthly Flexibility: ¥${finalize.key_metrics.monthly_flexibility.toFixed(2)}`);
        console.log(`  Emergency Ready: ${finalize.key_metrics.emergency_readiness ? '✅ Yes' : '❌ No'}`);
    }
    
    console.log('\n📝 Next Steps:');
    finalize.next_steps.forEach(step => {
        console.log(`  ${step.icon} ${step.text}`);
    });
    
    console.log('\n🚀 Quick Actions:');
    finalize.quick_actions.forEach(action => {
        console.log(`  [${action.label}] → ${action.action}`);
    });
    
    console.log(`\n💪 ${finalize.motivational}`);
}

function displayProfileDebug(profile) {
    console.log('\n' + '='.repeat(80));
    console.log('🔍 DEBUG: FINANCIAL PROFILE DATA');
    console.log('='.repeat(80));
    
    console.log('\n📊 Cash Flow Vitals:');
    console.log(`  Net Income (avg): ¥${profile.cashflowVitals.net_income_avg?.value?.toFixed(2) || 'N/A'} [${(profile.cashflowVitals.net_income_avg?.confidence * 100)?.toFixed(0) || 0}% confidence]`);
    console.log(`  Fixed Costs: ¥${profile.cashflowVitals.fixed_costs_monthly?.value?.toFixed(2) || 'N/A'}`);
    console.log(`  Discretionary: ¥${profile.cashflowVitals.discretionary_baseline?.value?.toFixed(2) || 'N/A'}`);
    console.log(`  Current Savings Rate: ${(profile.cashflowVitals.savings_rate_current?.value * 100)?.toFixed(1) || 0}%`);
    console.log(`  Emergency Fund: ${profile.cashflowVitals.emergency_fund_months?.value?.toFixed(1) || 0} months`);
    
    console.log('\n🏷️ Identity & Locale:');
    console.log(`  Currency: ${profile.identityLocale.currency?.value || 'Unknown'}`);
    console.log(`  Country: ${profile.identityLocale.country_region?.value || 'Unknown'}`);
    console.log(`  Student Status: ${profile.identityLocale.student_status?.value || 'Unknown'} [${(profile.identityLocale.student_status?.confidence * 100)?.toFixed(0) || 0}% confidence]`);
    console.log(`  Living Situation: ${profile.identityLocale.living_situation?.value || 'Unknown'}`);
    console.log(`  Pay Cycle: ${profile.identityLocale.pay_cycle?.value || 'Unknown'} [${(profile.identityLocale.pay_cycle?.confidence * 100)?.toFixed(0) || 0}% confidence]`);
    
    console.log('\n🧠 LLM Inferences:');
    console.log(`  Spending Archetype: ${profile.llmInferences.spending_archetype?.value || 'Unknown'}`);
    console.log(`  Subscription Bloat: ${profile.llmInferences.subscription_bloat_score?.value || 'N/A'}`);
    console.log(`  Budget Adherence Style: ${profile.llmInferences.budget_adherence_style?.value || 'Unknown'}`);
    
    if (profile.llmInferences.temptation_windows?.length > 0) {
        console.log('  Temptation Windows:');
        profile.llmInferences.temptation_windows.forEach(window => {
            console.log(`    - ${window.time_period}: ${window.category} (${window.confidence})`);
        });
    }
    
    if (profile.llmInferences.life_event_flags?.length > 0) {
        console.log('  Life Events Detected:');
        profile.llmInferences.life_event_flags.forEach(event => {
            console.log(`    - ${event.event} (${event.confidence}): ${event.evidence}`);
        });
    }
    
    console.log('\n🛍️ Behavior Patterns:');
    if (profile.behaviorPatterns.top_merchants?.length > 0) {
        console.log('  Top Spending Categories:');
        profile.behaviorPatterns.top_merchants.slice(0, 5).forEach((merchant, i) => {
            console.log(`    ${i+1}. ${merchant.category}: ¥${merchant.total_spend?.toFixed(2) || 0} (${merchant.count || 0} transactions)`);
        });
    }
    
    console.log(`  Spend Cadence: ${profile.behaviorPatterns.spend_cadence?.value || 'Unknown'}`);
    
    if (profile.behaviorPatterns.overspend_triggers?.length > 0) {
        console.log('  Overspend Triggers:');
        profile.behaviorPatterns.overspend_triggers.forEach(trigger => {
            console.log(`    - ${trigger}`);
        });
    }
    
    console.log('\n💳 Obligations & Debts:');
    if (profile.obligationsSinkingFunds.debts?.length > 0) {
        profile.obligationsSinkingFunds.debts.forEach(debt => {
            console.log(`  - ${debt.name}: ¥${debt.balance?.toFixed(2) || 0} @ ${(debt.apr * 100)?.toFixed(1) || 0}% APR`);
        });
    } else {
        console.log('  No debts detected');
    }
    
    console.log('\n📈 Data Quality:');
    console.log(`  Coverage (90d): ${(profile.dataQuality.coverage_90d?.value * 100)?.toFixed(0) || 0}%`);
    console.log(`  Income Confidence: ${(profile.dataQuality.income_confidence?.value * 100)?.toFixed(0) || 0}%`);
    console.log(`  Last Refresh: ${profile.dataQuality.last_refresh?.value || 'Unknown'}`);
    
    console.log('\n' + '='.repeat(80));
    console.log('To run without debug info, omit the --debug flag');
    console.log('='.repeat(80) + '\n');
}

testBudgetSetupFlow().catch(console.error);