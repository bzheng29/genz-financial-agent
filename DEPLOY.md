# Deployment Guide - Gen Z Financial Agent

## Prerequisites

1. Google Cloud Account with billing enabled
2. Google Cloud SDK installed locally
3. Docker installed (for Cloud Run deployment)
4. Gemini API Key

## Option 1: Deploy to Google Cloud Run (Recommended)

### Step 1: Setup Google Cloud

```bash
# Install gcloud CLI if not already installed
# https://cloud.google.com/sdk/docs/install

# Login to Google Cloud
gcloud auth login

# Create a new project or select existing
gcloud projects create YOUR_PROJECT_ID
gcloud config set project YOUR_PROJECT_ID

# Enable billing for the project (required)
# Visit: https://console.cloud.google.com/billing

# Enable required APIs
gcloud services enable cloudbuild.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com
```

### Step 2: Configure Environment Variables

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
# Edit .env with your Gemini API key
```

### Step 3: Deploy using the script

```bash
# Make the deploy script executable
chmod +x deploy.sh

# Run the deployment
./deploy.sh YOUR_PROJECT_ID us-central1 genz-financial-agent
```

### Step 4: Set Environment Variables in Cloud Run

```bash
# Set your Gemini API key
gcloud run services update genz-financial-agent \
  --set-env-vars GEMINI_API_KEY=your_actual_api_key \
  --region us-central1
```

## Option 2: Deploy to Google App Engine

### Step 1: Initialize App Engine

```bash
gcloud app create --project=YOUR_PROJECT_ID
```

### Step 2: Deploy

```bash
# Deploy to App Engine
gcloud app deploy app.yaml --project YOUR_PROJECT_ID

# Set environment variables
gcloud app deploy app.yaml \
  --set-env-vars GEMINI_API_KEY=your_actual_api_key
```

### Step 3: View your app

```bash
gcloud app browse
```

## Option 3: Using Cloud Build for CI/CD

### Step 1: Connect your GitHub repository

1. Go to Cloud Build triggers in Google Cloud Console
2. Connect your GitHub repository
3. Create a trigger for main branch

### Step 2: Configure secrets

```bash
# Store API key in Secret Manager
echo -n "your_gemini_api_key" | gcloud secrets create gemini-api-key --data-file=-

# Grant Cloud Build access to the secret
gcloud secrets add-iam-policy-binding gemini-api-key \
  --member=serviceAccount:YOUR_PROJECT_NUMBER@cloudbuild.gserviceaccount.com \
  --role=roles/secretmanager.secretAccessor
```

### Step 3: Push to trigger deployment

```bash
git add .
git commit -m "Deploy to GCP"
git push origin main
```

## Production Considerations

### 1. Security

- Set specific CORS origins in production
- Use Secret Manager for sensitive data
- Enable Cloud Armor for DDoS protection
- Use Identity-Aware Proxy for authentication

### 2. Database

Consider adding a database for persistent storage:
- Cloud Firestore for NoSQL
- Cloud SQL for relational data

### 3. File Storage

For file uploads, consider:
- Google Cloud Storage instead of local uploads
- Implement file size limits and virus scanning

### 4. Monitoring

Set up monitoring:
```bash
# Enable monitoring
gcloud services enable monitoring.googleapis.com

# Set up alerts for errors and performance
```

### 5. Custom Domain

To use a custom domain:

```bash
# For Cloud Run
gcloud run domain-mappings create \
  --service genz-financial-agent \
  --domain your-domain.com \
  --region us-central1

# For App Engine
gcloud app domain-mappings create your-domain.com
```

## Costs Estimation

- **Cloud Run**: ~$0-50/month for moderate traffic
  - Pay per request
  - Free tier: 2 million requests/month
  
- **App Engine**: ~$0-100/month
  - F1 instance: Free tier available
  - F2 instance: ~$50/month

- **Gemini API**: Check current pricing at Google AI Studio

## Troubleshooting

### Port Issues
- Cloud Run uses PORT environment variable
- Default should be 8080

### Memory Issues
- Increase memory in deployment:
```bash
gcloud run deploy --memory 2Gi
```

### Timeout Issues
- Increase timeout for file processing:
```bash
gcloud run deploy --timeout 300
```

### CORS Issues
- Set CORS_ORIGIN environment variable to your frontend domain

## Support

For issues, check:
- Cloud Run logs: `gcloud run logs read`
- App Engine logs: `gcloud app logs tail`
- Cloud Build logs in Google Cloud Console