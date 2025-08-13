// Debug functionality
let debugMode = false;
let debugLogs = [];
let currentProfile = null;
let currentCalculations = null;
let appState = {};

function toggleDebug() {
    debugMode = !debugMode;
    const panel = document.getElementById('debugPanel');
    const button = document.getElementById('debugToggle');
    
    if (debugMode) {
        panel.style.display = 'flex';
        panel.classList.add('active');
        button.classList.add('active');
        updateDebugPanel();
    } else {
        panel.style.display = 'none';
        panel.classList.remove('active');
        button.classList.remove('active');
    }
}

function updateDebugPanel() {
    if (!debugMode) return;
    
    // Update profile data
    if (currentProfile) {
        document.getElementById('debugProfileContent').textContent = 
            JSON.stringify(currentProfile, null, 2);
    }
    
    // Update calculations
    if (currentCalculations) {
        document.getElementById('debugCalculationsContent').textContent = 
            JSON.stringify(currentCalculations, null, 2);
    }
    
    // Update app state
    const modernApp = window.app || window.modernApp;
    document.getElementById('debugStateContent').textContent = 
        JSON.stringify({
            sessionId: modernApp?.sessionId || (typeof sessionId !== 'undefined' ? sessionId : null),
            currentSection: getCurrentSection(),
            advisorState: modernApp?.advisorState || (typeof advisorState !== 'undefined' ? advisorState : null),
            responses: modernApp?.responses || (typeof responses !== 'undefined' ? responses : {}),
            profile: modernApp?.profile ? 'Loaded' : 'Not loaded',
            timestamp: new Date().toISOString()
        }, null, 2);
}

function debugLog(level, message, data) {
    const entry = {
        time: new Date().toLocaleTimeString(),
        level: level,
        message: message,
        data: data
    };
    
    debugLogs.push(entry);
    
    if (debugMode) {
        const logsContainer = document.getElementById('debugLogsContent');
        if (logsContainer) {
            const logEntry = document.createElement('div');
            logEntry.className = 'debug-log-entry';
            
            const timeSpan = document.createElement('span');
            timeSpan.className = 'debug-log-time';
            timeSpan.textContent = entry.time;
            
            const levelSpan = document.createElement('span');
            levelSpan.className = 'debug-log-level ' + level;
            levelSpan.textContent = level.toUpperCase();
            
            const messageSpan = document.createElement('span');
            messageSpan.className = 'debug-log-message';
            messageSpan.textContent = message + (data ? ': ' + JSON.stringify(data) : '');
            
            logEntry.appendChild(timeSpan);
            logEntry.appendChild(levelSpan);
            logEntry.appendChild(messageSpan);
            
            logsContainer.appendChild(logEntry);
            logsContainer.scrollTop = logsContainer.scrollHeight;
        }
    }
}

function getCurrentSection() {
    const sections = ['welcomeSection', 'uploadSection', 'processingSection', 'profileSection', 'budgetSection', 'advisorSection'];
    for (const section of sections) {
        const elem = document.getElementById(section);
        if (elem && elem.style.display !== 'none') {
            return section;
        }
    }
    return 'unknown';
}

// Setup debug functionality when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const debugButton = document.getElementById('debugToggle');
    if (debugButton) {
        debugButton.addEventListener('click', toggleDebug);
    }
    
    // Setup debug tabs
    document.querySelectorAll('.debug-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabName = e.target.dataset.tab;
            
            // Update active tab
            document.querySelectorAll('.debug-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            
            // Update active content
            document.querySelectorAll('.debug-section').forEach(section => {
                section.classList.remove('active');
            });
            
            const sectionMap = {
                'profile': 'debugProfile',
                'calculations': 'debugCalculations',
                'state': 'debugState',
                'logs': 'debugLogs'
            };
            
            const sectionId = sectionMap[tabName];
            if (sectionId) {
                document.getElementById(sectionId).classList.add('active');
            }
        });
    });
    
    // Log initial state
    debugLog('info', 'Debug system initialized');
});

// Export debug functions for use in other scripts
window.debugLog = debugLog;
window.updateDebugPanel = updateDebugPanel;
window.setDebugProfile = function(profile) {
    console.log('Debug panel received profile:', profile);
    console.log('Profile keys:', Object.keys(profile || {}));
    currentProfile = profile;
    
    // Log what we received
    if (profile) {
        const hasFullData = !!(profile.cashflow_vitals || profile.cashflowVitals || 
                              profile.identity_locale || profile.identityLocale ||
                              profile.behavior_patterns || profile.behaviorPatterns);
        debugLog('info', `Profile data received (${hasFullData ? 'FULL' : 'SUMMARY'})`, { 
            keys: Object.keys(profile),
            hasCashflow: !!(profile.cashflow_vitals || profile.cashflowVitals),
            hasIdentity: !!(profile.identity_locale || profile.identityLocale),
            hasBehavior: !!(profile.behavior_patterns || profile.behaviorPatterns)
        });
    }
    
    updateDebugPanel();
};

window.setDebugCalculations = function(calculations) {
    currentCalculations = calculations;
    debugLog('info', 'Calculations updated', calculations);
    updateDebugPanel();
};

// Intercept console methods for debug logging
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

console.log = function(...args) {
    debugLog('info', args.join(' '));
    return originalConsoleLog.apply(console, args);
};

console.error = function(...args) {
    debugLog('error', args.join(' '));
    return originalConsoleError.apply(console, args);
};

console.warn = function(...args) {
    debugLog('warn', args.join(' '));
    return originalConsoleWarn.apply(console, args);
};