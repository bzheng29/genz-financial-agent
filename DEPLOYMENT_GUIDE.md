# Gen Z Financial Agent - Complete GCP Deployment Guide

## Quick Start Deployment

### Prerequisites Checklist
- [ ] Google Cloud Account with billing enabled
- [ ] Google Cloud SDK (gcloud) installed
- [ ] Docker installed (for Cloud Run only)
- [ ] Gemini API key from Google AI Studio

## Step 1: Get Your Gemini API Key

1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Click "Get API Key"
3. Create a new API key
4. Save it securely - you'll need it in Step 3

## Step 2: Set Up Google Cloud Project

```bash
# 1. Install Google Cloud SDK if not already installed
# macOS:
brew install google-cloud-sdk

# Windows/Linux: Download from https://cloud.google.com/sdk/docs/install

# 2. Login to Google Cloud
gcloud auth login

# 3. Create a new project (replace YOUR_PROJECT_ID with your desired project ID)
gcloud projects create YOUR_PROJECT_ID --name="GenZ Financial Agent"

# 4. Set the project as default
gcloud config set project YOUR_PROJECT_ID

# 5. Enable billing (required)
# Visit: https://console.cloud.google.com/billing
# Link your project to a billing account

# 6. Enable required APIs
gcloud services enable cloudbuild.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com
```

## Step 3: Deploy to Cloud Run (Recommended)

### Option A: Using the Automated Script

```bash
# 1. Create .env file with your API key
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY

# 2. Run the deployment script
./deploy.sh YOUR_PROJECT_ID us-central1 genz-financial-agent

# 3. Set the Gemini API key in Cloud Run
gcloud run services update genz-financial-agent \
  --set-env-vars GEMINI_API_KEY=your_actual_api_key_here \
  --region us-central1
```

### Option B: Manual Deployment

```bash
# 1. Build the Docker image
docker build -t gcr.io/YOUR_PROJECT_ID/genz-financial-agent .

# 2. Configure Docker for GCR
gcloud auth configure-docker

# 3. Push the image to Google Container Registry
docker push gcr.io/YOUR_PROJECT_ID/genz-financial-agent

# 4. Deploy to Cloud Run
gcloud run deploy genz-financial-agent \
  --image gcr.io/YOUR_PROJECT_ID/genz-financial-agent \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --timeout 60 \
  --max-instances 10 \
  --set-env-vars NODE_ENV=production,GEMINI_API_KEY=your_api_key_here
```

## Step 4: Alternative - Deploy to App Engine

```bash
# 1. Initialize App Engine
gcloud app create --project=YOUR_PROJECT_ID --region=us-central

# 2. Create app.yaml environment variables
echo "env_variables:
  GEMINI_API_KEY: 'your_api_key_here'" >> app.yaml

# 3. Deploy to App Engine
gcloud app deploy --project YOUR_PROJECT_ID

# 4. View your app
gcloud app browse
```

## Step 5: Verify Deployment

1. Get your service URL:
```bash
# For Cloud Run:
gcloud run services describe genz-financial-agent \
  --region us-central1 \
  --format 'value(status.url)'

# For App Engine:
gcloud app browse
```

2. Test the deployment:
   - Open the URL in your browser
   - You should see the Gen Z Financial Agent interface
   - Try the demo data to test functionality

## Step 6: Set Up CI/CD (Optional)

### Connect GitHub Repository

1. Fork or push this code to your GitHub repository
2. Go to [Cloud Build Triggers](https://console.cloud.google.com/cloud-build/triggers)
3. Click "Connect Repository"
4. Select GitHub and authenticate
5. Select your repository
6. Create a trigger:
   - Name: `deploy-on-push`
   - Event: Push to branch
   - Branch: `^main$`
   - Build configuration: Cloud Build configuration file
   - Location: `/cloudbuild.yaml`

### Store Secrets Securely

```bash
# Store API key in Secret Manager
echo -n "your_gemini_api_key" | gcloud secrets create gemini-api-key \
  --replication-policy="automatic" \
  --data-file=-

# Grant Cloud Build access
PROJECT_NUMBER=$(gcloud projects describe YOUR_PROJECT_ID --format='value(projectNumber)')
gcloud secrets add-iam-policy-binding gemini-api-key \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

## Step 7: Custom Domain Setup (Optional)

### For Cloud Run:
```bash
# 1. Verify domain ownership in Google Search Console

# 2. Map domain to Cloud Run service
gcloud beta run domain-mappings create \
  --service genz-financial-agent \
  --domain your-domain.com \
  --region us-central1

# 3. Update DNS records as instructed
```

### For App Engine:
```bash
# 1. Add custom domain
gcloud app domain-mappings create your-domain.com

# 2. Update DNS records as instructed
```

## Monitoring & Maintenance

### View Logs
```bash
# Cloud Run logs
gcloud run logs read --service genz-financial-agent --region us-central1

# App Engine logs
gcloud app logs tail -s default

# Stream logs in real-time
gcloud run logs tail --service genz-financial-agent --region us-central1
```

### Update Deployment
```bash
# After making code changes:
git add .
git commit -m "Update application"

# For Cloud Run:
./deploy.sh YOUR_PROJECT_ID us-central1 genz-financial-agent

# For App Engine:
gcloud app deploy
```

### Scale Settings
```bash
# Adjust Cloud Run scaling
gcloud run services update genz-financial-agent \
  --min-instances 1 \
  --max-instances 100 \
  --region us-central1

# Adjust memory/CPU
gcloud run services update genz-financial-agent \
  --memory 2Gi \
  --cpu 2 \
  --region us-central1
```

## Cost Optimization

### Estimated Monthly Costs:
- **Cloud Run**: $0-50 for moderate traffic
  - 2 million free requests/month
  - Pay only for what you use
- **App Engine**: $0-100
  - F1 instance has free tier
  - F2 instance ~$50/month
- **Gemini API**: Check current pricing

### Cost Saving Tips:
1. Set maximum instances to prevent runaway costs
2. Use Cloud Run for variable traffic (pay-per-use)
3. Enable Cloud CDN for static assets
4. Set up budget alerts in Google Cloud Console

## Troubleshooting

### Common Issues:

1. **"Permission denied" errors**
   ```bash
   # Grant necessary permissions
   gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
     --member="user:your-email@example.com" \
     --role="roles/owner"
   ```

2. **"Service unavailable" after deployment**
   - Check logs for errors
   - Verify GEMINI_API_KEY is set correctly
   - Increase memory allocation if needed

3. **CORS errors**
   ```bash
   # Set CORS origin for your domain
   gcloud run services update genz-financial-agent \
     --set-env-vars CORS_ORIGIN=https://your-domain.com \
     --region us-central1
   ```

4. **File upload issues**
   - Increase timeout: `--timeout 300`
   - Increase memory: `--memory 2Gi`

## Security Best Practices

1. **Never commit API keys to Git**
   - Use Secret Manager for production
   - Use .env files locally only

2. **Enable Identity-Aware Proxy for authentication**
   ```bash
   gcloud run services update genz-financial-agent \
     --no-allow-unauthenticated \
     --region us-central1
   ```

3. **Set up Cloud Armor for DDoS protection**
   - Available for Load Balancer configurations

4. **Regular security updates**
   ```bash
   npm audit fix
   npm update
   ```

## Support & Resources

- [Google Cloud Run Documentation](https://cloud.google.com/run/docs)
- [App Engine Documentation](https://cloud.google.com/appengine/docs)
- [Gemini API Documentation](https://ai.google.dev/docs)
- [Project Issues](https://github.com/your-username/genz-financial-agent/issues)

## Quick Commands Reference

```bash
# Check deployment status
gcloud run services list

# View service details
gcloud run services describe genz-financial-agent --region us-central1

# Delete deployment (if needed)
gcloud run services delete genz-financial-agent --region us-central1

# View billing
gcloud beta billing accounts list

# Set budget alerts
# Visit: https://console.cloud.google.com/billing/budgets
```

---

**Need Help?** Open an issue in the repository or check the logs for detailed error messages.