# Video Knowledge Capture Platform

AI-powered video knowledge capture platform that extracts learning content from training videos and enables searchable video moments with timestamp-based playback.

## Prerequisites

- AWS CLI configured with credentials for ap-southeast-2
- Node.js 20+
- CDK CLI (`npm install -g aws-cdk`)
- CDKToolkit already bootstrapped in ap-southeast-2

## Deployment

### 1. Install dependencies and build

```bash
npm install
npm run build:backend
```

### 2. Deploy infrastructure

```bash
cd infrastructure
cdk deploy --all
```

Note the outputs from the deploy:
- `VideoKnowledge-Storage.DistributionUrl`
- `VideoKnowledge-Auth.UserPoolId`
- `VideoKnowledge-Auth.UserPoolClientId`
- `VideoKnowledge-Api.ApiUrl` (the endpoint URL from the REST API)

### 3. Create a Cognito user (admin-only, no self-signup)

```bash
aws cognito-idp admin-create-user \
  --user-pool-id <UserPoolId> \
  --username your@email.com \
  --temporary-password 'TempPass123' \
  --region ap-southeast-2
```

On first login, you'll be prompted to set a permanent password.

### 4. Configure and deploy frontend

```bash
cd frontend
cp .env.example .env
```

Edit `.env` with the CDK outputs:

```
VITE_COGNITO_USER_POOL_ID=ap-southeast-2_XXXXXXX
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_API_URL=https://xxxxxxxxxx.execute-api.ap-southeast-2.amazonaws.com/prod
VITE_CDN_URL=https://dxxxxxxxxxx.cloudfront.net
```

Build and upload:

```bash
npm run build
aws s3 sync dist/ s3://videoknowledge-spa-<ACCOUNT_ID>-ap-southeast-2 --delete
```

### 5. Access the application

Open the CloudFront URL from step 2 and sign in with the credentials from step 3.

## Development

```bash
# Start frontend dev server
cd frontend && npm run dev

# Build backend after changes
npm run build:backend

# Synth CDK (validate templates)
cd infrastructure && cdk synth

# Deploy a single stack
cd infrastructure && cdk deploy VideoKnowledge-Api
```

## Architecture

| Stack | Resources |
|-------|-----------|
| VideoKnowledge-Storage | S3 (videos + SPA), DynamoDB, CloudFront |
| VideoKnowledge-Auth | Cognito User Pool |
| VideoKnowledge-Search | OpenSearch Serverless (vector search) |
| VideoKnowledge-Processing | Step Functions, Processing Lambdas, SNS, EventBridge |
| VideoKnowledge-Api | API Gateway, API Lambdas |

## Processing Pipeline

Upload → S3 EventBridge → Step Functions:
1. Transcribe (speech-to-text) + Nova Pro (video analysis) in parallel
2. Titan Text Embeddings V2 (segment embeddings)
3. Index to OpenSearch Serverless
4. Update DynamoDB with analysis results
5. SNS notification
