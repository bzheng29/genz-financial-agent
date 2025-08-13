class FinanceAPI {
    constructor() {
        this.baseURL = window.location.origin + '/api';
        this.sessionId = null;
        this.socket = null;
        this.socketId = null;
    }

    async init() {
        try {
            const response = await fetch(`${this.baseURL}/flow/init`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            
            const data = await response.json();
            if (data.success) {
                this.sessionId = data.sessionId;
                this.initSocket();
                return true;
            }
            return false;
        } catch (error) {
            console.error('Failed to initialize:', error);
            return false;
        }
    }

    initSocket() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            console.log('WebSocket connected');
            this.socketId = this.socket.id;
            this.socket.emit('join-session', this.sessionId);
        });

        this.socket.on('joined', (data) => {
            console.log('Joined session:', data);
            this.updateConnectionStatus(true);
        });

        this.socket.on('disconnect', () => {
            console.log('WebSocket disconnected');
            this.updateConnectionStatus(false);
        });

        this.socket.on('processing-state', (event) => {
            this.handleProcessingState(event);
        });

        this.socket.on('step-progress', (event) => {
            this.handleStepProgress(event);
        });
    }

    updateConnectionStatus(connected) {
        const indicator = document.getElementById('connectionStatus');
        const statusText = document.querySelector('.status-text');
        
        if (connected) {
            indicator.classList.add('connected');
            statusText.textContent = 'Connected';
        } else {
            indicator.classList.remove('connected');
            statusText.textContent = 'Not Connected';
        }
    }

    async uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        const uploadURL = `${this.baseURL}/upload/file/${this.sessionId}`;
        console.log('Upload URL:', uploadURL);
        console.log('Session ID:', this.sessionId);

        try {
            const response = await fetch(uploadURL, {
                method: 'POST',
                headers: {
                    'X-Socket-ID': this.socketId
                },
                body: formData
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Upload error response:', response.status, errorText);
                throw new Error(`Upload failed: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Upload failed:', error);
            throw error;
        }
    }

    async loadDemo() {
        const demoURL = `${this.baseURL}/upload/demo/${this.sessionId}`;
        console.log('Demo URL:', demoURL);
        console.log('Session ID:', this.sessionId);
        
        try {
            const response = await fetch(demoURL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Socket-ID': this.socketId
                }
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Demo load error:', response.status, errorText);
                throw new Error(`Demo load failed: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Demo load failed:', error);
            throw error;
        }
    }

    async getUploadInterface() {
        try {
            const response = await fetch(`${this.baseURL}/upload/interface/${this.sessionId}`);
            return await response.json();
        } catch (error) {
            console.error('Failed to get upload interface:', error);
            throw error;
        }
    }

    async getBudgetSetup() {
        try {
            const response = await fetch(`${this.baseURL}/budget/setup/${this.sessionId}`);
            return await response.json();
        } catch (error) {
            console.error('Failed to get budget setup:', error);
            throw error;
        }
    }

    async calculateBudget(adjustments = {}) {
        try {
            const response = await fetch(`${this.baseURL}/budget/calculate/${this.sessionId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adjustments })
            });

            return await response.json();
        } catch (error) {
            console.error('Failed to calculate budget:', error);
            throw error;
        }
    }

    async getProfile() {
        try {
            const response = await fetch(`${this.baseURL}/profile/${this.sessionId}`);
            return await response.json();
        } catch (error) {
            console.error('Failed to get profile:', error);
            throw error;
        }
    }
    
    async getEnhancedFlowStep(stepId) {
        try {
            const response = await fetch(`${this.baseURL}/enhanced-flow/${this.sessionId}/step/${stepId}`);
            return await response.json();
        } catch (error) {
            console.error('Failed to get enhanced flow step:', error);
            throw error;
        }
    }
    
    async saveEnhancedFlowStep(stepId, responses) {
        try {
            const response = await fetch(`${this.baseURL}/enhanced-flow/${this.sessionId}/step/${stepId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ responses })
            });
            return await response.json();
        } catch (error) {
            console.error('Failed to save enhanced flow step:', error);
            throw error;
        }
    }
    
    async getAdvisorState() {
        try {
            const response = await fetch(`${this.baseURL}/advisor-flow/${this.sessionId}/state`);
            return await response.json();
        } catch (error) {
            console.error('Failed to get advisor state:', error);
            throw error;
        }
    }
    
    async submitAdvisorResponse(state, response) {
        try {
            const res = await fetch(`${this.baseURL}/advisor-flow/${this.sessionId}/response`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ state, response })
            });
            return await res.json();
        } catch (error) {
            console.error('Failed to submit advisor response:', error);
            throw error;
        }
    }

    handleProcessingState(event) {
        const { state, data } = event;
        
        // Update UI based on processing state
        const processingSection = document.getElementById('processingSection');
        const processingTitle = document.getElementById('processingTitle');
        const processingSubtitle = document.getElementById('processingSubtitle');
        const progressFill = document.getElementById('progressFill');
        
        if (data) {
            processingTitle.textContent = data.title || 'Processing...';
            processingSubtitle.textContent = data.subtitle || '';
            
            if (data.progress && data.progress !== 'indeterminate') {
                progressFill.style.width = `${data.progress}%`;
            }
            
            if (data.steps) {
                this.updateProcessingSteps(data.steps);
            }
            
            if (state === 'complete' && data.summary) {
                this.showProcessingSummary(data.summary);
            }
        }
    }

    handleStepProgress(event) {
        const { stepId, complete } = event;
        const stepElement = document.querySelector(`[data-step-id="${stepId}"]`);
        
        if (stepElement) {
            if (complete) {
                stepElement.classList.add('complete');
                stepElement.querySelector('.step-status').textContent = '✅';
            }
        }
    }

    updateProcessingSteps(steps) {
        const container = document.getElementById('processingSteps');
        container.innerHTML = '';
        
        steps.forEach(step => {
            const stepDiv = document.createElement('div');
            stepDiv.className = `processing-step ${step.complete ? 'complete' : ''}`;
            stepDiv.setAttribute('data-step-id', step.id);
            stepDiv.innerHTML = `
                <span class="step-status">${step.complete ? '✅' : '⏳'}</span>
                <span class="step-label">${step.label}</span>
            `;
            container.appendChild(stepDiv);
        });
    }

    showProcessingSummary(summary) {
        // Delay to show summary before transitioning
        setTimeout(() => {
            if (summary.quick_stats) {
                this.displayProfileData(summary);
            }
        }, 1000);
    }

    displayProfileData(summary) {
        // This will be called from app.js to update the profile section
        window.app?.showProfile(summary);
    }
}

// Create global API instance
window.api = new FinanceAPI();