# Video Knowledge Capture Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a serverless AI-powered video knowledge capture platform that extracts learning content from uploaded training videos and enables hybrid search over video segments with timestamp-based playback.

**Architecture:** Serverless SPA on AWS using CDK for infrastructure. Processing pipeline (Step Functions) orchestrates Transcribe + Nova Pro + Titan Embeddings to analyze videos. OpenSearch Serverless provides hybrid BM25+vector search. React frontend with video.js for playback.

**Tech Stack:** React + TypeScript + Vite + Tailwind + shadcn/ui (frontend), AWS CDK TypeScript (infrastructure), Node.js 20 Lambda (backend), DynamoDB + OpenSearch Serverless + S3 + CloudFront + Cognito + Step Functions + Bedrock + Transcribe (AWS services)

**Key Decisions:**
- Region: ap-southeast-2
- Stack prefix: VideoKnowledge
- CDKToolkit already deployed
- npm workspaces monorepo
- Admin-only Cognito user creation (no self-signup)
- Titan Text Embeddings V2 (not Marengo) for vector search
- OpenSearch Serverless for hybrid search

---

## File Structure

```
video-knowledge-platform/
├── package.json                          # Root workspace config
├── tsconfig.base.json                    # Shared TS config
├── infrastructure/
│   ├── package.json
│   ├── tsconfig.json
│   ├── cdk.json
│   ├── bin/
│   │   └── app.ts                        # CDK app entry point
│   └── lib/
│       ├── storage-stack.ts              # S3 buckets + DynamoDB table
│       ├── auth-stack.ts                 # Cognito user pool (admin-only)
│       ├── search-stack.ts               # OpenSearch Serverless collection
│       ├── processing-stack.ts           # Step Functions + processing Lambdas
│       ├── api-stack.ts                  # API Gateway + API Lambdas
│       └── cdn-stack.ts                  # CloudFront distribution
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── shared/
│   │   ├── types.ts                      # Shared TypeScript interfaces
│   │   ├── dynamodb.ts                   # DynamoDB helper functions
│   │   ├── opensearch.ts                 # OpenSearch client + helpers
│   │   └── bedrock.ts                    # Bedrock invocation helpers
│   ├── api/
│   │   ├── upload-presign.ts             # Generate presigned upload URL
│   │   ├── create-video.ts              # Create video record in DynamoDB
│   │   ├── list-videos.ts              # List user's videos
│   │   ├── get-video.ts                # Get video details
│   │   ├── search.ts                   # Hybrid search handler
│   │   └── delete-video.ts            # Delete video + associated data
│   └── processing/
│       ├── start-transcribe.ts          # Start Transcribe job
│       ├── check-transcribe.ts          # Poll Transcribe status
│       ├── invoke-nova-pro.ts           # Invoke Nova Pro for analysis
│       ├── generate-embeddings.ts       # Invoke Titan Text Embeddings V2
│       ├── index-opensearch.ts          # Index segments to OpenSearch
│       ├── update-dynamodb.ts           # Write analysis results to DDB
│       └── notify-complete.ts           # Send SNS notification
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── index.html
    └── src/
        ├── main.tsx                      # App entry
        ├── App.tsx                       # Router setup
        ├── lib/
        │   ├── api.ts                    # API client
        │   └── auth.ts                   # Cognito auth helpers
        ├── hooks/
        │   ├── useAuth.ts               # Auth state hook
        │   ├── useUpload.ts             # Upload with progress hook
        │   ├── useVideo.ts              # Video data fetching hook
        │   └── useSearch.ts             # Search hook
        ├── components/
        │   ├── Layout.tsx               # App shell with nav
        │   ├── VideoPlayer.tsx          # video.js with timestamp jump
        │   ├── SearchBar.tsx            # Search input component
        │   ├── SearchResults.tsx        # Search results with timestamps
        │   ├── VideoUpload.tsx          # Upload form with progress
        │   ├── VideoSummary.tsx         # Summary display
        │   ├── KeyConcepts.tsx          # Concepts list with timestamps
        │   ├── ActionItems.tsx          # Action items with timestamps
        │   └── SegmentTimeline.tsx      # Visual segment timeline
        └── pages/
            ├── Dashboard.tsx            # Recent videos + search
            ├── Upload.tsx               # Upload page
            ├── VideoDetail.tsx          # Video detail page
            ├── Search.tsx               # Search results page
            └── Login.tsx                # Login page
```

---

## Phase 1: Infrastructure (CDK)

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `infrastructure/package.json`
- Create: `infrastructure/tsconfig.json`
- Create: `infrastructure/cdk.json`
- Create: `infrastructure/bin/app.ts`
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`

- [ ] **Step 1: Create root package.json with workspaces**

```json
{
  "name": "video-knowledge-platform",
  "private": true,
  "workspaces": [
    "infrastructure",
    "backend",
    "frontend"
  ],
  "scripts": {
    "build:backend": "npm run build --workspace=backend",
    "build:infra": "npm run build --workspace=infrastructure",
    "build:frontend": "npm run build --workspace=frontend",
    "cdk": "npm run cdk --workspace=infrastructure"
  }
}
```

- [ ] **Step 2: Create tsconfig.base.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 3: Create infrastructure/package.json**

```json
{
  "name": "infrastructure",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "tsc",
    "cdk": "cdk",
    "synth": "cdk synth",
    "deploy": "cdk deploy --all"
  },
  "dependencies": {
    "aws-cdk-lib": "^2.170.0",
    "constructs": "^10.4.2"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "aws-cdk": "^2.170.0"
  }
}
```

- [ ] **Step 4: Create infrastructure/tsconfig.json**

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "."
  },
  "include": ["bin/**/*", "lib/**/*"]
}
```

- [ ] **Step 5: Create infrastructure/cdk.json**

```json
{
  "app": "npx ts-node bin/app.ts",
  "context": {
    "@aws-cdk/aws-lambda:recognizeLayerVersion": true,
    "@aws-cdk/core:stackRelativeExports": true
  }
}
```

- [ ] **Step 6: Create infrastructure/bin/app.ts (empty shell)**

```typescript
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';

const app = new cdk.App();

const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' };

// Stacks will be added in subsequent tasks
```

- [ ] **Step 7: Create backend/package.json**

```json
{
  "name": "backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "tsc"
  },
  "dependencies": {
    "@aws-sdk/client-dynamodb": "^3.700.0",
    "@aws-sdk/lib-dynamodb": "^3.700.0",
    "@aws-sdk/client-s3": "^3.700.0",
    "@aws-sdk/s3-request-presigner": "^3.700.0",
    "@aws-sdk/client-transcribe": "^3.700.0",
    "@aws-sdk/client-bedrock-runtime": "^3.700.0",
    "@aws-sdk/client-sns": "^3.700.0",
    "@opensearch-project/opensearch": "^2.12.0",
    "@aws-sdk/credential-provider-node": "^3.700.0",
    "ulid": "^2.3.0"
  },
  "devDependencies": {
    "@types/aws-lambda": "^8.10.145",
    "typescript": "^5.7.0"
  }
}
```

- [ ] **Step 8: Create backend/tsconfig.json**

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "."
  },
  "include": ["shared/**/*", "api/**/*", "processing/**/*"]
}
```

- [ ] **Step 9: Install dependencies**

Run: `cd /Users/zongshi/code/knowledge-capture-demo && npm install`
Expected: Successful install with node_modules created

- [ ] **Step 10: Commit**

```bash
git init
git add package.json tsconfig.base.json infrastructure/ backend/package.json backend/tsconfig.json
git commit -m "feat: scaffold monorepo with infrastructure and backend workspaces"
```

---

### Task 2: Storage Stack (S3 + DynamoDB)

**Files:**
- Create: `infrastructure/lib/storage-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create storage-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export class StorageStack extends cdk.Stack {
  public readonly videosBucket: s3.Bucket;
  public readonly spaBucket: s3.Bucket;
  public readonly videosTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.videosBucket = new s3.Bucket(this, 'VideosBucket', {
      bucketName: `videoknowledge-videos-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
          maxAge: 3600,
        },
      ],
      eventBridgeEnabled: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.spaBucket = new s3.Bucket(this, 'SpaBucket', {
      bucketName: `videoknowledge-spa-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.videosTable = new dynamodb.Table(this, 'VideosTable', {
      tableName: 'VideoKnowledge-Videos',
      partitionKey: { name: 'videoId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoveryEnabled: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.videosTable.addGlobalSecondaryIndex({
      indexName: 'userId-uploadDate-index',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'uploadDate', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts**

```typescript
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { StorageStack } from '../lib/storage-stack';

const app = new cdk.App();

const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' };

const storage = new StorageStack(app, 'VideoKnowledge-Storage', { env });
```

- [ ] **Step 3: Verify synth works**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: CloudFormation template output with S3 buckets and DynamoDB table

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/storage-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add storage stack with S3 buckets and DynamoDB table"
```

---

### Task 3: Auth Stack (Cognito)

**Files:**
- Create: `infrastructure/lib/auth-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create auth-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

export class AuthStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: 'VideoKnowledge-Users',
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: false },
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.userPoolClient = this.userPool.addClient('WebClient', {
      userPoolClientName: 'VideoKnowledge-WebClient',
      authFlows: {
        userPassword: true,
        userSrp: true,
      },
      preventUserExistenceErrors: true,
    });

    new cdk.CfnOutput(this, 'UserPoolId', { value: this.userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: this.userPoolClient.userPoolClientId });
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts to add auth stack**

Add after storage stack:

```typescript
import { AuthStack } from '../lib/auth-stack';

const auth = new AuthStack(app, 'VideoKnowledge-Auth', { env });
```

- [ ] **Step 3: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: Two stacks synthesized successfully

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/auth-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add auth stack with admin-only Cognito user pool"
```

---

### Task 4: Search Stack (OpenSearch Serverless)

**Files:**
- Create: `infrastructure/lib/search-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create search-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as opensearchserverless from 'aws-cdk-lib/aws-opensearchserverless';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export interface SearchStackProps extends cdk.StackProps {
  lambdaRoleArn?: string;
}

export class SearchStack extends cdk.Stack {
  public readonly collectionEndpoint: string;
  public readonly collectionArn: string;
  public readonly collectionName: string;

  constructor(scope: Construct, id: string, props?: SearchStackProps) {
    super(scope, id, props);

    this.collectionName = 'videoknowledge-segments';

    const encryptionPolicy = new opensearchserverless.CfnSecurityPolicy(this, 'EncryptionPolicy', {
      name: 'videoknowledge-encryption',
      type: 'encryption',
      policy: JSON.stringify({
        Rules: [{ ResourceType: 'collection', Resource: [`collection/${this.collectionName}`] }],
        AWSOwnedKey: true,
      }),
    });

    const networkPolicy = new opensearchserverless.CfnSecurityPolicy(this, 'NetworkPolicy', {
      name: 'videoknowledge-network',
      type: 'network',
      policy: JSON.stringify([
        {
          Rules: [
            { ResourceType: 'collection', Resource: [`collection/${this.collectionName}`] },
            { ResourceType: 'dashboard', Resource: [`collection/${this.collectionName}`] },
          ],
          AllowFromPublic: true,
        },
      ]),
    });

    const collection = new opensearchserverless.CfnCollection(this, 'SegmentsCollection', {
      name: this.collectionName,
      type: 'VECTORSEARCH',
    });

    collection.addDependency(encryptionPolicy);
    collection.addDependency(networkPolicy);

    this.collectionEndpoint = collection.attrCollectionEndpoint;
    this.collectionArn = collection.attrArn;

    new cdk.CfnOutput(this, 'CollectionEndpoint', { value: this.collectionEndpoint });
    new cdk.CfnOutput(this, 'CollectionArn', { value: this.collectionArn });
  }

  public grantReadWrite(role: iam.IRole): void {
    const accessPolicy = new opensearchserverless.CfnAccessPolicy(this, 'DataAccessPolicy', {
      name: 'videoknowledge-data-access',
      type: 'data',
      policy: JSON.stringify([
        {
          Rules: [
            {
              ResourceType: 'index',
              Resource: [`index/${this.collectionName}/*`],
              Permission: ['aoss:CreateIndex', 'aoss:UpdateIndex', 'aoss:DescribeIndex', 'aoss:ReadDocument', 'aoss:WriteDocument'],
            },
            {
              ResourceType: 'collection',
              Resource: [`collection/${this.collectionName}`],
              Permission: ['aoss:CreateCollectionItems', 'aoss:DescribeCollectionItems', 'aoss:UpdateCollectionItems'],
            },
          ],
          Principal: [role.roleArn],
        },
      ]),
    });
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts**

```typescript
import { SearchStack } from '../lib/search-stack';

const search = new SearchStack(app, 'VideoKnowledge-Search', { env });
```

- [ ] **Step 3: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: Three stacks synthesized

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/search-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add search stack with OpenSearch Serverless vector collection"
```

---

### Task 5: Processing Stack (Step Functions + Lambda)

**Files:**
- Create: `infrastructure/lib/processing-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create processing-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as eventsTargets from 'aws-cdk-lib/aws-events-targets';
import * as path from 'path';
import { Construct } from 'constructs';

export interface ProcessingStackProps extends cdk.StackProps {
  videosBucket: s3.IBucket;
  videosTable: dynamodb.ITable;
  opensearchEndpoint: string;
  opensearchCollectionArn: string;
}

export class ProcessingStack extends cdk.Stack {
  public readonly processingRole: iam.Role;
  public readonly notificationTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: ProcessingStackProps) {
    super(scope, id, props);

    this.notificationTopic = new sns.Topic(this, 'NotificationTopic', {
      topicName: 'VideoKnowledge-ProcessingComplete',
    });

    this.processingRole = new iam.Role(this, 'ProcessingLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    props.videosBucket.grantReadWrite(this.processingRole);
    props.videosTable.grantReadWriteData(this.processingRole);

    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['transcribe:StartTranscriptionJob', 'transcribe:GetTranscriptionJob'],
      resources: ['*'],
    }));

    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [
        `arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.nova-pro-v1:0`,
        `arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.titan-embed-text-v2:0`,
      ],
    }));

    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['aoss:APIAccessAll'],
      resources: [props.opensearchCollectionArn],
    }));

    this.notificationTopic.grantPublish(this.processingRole);

    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      role: this.processingRole,
      timeout: cdk.Duration.minutes(5),
      memorySize: 512,
      environment: {
        VIDEOS_TABLE_NAME: props.videosTable.tableName,
        VIDEOS_BUCKET_NAME: props.videosBucket.bucketName,
        OPENSEARCH_ENDPOINT: props.opensearchEndpoint,
        OPENSEARCH_INDEX_NAME: 'video-segments',
        BEDROCK_NOVA_PRO_MODEL_ID: 'amazon.nova-pro-v1:0',
        BEDROCK_TITAN_EMBED_MODEL_ID: 'amazon.titan-embed-text-v2:0',
        SNS_TOPIC_ARN: this.notificationTopic.topicArn,
      },
    };

    const startTranscribeFn = new lambda.Function(this, 'StartTranscribeFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-StartTranscribe',
      handler: 'processing/start-transcribe.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
    });

    const checkTranscribeFn = new lambda.Function(this, 'CheckTranscribeFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-CheckTranscribe',
      handler: 'processing/check-transcribe.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
    });

    const invokeNovaProFn = new lambda.Function(this, 'InvokeNovaProFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-InvokeNovaPro',
      handler: 'processing/invoke-nova-pro.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
      timeout: cdk.Duration.minutes(15),
      memorySize: 1024,
    });

    const generateEmbeddingsFn = new lambda.Function(this, 'GenerateEmbeddingsFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-GenerateEmbeddings',
      handler: 'processing/generate-embeddings.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
      timeout: cdk.Duration.minutes(10),
    });

    const indexOpensearchFn = new lambda.Function(this, 'IndexOpensearchFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-IndexOpensearch',
      handler: 'processing/index-opensearch.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
    });

    const updateDynamoDbFn = new lambda.Function(this, 'UpdateDynamoDbFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-UpdateDynamoDB',
      handler: 'processing/update-dynamodb.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
    });

    const notifyCompleteFn = new lambda.Function(this, 'NotifyCompleteFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-NotifyComplete',
      handler: 'processing/notify-complete.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
    });

    // Step Functions state machine
    const startTranscribe = new tasks.LambdaInvoke(this, 'StartTranscribe', {
      lambdaFunction: startTranscribeFn,
      resultPath: '$.transcribeJob',
      payloadResponseOnly: true,
    });

    const checkTranscribe = new tasks.LambdaInvoke(this, 'CheckTranscribe', {
      lambdaFunction: checkTranscribeFn,
      resultPath: '$.transcribeStatus',
      payloadResponseOnly: true,
    });

    const waitForTranscribe = new sfn.Wait(this, 'WaitForTranscribe', {
      time: sfn.WaitTime.duration(cdk.Duration.seconds(30)),
    });

    const isTranscribeComplete = new sfn.Choice(this, 'IsTranscribeComplete')
      .when(sfn.Condition.stringEquals('$.transcribeStatus.status', 'COMPLETED'), new sfn.Pass(this, 'TranscribeComplete'))
      .when(sfn.Condition.stringEquals('$.transcribeStatus.status', 'FAILED'), new sfn.Fail(this, 'TranscribeFailed', { error: 'TranscribeFailed' }))
      .otherwise(waitForTranscribe);

    const transcribeLoop = startTranscribe
      .next(waitForTranscribe)
      .next(checkTranscribe)
      .next(isTranscribeComplete);

    const invokeNovaPro = new tasks.LambdaInvoke(this, 'InvokeNovaPro', {
      lambdaFunction: invokeNovaProFn,
      resultPath: '$.novaProResult',
      payloadResponseOnly: true,
    });

    const parallelAnalysis = new sfn.Parallel(this, 'ParallelAnalysis')
      .branch(transcribeLoop)
      .branch(invokeNovaPro);

    const generateEmbeddings = new tasks.LambdaInvoke(this, 'GenerateEmbeddings', {
      lambdaFunction: generateEmbeddingsFn,
      resultPath: '$.embeddings',
      payloadResponseOnly: true,
    });

    const indexOpensearch = new tasks.LambdaInvoke(this, 'IndexOpenSearch', {
      lambdaFunction: indexOpensearchFn,
      resultPath: '$.indexResult',
      payloadResponseOnly: true,
    });

    const updateDynamoDb = new tasks.LambdaInvoke(this, 'UpdateDynamoDB', {
      lambdaFunction: updateDynamoDbFn,
      resultPath: '$.updateResult',
      payloadResponseOnly: true,
    });

    const notifyComplete = new tasks.LambdaInvoke(this, 'NotifyComplete', {
      lambdaFunction: notifyCompleteFn,
      resultPath: '$.notifyResult',
      payloadResponseOnly: true,
    });

    const definition = parallelAnalysis
      .next(generateEmbeddings)
      .next(indexOpensearch)
      .next(updateDynamoDb)
      .next(notifyComplete);

    const stateMachine = new sfn.StateMachine(this, 'ProcessingStateMachine', {
      stateMachineName: 'VideoKnowledge-Processing',
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: cdk.Duration.hours(1),
    });

    // EventBridge rule: S3 upload triggers Step Functions
    const rule = new events.Rule(this, 'VideoUploadRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [props.videosBucket.bucketName] },
          object: { key: [{ prefix: 'uploads/' }] },
        },
      },
    });

    rule.addTarget(new eventsTargets.SfnStateMachine(stateMachine, {
      input: events.RuleTargetInput.fromEventPath('$.detail'),
    }));
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts**

```typescript
import { ProcessingStack } from '../lib/processing-stack';

const processing = new ProcessingStack(app, 'VideoKnowledge-Processing', {
  env,
  videosBucket: storage.videosBucket,
  videosTable: storage.videosTable,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});
```

- [ ] **Step 3: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: Four stacks synthesized

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/processing-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add processing stack with Step Functions pipeline and Lambda functions"
```

---

### Task 6: API Stack (API Gateway + Lambda)

**Files:**
- Create: `infrastructure/lib/api-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create api-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as path from 'path';
import { Construct } from 'constructs';

export interface ApiStackProps extends cdk.StackProps {
  videosBucket: s3.IBucket;
  videosTable: dynamodb.ITable;
  userPool: cognito.IUserPool;
  opensearchEndpoint: string;
  opensearchCollectionArn: string;
}

export class ApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const apiRole = new iam.Role(this, 'ApiLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    props.videosBucket.grantReadWrite(apiRole);
    props.videosTable.grantReadWriteData(apiRole);

    apiRole.addToPolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [`arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.titan-embed-text-v2:0`],
    }));

    apiRole.addToPolicy(new iam.PolicyStatement({
      actions: ['aoss:APIAccessAll'],
      resources: [props.opensearchCollectionArn],
    }));

    const lambdaDefaults = {
      runtime: lambda.Runtime.NODEJS_20_X,
      role: apiRole,
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
      environment: {
        VIDEOS_TABLE_NAME: props.videosTable.tableName,
        VIDEOS_BUCKET_NAME: props.videosBucket.bucketName,
        OPENSEARCH_ENDPOINT: props.opensearchEndpoint,
        OPENSEARCH_INDEX_NAME: 'video-segments',
        BEDROCK_TITAN_EMBED_MODEL_ID: 'amazon.titan-embed-text-v2:0',
        COGNITO_USER_POOL_ID: props.userPool.userPoolId,
      },
    };

    const uploadPresignFn = new lambda.Function(this, 'UploadPresignFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-UploadPresign',
      handler: 'api/upload-presign.handler',
    });

    const createVideoFn = new lambda.Function(this, 'CreateVideoFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-CreateVideo',
      handler: 'api/create-video.handler',
    });

    const listVideosFn = new lambda.Function(this, 'ListVideosFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-ListVideos',
      handler: 'api/list-videos.handler',
    });

    const getVideoFn = new lambda.Function(this, 'GetVideoFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-GetVideo',
      handler: 'api/get-video.handler',
    });

    const searchFn = new lambda.Function(this, 'SearchFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-Search',
      handler: 'api/search.handler',
    });

    const deleteVideoFn = new lambda.Function(this, 'DeleteVideoFn', {
      ...lambdaDefaults,
      functionName: 'VideoKnowledge-DeleteVideo',
      handler: 'api/delete-video.handler',
    });

    this.api = new apigateway.RestApi(this, 'Api', {
      restApiName: 'VideoKnowledge-API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'Authorizer', {
      cognitoUserPools: [props.userPool],
    });

    const authOptions: apigateway.MethodOptions = {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    };

    const apiResource = this.api.root.addResource('api');

    const upload = apiResource.addResource('upload');
    const presign = upload.addResource('presign');
    presign.addMethod('POST', new apigateway.LambdaIntegration(uploadPresignFn), authOptions);

    const videos = apiResource.addResource('videos');
    videos.addMethod('POST', new apigateway.LambdaIntegration(createVideoFn), authOptions);
    videos.addMethod('GET', new apigateway.LambdaIntegration(listVideosFn), authOptions);

    const videoById = videos.addResource('{id}');
    videoById.addMethod('GET', new apigateway.LambdaIntegration(getVideoFn), authOptions);
    videoById.addMethod('DELETE', new apigateway.LambdaIntegration(deleteVideoFn), authOptions);

    const searchResource = apiResource.addResource('search');
    searchResource.addMethod('GET', new apigateway.LambdaIntegration(searchFn), authOptions);

    new cdk.CfnOutput(this, 'ApiUrl', { value: this.api.url });
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts**

```typescript
import { ApiStack } from '../lib/api-stack';

const api = new ApiStack(app, 'VideoKnowledge-Api', {
  env,
  videosBucket: storage.videosBucket,
  videosTable: storage.videosTable,
  userPool: auth.userPool,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});
```

- [ ] **Step 3: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: Five stacks synthesized

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/api-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add API stack with Gateway, Lambda handlers, and Cognito auth"
```

---

### Task 7: CDN Stack (CloudFront)

**Files:**
- Create: `infrastructure/lib/cdn-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Create cdn-stack.ts**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

export interface CdnStackProps extends cdk.StackProps {
  spaBucket: s3.IBucket;
  videosBucket: s3.IBucket;
}

export class CdnStack extends cdk.Stack {
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: CdnStackProps) {
    super(scope, id, props);

    const spaOriginAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'SpaOAI');
    props.spaBucket.grantRead(spaOriginAccessIdentity);

    const videosOriginAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'VideosOAI');
    props.videosBucket.grantRead(videosOriginAccessIdentity);

    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(props.spaBucket, { originAccessIdentity: spaOriginAccessIdentity }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        '/videos/*': {
          origin: new origins.S3Origin(props.videosBucket, { originAccessIdentity: videosOriginAccessIdentity }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        },
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],
    });

    new cdk.CfnOutput(this, 'DistributionUrl', {
      value: `https://${this.distribution.distributionDomainName}`,
    });
  }
}
```

- [ ] **Step 2: Update infrastructure/bin/app.ts (final version)**

```typescript
#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { StorageStack } from '../lib/storage-stack';
import { AuthStack } from '../lib/auth-stack';
import { SearchStack } from '../lib/search-stack';
import { ProcessingStack } from '../lib/processing-stack';
import { ApiStack } from '../lib/api-stack';
import { CdnStack } from '../lib/cdn-stack';

const app = new cdk.App();

const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' };

const storage = new StorageStack(app, 'VideoKnowledge-Storage', { env });

const auth = new AuthStack(app, 'VideoKnowledge-Auth', { env });

const search = new SearchStack(app, 'VideoKnowledge-Search', { env });

const processing = new ProcessingStack(app, 'VideoKnowledge-Processing', {
  env,
  videosBucket: storage.videosBucket,
  videosTable: storage.videosTable,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});

const api = new ApiStack(app, 'VideoKnowledge-Api', {
  env,
  videosBucket: storage.videosBucket,
  videosTable: storage.videosTable,
  userPool: auth.userPool,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});

const cdn = new CdnStack(app, 'VideoKnowledge-Cdn', {
  env,
  spaBucket: storage.spaBucket,
  videosBucket: storage.videosBucket,
});

// Grant OpenSearch data access to both processing and api roles
search.grantReadWrite(processing.processingRole);
search.grantReadWrite(api.api.node.findChild('ApiLambdaRole') as any);
```

- [ ] **Step 3: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: Six stacks synthesized

- [ ] **Step 4: Commit**

```bash
git add infrastructure/lib/cdn-stack.ts infrastructure/bin/app.ts
git commit -m "feat: add CDN stack with CloudFront for SPA and video delivery"
```

---

## Phase 2: Backend Lambda Functions

### Task 8: Shared Types and Utilities

**Files:**
- Create: `backend/shared/types.ts`
- Create: `backend/shared/dynamodb.ts`
- Create: `backend/shared/opensearch.ts`
- Create: `backend/shared/bedrock.ts`

- [ ] **Step 1: Create backend/shared/types.ts**

```typescript
export interface Video {
  videoId: string;
  userId: string;
  title: string;
  description?: string;
  uploadDate: string;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  duration?: number;
  fileSize?: number;
  s3Key: string;
  thumbnailS3Key?: string;
  summary?: string;
  keyConcepts?: KeyConcept[];
  actionItems?: ActionItem[];
  segments?: Segment[];
  transcriptS3Key?: string;
  processingStarted?: string;
  processingCompleted?: string;
  errorMessage?: string;
}

export interface KeyConcept {
  concept: string;
  definition: string;
  timestamp: string;
  timestampSeconds: number;
}

export interface ActionItem {
  item: string;
  timestamp: string;
  timestampSeconds: number;
}

export interface Segment {
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  visualDescription: string;
  transcriptText?: string;
}

export interface NovaProResponse {
  summary: string;
  key_concepts: Array<{
    concept: string;
    definition: string;
    timestamp: string;
  }>;
  action_items: Array<{
    item: string;
    timestamp: string;
  }>;
  segments: Array<{
    start_time: string;
    end_time: string;
    topic: string;
    visual_description: string;
  }>;
}

export interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export function parseTimestamp(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}
```

- [ ] **Step 2: Create backend/shared/dynamodb.ts**

```typescript
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, DeleteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { Video } from './types';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.VIDEOS_TABLE_NAME!;

export async function putVideo(video: Video): Promise<void> {
  await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: video }));
}

export async function getVideo(videoId: string, userId: string): Promise<Video | undefined> {
  const result = await docClient.send(new GetCommand({
    TableName: TABLE_NAME,
    Key: { videoId, userId },
  }));
  return result.Item as Video | undefined;
}

export async function listVideosByUser(userId: string): Promise<Video[]> {
  const result = await docClient.send(new QueryCommand({
    TableName: TABLE_NAME,
    IndexName: 'userId-uploadDate-index',
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: { ':userId': userId },
    ScanIndexForward: false,
  }));
  return (result.Items || []) as Video[];
}

export async function updateVideoStatus(videoId: string, userId: string, status: Video['status'], extra?: Partial<Video>): Promise<void> {
  const updates: string[] = ['#status = :status'];
  const names: Record<string, string> = { '#status': 'status' };
  const values: Record<string, any> = { ':status': status };

  if (extra) {
    Object.entries(extra).forEach(([key, value]) => {
      if (key !== 'videoId' && key !== 'userId' && key !== 'status') {
        updates.push(`#${key} = :${key}`);
        names[`#${key}`] = key;
        values[`:${key}`] = value;
      }
    });
  }

  await docClient.send(new UpdateCommand({
    TableName: TABLE_NAME,
    Key: { videoId, userId },
    UpdateExpression: `SET ${updates.join(', ')}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  }));
}

export async function deleteVideo(videoId: string, userId: string): Promise<void> {
  await docClient.send(new DeleteCommand({
    TableName: TABLE_NAME,
    Key: { videoId, userId },
  }));
}
```

- [ ] **Step 3: Create backend/shared/opensearch.ts**

```typescript
import { Client } from '@opensearch-project/opensearch';
import { AwsSigv4Signer } from '@opensearch-project/opensearch/aws';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { SearchResult } from './types';

const ENDPOINT = process.env.OPENSEARCH_ENDPOINT!;
const INDEX_NAME = process.env.OPENSEARCH_INDEX_NAME!;

function getClient(): Client {
  return new Client({
    ...AwsSigv4Signer({
      region: 'ap-southeast-2',
      service: 'aoss',
      getCredentials: () => defaultProvider()(),
    }),
    node: ENDPOINT,
  });
}

export async function createIndexIfNotExists(): Promise<void> {
  const client = getClient();
  const exists = await client.indices.exists({ index: INDEX_NAME });
  if (exists.body) return;

  await client.indices.create({
    index: INDEX_NAME,
    body: {
      settings: {
        'index.knn': true,
      },
      mappings: {
        properties: {
          videoId: { type: 'keyword' },
          segmentId: { type: 'keyword' },
          userId: { type: 'keyword' },
          startTime: { type: 'integer' },
          endTime: { type: 'integer' },
          topic: { type: 'text' },
          transcriptText: { type: 'text', analyzer: 'standard' },
          visualDescription: { type: 'text' },
          concepts: { type: 'keyword' },
          embeddingVector: {
            type: 'knn_vector',
            dimension: 1024,
            method: {
              name: 'hnsw',
              engine: 'nmslib',
              parameters: { ef_construction: 128, m: 24 },
            },
          },
        },
      },
    },
  });
}

export async function indexSegment(doc: {
  videoId: string;
  segmentId: string;
  userId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  concepts: string[];
  embeddingVector: number[];
}): Promise<void> {
  const client = getClient();
  await client.index({
    index: INDEX_NAME,
    id: `${doc.videoId}_${doc.segmentId}`,
    body: doc,
  });
}

export async function hybridSearch(query: string, queryEmbedding: number[], userId: string): Promise<SearchResult[]> {
  const client = getClient();
  const response = await client.search({
    index: INDEX_NAME,
    body: {
      query: {
        bool: {
          must: [{ term: { userId } }],
          should: [
            {
              multi_match: {
                query,
                fields: ['transcriptText^2', 'visualDescription', 'topic', 'concepts'],
              },
            },
            {
              knn: {
                embeddingVector: {
                  vector: queryEmbedding,
                  k: 10,
                },
              },
            },
          ],
        },
      },
      _source: ['videoId', 'segmentId', 'startTime', 'endTime', 'topic', 'transcriptText', 'visualDescription'],
      size: 20,
    },
  });

  return response.body.hits.hits.map((hit: any) => ({
    ...hit._source,
    score: hit._score,
  }));
}

export async function deleteSegmentsByVideoId(videoId: string): Promise<void> {
  const client = getClient();
  await client.deleteByQuery({
    index: INDEX_NAME,
    body: { query: { term: { videoId } } },
  });
}
```

- [ ] **Step 4: Create backend/shared/bedrock.ts**

```typescript
import { BedrockRuntimeClient, ConverseCommand, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { NovaProResponse } from './types';

const client = new BedrockRuntimeClient({ region: 'ap-southeast-2' });

const NOVA_PRO_MODEL_ID = process.env.BEDROCK_NOVA_PRO_MODEL_ID || 'amazon.nova-pro-v1:0';
const TITAN_EMBED_MODEL_ID = process.env.BEDROCK_TITAN_EMBED_MODEL_ID || 'amazon.titan-embed-text-v2:0';

const NOVA_PRO_PROMPT = `Analyze this training video and return a JSON object with the following structure:

{
  "summary": "<200 word max learning summary>",
  "key_concepts": [
    {
      "concept": "<term or concept name>",
      "definition": "<1-2 sentence definition>",
      "timestamp": "<MM:SS when first introduced>"
    }
  ],
  "action_items": [
    {
      "item": "<specific action the learner should take>",
      "timestamp": "<MM:SS when mentioned>"
    }
  ],
  "segments": [
    {
      "start_time": "<MM:SS>",
      "end_time": "<MM:SS>",
      "topic": "<segment topic>",
      "visual_description": "<what is shown on screen: slides, whiteboard, demo, etc.>"
    }
  ]
}

Rules:
- Timestamps must be accurate to the nearest 5 seconds
- Segments should be 2-5 minutes each
- Key concepts should include definitions suitable for a glossary
- Action items should be concrete and actionable
- Visual descriptions should mention specific content shown (diagrams, code, UI elements)
- Return ONLY valid JSON, no markdown or explanation`;

export async function analyzeVideoWithNovaPro(s3Uri: string): Promise<NovaProResponse> {
  const response = await client.send(new ConverseCommand({
    modelId: NOVA_PRO_MODEL_ID,
    messages: [
      {
        role: 'user',
        content: [
          {
            video: {
              format: 'mp4',
              source: { s3Location: { uri: s3Uri, bucketOwner: undefined } },
            },
          },
          { text: NOVA_PRO_PROMPT },
        ],
      },
    ],
    inferenceConfig: {
      maxTokens: 4096,
      temperature: 0.1,
    },
  }));

  const textContent = response.output?.message?.content?.find(c => c.text);
  if (!textContent?.text) throw new Error('No text response from Nova Pro');

  const jsonStr = textContent.text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(jsonStr) as NovaProResponse;
}

export async function generateTextEmbedding(text: string): Promise<number[]> {
  const response = await client.send(new InvokeModelCommand({
    modelId: TITAN_EMBED_MODEL_ID,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify({
      inputText: text,
      dimensions: 1024,
      normalize: true,
    }),
  }));

  const result = JSON.parse(new TextDecoder().decode(response.body));
  return result.embedding;
}
```

- [ ] **Step 5: Commit**

```bash
git add backend/shared/
git commit -m "feat: add shared backend utilities (types, DynamoDB, OpenSearch, Bedrock)"
```

---

### Task 9: API Lambda Handlers

**Files:**
- Create: `backend/api/upload-presign.ts`
- Create: `backend/api/create-video.ts`
- Create: `backend/api/list-videos.ts`
- Create: `backend/api/get-video.ts`
- Create: `backend/api/search.ts`
- Create: `backend/api/delete-video.ts`

- [ ] **Step 1: Create backend/api/upload-presign.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ulid } from 'ulid';

const s3 = new S3Client({});
const BUCKET_NAME = process.env.VIDEOS_BUCKET_NAME!;

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const body = JSON.parse(event.body || '{}');
  const { fileName, contentType } = body;

  if (!fileName || !contentType) {
    return { statusCode: 400, body: JSON.stringify({ error: 'fileName and contentType required' }) };
  }

  const videoId = ulid();
  const s3Key = `uploads/${userId}/${videoId}/${fileName}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    ContentType: contentType,
  });

  const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });

  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ presignedUrl, videoId, s3Key }),
  };
}
```

- [ ] **Step 2: Create backend/api/create-video.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { putVideo } from '../shared/dynamodb';
import { Video } from '../shared/types';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const body = JSON.parse(event.body || '{}');
  const { videoId, title, description, s3Key, fileSize } = body;

  if (!videoId || !title || !s3Key) {
    return { statusCode: 400, body: JSON.stringify({ error: 'videoId, title, and s3Key required' }) };
  }

  const video: Video = {
    videoId,
    userId,
    title,
    description,
    s3Key,
    fileSize,
    uploadDate: new Date().toISOString(),
    status: 'processing',
  };

  await putVideo(video);

  return {
    statusCode: 201,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(video),
  };
}
```

- [ ] **Step 3: Create backend/api/list-videos.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { listVideosByUser } from '../shared/dynamodb';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const videos = await listVideosByUser(userId);

  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ videos }),
  };
}
```

- [ ] **Step 4: Create backend/api/get-video.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getVideo } from '../shared/dynamodb';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const videoId = event.pathParameters?.id;
  if (!videoId) return { statusCode: 400, body: JSON.stringify({ error: 'videoId required' }) };

  const video = await getVideo(videoId, userId);
  if (!video) return { statusCode: 404, body: JSON.stringify({ error: 'Video not found' }) };

  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(video),
  };
}
```

- [ ] **Step 5: Create backend/api/search.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { hybridSearch } from '../shared/opensearch';
import { generateTextEmbedding } from '../shared/bedrock';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const query = event.queryStringParameters?.q;
  if (!query) return { statusCode: 400, body: JSON.stringify({ error: 'query parameter q required' }) };

  const queryEmbedding = await generateTextEmbedding(query);
  const results = await hybridSearch(query, queryEmbedding, userId);

  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ results }),
  };
}
```

- [ ] **Step 6: Create backend/api/delete-video.ts**

```typescript
import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getVideo, deleteVideo } from '../shared/dynamodb';
import { deleteSegmentsByVideoId } from '../shared/opensearch';

const s3 = new S3Client({});
const BUCKET_NAME = process.env.VIDEOS_BUCKET_NAME!;

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };

  const videoId = event.pathParameters?.id;
  if (!videoId) return { statusCode: 400, body: JSON.stringify({ error: 'videoId required' }) };

  const video = await getVideo(videoId, userId);
  if (!video) return { statusCode: 404, body: JSON.stringify({ error: 'Video not found' }) };

  // Delete S3 objects
  const prefix = `uploads/${userId}/${videoId}/`;
  const listResult = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET_NAME, Prefix: prefix }));
  if (listResult.Contents) {
    await Promise.all(
      listResult.Contents.map(obj =>
        s3.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: obj.Key! }))
      )
    );
  }

  // Delete from OpenSearch
  await deleteSegmentsByVideoId(videoId);

  // Delete from DynamoDB
  await deleteVideo(videoId, userId);

  return {
    statusCode: 200,
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ message: 'Video deleted' }),
  };
}
```

- [ ] **Step 7: Commit**

```bash
git add backend/api/
git commit -m "feat: add API Lambda handlers (upload, CRUD, search, delete)"
```

---

### Task 10: Processing Lambda Handlers

**Files:**
- Create: `backend/processing/start-transcribe.ts`
- Create: `backend/processing/check-transcribe.ts`
- Create: `backend/processing/invoke-nova-pro.ts`
- Create: `backend/processing/generate-embeddings.ts`
- Create: `backend/processing/index-opensearch.ts`
- Create: `backend/processing/update-dynamodb.ts`
- Create: `backend/processing/notify-complete.ts`

- [ ] **Step 1: Create backend/processing/start-transcribe.ts**

```typescript
import { TranscribeClient, StartTranscriptionJobCommand } from '@aws-sdk/client-transcribe';
import { ulid } from 'ulid';

const transcribe = new TranscribeClient({});
const BUCKET_NAME = process.env.VIDEOS_BUCKET_NAME!;

export async function handler(event: any): Promise<any> {
  const { bucket, object } = event;
  const s3Key = object?.key || event.s3Key;
  const bucketName = bucket?.name || BUCKET_NAME;

  const jobName = `VideoKnowledge-${ulid()}`;
  const mediaUri = `s3://${bucketName}/${s3Key}`;

  await transcribe.send(new StartTranscriptionJobCommand({
    TranscriptionJobName: jobName,
    LanguageCode: 'en-US',
    MediaFormat: 'mp4',
    Media: { MediaFileUri: mediaUri },
    OutputBucketName: BUCKET_NAME,
    OutputKey: `transcripts/${s3Key.split('/')[1]}/${s3Key.split('/')[2]}/transcript.json`,
  }));

  return { jobName, s3Key, bucketName };
}
```

- [ ] **Step 2: Create backend/processing/check-transcribe.ts**

```typescript
import { TranscribeClient, GetTranscriptionJobCommand } from '@aws-sdk/client-transcribe';

const transcribe = new TranscribeClient({});

export async function handler(event: any): Promise<any> {
  const { jobName } = event.transcribeJob || event;

  const response = await transcribe.send(new GetTranscriptionJobCommand({
    TranscriptionJobName: jobName,
  }));

  const job = response.TranscriptionJob!;
  const status = job.TranscriptionJobStatus!;

  return {
    status,
    jobName,
    transcriptUri: job.Transcript?.TranscriptFileUri,
  };
}
```

- [ ] **Step 3: Create backend/processing/invoke-nova-pro.ts**

```typescript
import { analyzeVideoWithNovaPro } from '../shared/bedrock';

export async function handler(event: any): Promise<any> {
  const { bucket, object } = event;
  const s3Key = object?.key || event.s3Key;
  const bucketName = bucket?.name || process.env.VIDEOS_BUCKET_NAME!;

  const s3Uri = `s3://${bucketName}/${s3Key}`;
  const analysis = await analyzeVideoWithNovaPro(s3Uri);

  return { analysis, s3Key };
}
```

- [ ] **Step 4: Create backend/processing/generate-embeddings.ts**

```typescript
import { generateTextEmbedding } from '../shared/bedrock';
import { Segment } from '../shared/types';

export async function handler(event: any): Promise<any> {
  // event comes from parallel analysis — array of [transcribe result, nova pro result]
  const parallelResults = Array.isArray(event) ? event : [event];
  const novaResult = parallelResults.find((r: any) => r.analysis)?.analysis;

  if (!novaResult) throw new Error('No Nova Pro analysis found in event');

  const segments = novaResult.segments || [];
  const embeddings: Array<{ segmentIndex: number; embedding: number[] }> = [];

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const text = `${segment.topic}. ${segment.visual_description}`;
    const embedding = await generateTextEmbedding(text);
    embeddings.push({ segmentIndex: i, embedding });
  }

  return { embeddings, analysis: novaResult, s3Key: parallelResults.find((r: any) => r.s3Key)?.s3Key };
}
```

- [ ] **Step 5: Create backend/processing/index-opensearch.ts**

```typescript
import { createIndexIfNotExists, indexSegment } from '../shared/opensearch';
import { ulid } from 'ulid';

export async function handler(event: any): Promise<any> {
  const { embeddings, analysis, s3Key } = event.embeddings || event;

  await createIndexIfNotExists();

  // Extract userId and videoId from s3Key: uploads/{userId}/{videoId}/{filename}
  const parts = s3Key.split('/');
  const userId = parts[1];
  const videoId = parts[2];

  const segments = analysis.segments || [];

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const embeddingEntry = embeddings.find((e: any) => e.segmentIndex === i);

    await indexSegment({
      videoId,
      segmentId: ulid(),
      userId,
      startTime: parseTime(segment.start_time),
      endTime: parseTime(segment.end_time),
      topic: segment.topic,
      transcriptText: segment.visual_description,
      visualDescription: segment.visual_description,
      concepts: (analysis.key_concepts || []).map((c: any) => c.concept),
      embeddingVector: embeddingEntry?.embedding || [],
    });
  }

  return { indexed: segments.length, videoId, userId };
}

function parseTime(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}
```

- [ ] **Step 6: Create backend/processing/update-dynamodb.ts**

```typescript
import { updateVideoStatus } from '../shared/dynamodb';
import { KeyConcept, ActionItem, Segment } from '../shared/types';

export async function handler(event: any): Promise<any> {
  const { indexResult } = event;
  const { videoId, userId } = indexResult;

  // Walk up the event chain to find analysis
  const analysis = event.embeddings?.analysis || event.analysis;

  const keyConcepts: KeyConcept[] = (analysis?.key_concepts || []).map((c: any) => ({
    concept: c.concept,
    definition: c.definition,
    timestamp: c.timestamp,
    timestampSeconds: parseTime(c.timestamp),
  }));

  const actionItems: ActionItem[] = (analysis?.action_items || []).map((a: any) => ({
    item: a.item,
    timestamp: a.timestamp,
    timestampSeconds: parseTime(a.timestamp),
  }));

  const segments: Segment[] = (analysis?.segments || []).map((s: any, i: number) => ({
    segmentId: `seg-${i}`,
    startTime: parseTime(s.start_time),
    endTime: parseTime(s.end_time),
    topic: s.topic,
    visualDescription: s.visual_description,
  }));

  await updateVideoStatus(videoId, userId, 'ready', {
    summary: analysis?.summary,
    keyConcepts,
    actionItems,
    segments,
    processingCompleted: new Date().toISOString(),
  });

  return { videoId, userId, status: 'ready' };
}

function parseTime(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}
```

- [ ] **Step 7: Create backend/processing/notify-complete.ts**

```typescript
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const sns = new SNSClient({});
const TOPIC_ARN = process.env.SNS_TOPIC_ARN!;

export async function handler(event: any): Promise<any> {
  const { videoId, userId } = event.updateResult || event;

  await sns.send(new PublishCommand({
    TopicArn: TOPIC_ARN,
    Subject: 'Video Processing Complete',
    Message: JSON.stringify({
      videoId,
      userId,
      message: `Video ${videoId} has been processed successfully.`,
    }),
  }));

  return { notified: true, videoId };
}
```

- [ ] **Step 8: Build backend to verify compilation**

Run: `cd /Users/zongshi/code/knowledge-capture-demo && npm run build:backend`
Expected: Successful compilation to backend/dist/

- [ ] **Step 9: Commit**

```bash
git add backend/processing/
git commit -m "feat: add processing Lambda handlers (transcribe, nova pro, embeddings, indexing)"
```

---

## Phase 3: Frontend

### Task 11: Frontend Scaffolding

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/index.html`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`

- [ ] **Step 1: Create frontend/package.json**

```json
{
  "name": "frontend",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "react-router-dom": "^7.0.0",
    "video.js": "^8.18.0",
    "amazon-cognito-identity-js": "^6.3.12",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.6.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.0",
    "vite": "^6.0.0"
  }
}
```

- [ ] **Step 2: Create frontend/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create frontend/vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
```

- [ ] **Step 4: Create frontend/tailwind.config.ts**

```typescript
import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
```

- [ ] **Step 5: Create frontend/src/postcss.config.js (in frontend root)**

Actually, create `frontend/postcss.config.js`:

```javascript
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 6: Create frontend/index.html**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Video Knowledge</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 7: Create frontend/src/main.tsx**

```typescript
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
```

- [ ] **Step 8: Create frontend/src/index.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 9: Create frontend/src/App.tsx**

```typescript
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import VideoDetail from './pages/VideoDetail';
import Search from './pages/Search';
import Login from './pages/Login';

export default function App() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Routes><Route path="*" element={<Login />} /></Routes>;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/video/:id" element={<VideoDetail />} />
        <Route path="/search" element={<Search />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Layout>
  );
}
```

- [ ] **Step 10: Install frontend dependencies and verify dev server starts**

Run: `cd /Users/zongshi/code/knowledge-capture-demo && npm install`
Run: `cd /Users/zongshi/code/knowledge-capture-demo/frontend && npx vite --host 0.0.0.0 --port 5173` (verify it starts, then Ctrl+C)
Expected: Vite dev server starts on port 5173

- [ ] **Step 11: Commit**

```bash
git add frontend/
git commit -m "feat: scaffold frontend with React, Vite, Tailwind, and router"
```

---

### Task 12: Auth Library and Hook

**Files:**
- Create: `frontend/src/lib/auth.ts`
- Create: `frontend/src/hooks/useAuth.ts`

- [ ] **Step 1: Create frontend/src/lib/auth.ts**

```typescript
import { CognitoUserPool, CognitoUser, AuthenticationDetails, CognitoUserSession } from 'amazon-cognito-identity-js';

const USER_POOL_ID = import.meta.env.VITE_COGNITO_USER_POOL_ID || '';
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID || '';

const userPool = new CognitoUserPool({
  UserPoolId: USER_POOL_ID,
  ClientId: CLIENT_ID,
});

export function signIn(email: string, password: string): Promise<CognitoUserSession> {
  const user = new CognitoUser({ Username: email, Pool: userPool });
  const authDetails = new AuthenticationDetails({ Username: email, Password: password });

  return new Promise((resolve, reject) => {
    user.authenticateUser(authDetails, {
      onSuccess: resolve,
      onFailure: reject,
      newPasswordRequired: (userAttributes) => {
        delete userAttributes.email_verified;
        delete userAttributes.email;
        user.completeNewPasswordChallenge(password, userAttributes, {
          onSuccess: resolve,
          onFailure: reject,
        });
      },
    });
  });
}

export function signOut(): void {
  const user = userPool.getCurrentUser();
  if (user) user.signOut();
}

export function getCurrentSession(): Promise<CognitoUserSession | null> {
  const user = userPool.getCurrentUser();
  if (!user) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err) return resolve(null);
      resolve(session);
    });
  });
}

export function getIdToken(): Promise<string | null> {
  return getCurrentSession().then(session => session?.getIdToken().getJwtToken() || null);
}
```

- [ ] **Step 2: Create frontend/src/hooks/useAuth.ts**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { CognitoUserSession } from 'amazon-cognito-identity-js';
import { signIn as authSignIn, signOut as authSignOut, getCurrentSession } from '../lib/auth';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  session: CognitoUserSession | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<CognitoUserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCurrentSession().then(s => {
      setSession(s);
      setIsLoading(false);
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const s = await authSignIn(email, password);
      setSession(s);
    } catch (e: any) {
      setError(e.message || 'Sign in failed');
      throw e;
    }
  }, []);

  const signOut = useCallback(() => {
    authSignOut();
    setSession(null);
  }, []);

  return {
    isAuthenticated: !!session?.isValid(),
    isLoading,
    session,
    error,
    signIn,
    signOut,
  };
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/lib/auth.ts frontend/src/hooks/useAuth.ts
git commit -m "feat: add Cognito auth library and useAuth hook"
```

---

### Task 13: API Client and Hooks

**Files:**
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/src/hooks/useUpload.ts`
- Create: `frontend/src/hooks/useVideo.ts`
- Create: `frontend/src/hooks/useSearch.ts`

- [ ] **Step 1: Create frontend/src/lib/api.ts**

```typescript
import { getIdToken } from './auth';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const token = await getIdToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: token } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || response.statusText);
  }

  return response.json();
}

export const api = {
  getPresignedUrl: (fileName: string, contentType: string) =>
    request('/api/upload/presign', { method: 'POST', body: JSON.stringify({ fileName, contentType }) }),

  createVideo: (data: { videoId: string; title: string; description?: string; s3Key: string; fileSize: number }) =>
    request('/api/videos', { method: 'POST', body: JSON.stringify(data) }),

  listVideos: () => request('/api/videos'),

  getVideo: (id: string) => request(`/api/videos/${id}`),

  search: (query: string) => request(`/api/search?q=${encodeURIComponent(query)}`),

  deleteVideo: (id: string) => request(`/api/videos/${id}`, { method: 'DELETE' }),
};
```

- [ ] **Step 2: Create frontend/src/hooks/useUpload.ts**

```typescript
import { useState, useCallback } from 'react';
import { api } from '../lib/api';

interface UploadState {
  isUploading: boolean;
  progress: number;
  error: string | null;
  upload: (file: File, title: string, description?: string) => Promise<void>;
}

export function useUpload(): UploadState {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (file: File, title: string, description?: string) => {
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      const { presignedUrl, videoId, s3Key } = await api.getPresignedUrl(file.name, file.type);

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        });
        xhr.addEventListener('load', () => xhr.status === 200 ? resolve() : reject(new Error('Upload failed')));
        xhr.addEventListener('error', () => reject(new Error('Upload failed')));
        xhr.open('PUT', presignedUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      await api.createVideo({ videoId, title, description, s3Key, fileSize: file.size });
      setProgress(100);
    } catch (e: any) {
      setError(e.message);
      throw e;
    } finally {
      setIsUploading(false);
    }
  }, []);

  return { isUploading, progress, error, upload };
}
```

- [ ] **Step 3: Create frontend/src/hooks/useVideo.ts**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

interface Video {
  videoId: string;
  title: string;
  description?: string;
  status: string;
  uploadDate: string;
  summary?: string;
  keyConcepts?: Array<{ concept: string; definition: string; timestamp: string; timestampSeconds: number }>;
  actionItems?: Array<{ item: string; timestamp: string; timestampSeconds: number }>;
  segments?: Array<{ segmentId: string; startTime: number; endTime: number; topic: string; visualDescription: string }>;
}

export function useVideo(videoId?: string) {
  const [video, setVideo] = useState<Video | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchVideo = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const data = await api.getVideo(id);
      setVideo(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const { videos } = await api.listVideos();
      setVideos(videos);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (videoId) fetchVideo(videoId);
    else fetchVideos();
  }, [videoId, fetchVideo, fetchVideos]);

  return { video, videos, isLoading, refetch: videoId ? () => fetchVideo(videoId) : fetchVideos };
}
```

- [ ] **Step 4: Create frontend/src/hooks/useSearch.ts**

```typescript
import { useState, useCallback } from 'react';
import { api } from '../lib/api';

interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export function useSearch() {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) { setResults([]); return; }
    setIsSearching(true);
    try {
      const { results } = await api.search(query);
      setResults(results);
    } finally {
      setIsSearching(false);
    }
  }, []);

  return { results, isSearching, search };
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/api.ts frontend/src/hooks/
git commit -m "feat: add API client and data hooks (upload, video, search)"
```

---

### Task 14: Layout and Shared Components

**Files:**
- Create: `frontend/src/components/Layout.tsx`
- Create: `frontend/src/components/SearchBar.tsx`
- Create: `frontend/src/components/VideoPlayer.tsx`

- [ ] **Step 1: Create frontend/src/components/Layout.tsx**

```typescript
import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Layout({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Dashboard' },
    { path: '/upload', label: 'Upload' },
    { path: '/search', label: 'Search' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-8">
              <Link to="/" className="text-xl font-bold text-indigo-600">VideoKnowledge</Link>
              <div className="flex gap-4">
                {navItems.map(item => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3 py-2 rounded-md text-sm font-medium ${
                      location.pathname === item.path
                        ? 'text-indigo-600 bg-indigo-50'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex items-center">
              <button onClick={signOut} className="text-sm text-gray-600 hover:text-gray-900">
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Create frontend/src/components/SearchBar.tsx**

```typescript
import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

export default function SearchBar({ initialQuery = '' }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl">
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search video moments..."
          className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
        <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-indigo-600 text-white rounded-md text-sm hover:bg-indigo-700">
          Search
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: Create frontend/src/components/VideoPlayer.tsx**

```typescript
import { useRef, useEffect } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

interface VideoPlayerProps {
  src: string;
  startTime?: number;
  onTimeUpdate?: (time: number) => void;
}

export default function VideoPlayer({ src, startTime, onTimeUpdate }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    const player = videojs(videoRef.current, {
      controls: true,
      responsive: true,
      fluid: true,
      sources: [{ src, type: 'video/mp4' }],
    });

    playerRef.current = player;

    if (onTimeUpdate) {
      player.on('timeupdate', () => onTimeUpdate(player.currentTime() || 0));
    }

    return () => { player.dispose(); };
  }, [src]);

  useEffect(() => {
    if (playerRef.current && startTime !== undefined) {
      playerRef.current.currentTime(startTime);
    }
  }, [startTime]);

  return (
    <div data-vjs-player>
      <video ref={videoRef} className="video-js vjs-big-play-centered" />
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/Layout.tsx frontend/src/components/SearchBar.tsx frontend/src/components/VideoPlayer.tsx
git commit -m "feat: add Layout, SearchBar, and VideoPlayer components"
```

---

### Task 15: Video Detail Components

**Files:**
- Create: `frontend/src/components/VideoSummary.tsx`
- Create: `frontend/src/components/KeyConcepts.tsx`
- Create: `frontend/src/components/ActionItems.tsx`
- Create: `frontend/src/components/SegmentTimeline.tsx`
- Create: `frontend/src/components/SearchResults.tsx`

- [ ] **Step 1: Create frontend/src/components/VideoSummary.tsx**

```typescript
export default function VideoSummary({ summary }: { summary?: string }) {
  if (!summary) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Summary</h3>
      <p className="text-gray-700 leading-relaxed">{summary}</p>
    </div>
  );
}
```

- [ ] **Step 2: Create frontend/src/components/KeyConcepts.tsx**

```typescript
interface KeyConcept {
  concept: string;
  definition: string;
  timestamp: string;
  timestampSeconds: number;
}

interface Props {
  concepts?: KeyConcept[];
  onTimestampClick: (seconds: number) => void;
}

export default function KeyConcepts({ concepts, onTimestampClick }: Props) {
  if (!concepts?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Key Concepts</h3>
      <div className="space-y-3">
        {concepts.map((c, i) => (
          <div key={i} className="border-l-4 border-indigo-400 pl-4">
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-900">{c.concept}</span>
              <button
                onClick={() => onTimestampClick(c.timestampSeconds)}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-mono"
              >
                {c.timestamp}
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-1">{c.definition}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create frontend/src/components/ActionItems.tsx**

```typescript
interface ActionItem {
  item: string;
  timestamp: string;
  timestampSeconds: number;
}

interface Props {
  items?: ActionItem[];
  onTimestampClick: (seconds: number) => void;
}

export default function ActionItems({ items, onTimestampClick }: Props) {
  if (!items?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Action Items</h3>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
              {i + 1}
            </span>
            <span className="text-gray-700 flex-1">{item.item}</span>
            <button
              onClick={() => onTimestampClick(item.timestampSeconds)}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-mono flex-shrink-0"
            >
              {item.timestamp}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 4: Create frontend/src/components/SegmentTimeline.tsx**

```typescript
interface Segment {
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  visualDescription: string;
}

interface Props {
  segments?: Segment[];
  currentTime: number;
  onSegmentClick: (startTime: number) => void;
}

export default function SegmentTimeline({ segments, currentTime, onSegmentClick }: Props) {
  if (!segments?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Segments</h3>
      <div className="space-y-2">
        {segments.map((seg) => {
          const isActive = currentTime >= seg.startTime && currentTime < seg.endTime;
          return (
            <button
              key={seg.segmentId}
              onClick={() => onSegmentClick(seg.startTime)}
              className={`w-full text-left p-3 rounded-md border transition-colors ${
                isActive ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{seg.topic}</span>
                <span className="text-xs text-gray-500 font-mono">
                  {formatTime(seg.startTime)} - {formatTime(seg.endTime)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1 line-clamp-2">{seg.visualDescription}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
```

- [ ] **Step 5: Create frontend/src/components/SearchResults.tsx**

```typescript
import { Link } from 'react-router-dom';

interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export default function SearchResults({ results }: { results: SearchResult[] }) {
  if (!results.length) return <p className="text-gray-500">No results found.</p>;

  return (
    <div className="space-y-4">
      {results.map((result) => (
        <Link
          key={`${result.videoId}_${result.segmentId}`}
          to={`/video/${result.videoId}?t=${result.startTime}`}
          className="block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow border border-gray-200"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-gray-900">{result.topic}</span>
            <span className="text-xs text-gray-500 font-mono">
              {formatTime(result.startTime)} - {formatTime(result.endTime)}
            </span>
          </div>
          <p className="text-sm text-gray-600 line-clamp-2">{result.transcriptText || result.visualDescription}</p>
        </Link>
      ))}
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/
git commit -m "feat: add video detail and search result components"
```

---

### Task 16: Pages

**Files:**
- Create: `frontend/src/pages/Login.tsx`
- Create: `frontend/src/pages/Dashboard.tsx`
- Create: `frontend/src/pages/Upload.tsx`
- Create: `frontend/src/pages/VideoDetail.tsx`
- Create: `frontend/src/pages/Search.tsx`

- [ ] **Step 1: Create frontend/src/pages/Login.tsx**

```typescript
import { useState, FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { signIn, error } = useAuth();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await signIn(email, password);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-lg shadow-sm p-8">
        <h1 className="text-2xl font-bold text-center mb-6">Video Knowledge</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="w-full py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create frontend/src/pages/Dashboard.tsx**

```typescript
import { Link } from 'react-router-dom';
import { useVideo } from '../hooks/useVideo';
import SearchBar from '../components/SearchBar';

export default function Dashboard() {
  const { videos, isLoading } = useVideo();

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Video Knowledge</h1>
        <SearchBar />
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Recent Videos</h2>
          <Link to="/upload" className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm hover:bg-indigo-700">
            Upload Video
          </Link>
        </div>

        {isLoading ? (
          <p className="text-gray-500">Loading...</p>
        ) : videos.length === 0 ? (
          <p className="text-gray-500">No videos yet. Upload your first training video!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map(video => (
              <Link
                key={video.videoId}
                to={`/video/${video.videoId}`}
                className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow border border-gray-200"
              >
                <h3 className="font-medium text-gray-900 truncate">{video.title}</h3>
                <p className="text-sm text-gray-500 mt-1">{new Date(video.uploadDate).toLocaleDateString()}</p>
                <span className={`inline-block mt-2 text-xs px-2 py-1 rounded-full ${
                  video.status === 'ready' ? 'bg-green-100 text-green-700' :
                  video.status === 'processing' ? 'bg-yellow-100 text-yellow-700' :
                  video.status === 'failed' ? 'bg-red-100 text-red-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {video.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create frontend/src/pages/Upload.tsx**

```typescript
import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUpload } from '../hooks/useUpload';

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const { isUploading, progress, error, upload } = useUpload();
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    await upload(file, title, description);
    navigate('/');
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Upload Video</h1>
      <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-lg shadow-sm">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500"
            rows={3}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Video File</label>
          <input
            type="file"
            accept="video/*"
            onChange={e => setFile(e.target.files?.[0] || null)}
            className="w-full"
            required
          />
        </div>

        {isUploading && (
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div className="bg-indigo-600 h-3 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={isUploading || !file}
          className="w-full py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50"
        >
          {isUploading ? `Uploading ${progress}%...` : 'Upload'}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 4: Create frontend/src/pages/VideoDetail.tsx**

```typescript
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useVideo } from '../hooks/useVideo';
import VideoPlayer from '../components/VideoPlayer';
import VideoSummary from '../components/VideoSummary';
import KeyConcepts from '../components/KeyConcepts';
import ActionItems from '../components/ActionItems';
import SegmentTimeline from '../components/SegmentTimeline';

export default function VideoDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const initialTime = Number(searchParams.get('t')) || 0;
  const { video, isLoading } = useVideo(id);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekTo, setSeekTo] = useState<number | undefined>(initialTime || undefined);

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!video) return <p className="text-gray-500">Video not found.</p>;

  const videoSrc = `${import.meta.env.VITE_CDN_URL || ''}/videos/${video.videoId}`;

  function handleTimestampClick(seconds: number) {
    setSeekTo(seconds);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{video.title}</h1>

      {video.status === 'processing' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 text-yellow-800">
          Video is being processed. Analysis will appear here once complete.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <VideoPlayer src={videoSrc} startTime={seekTo} onTimeUpdate={setCurrentTime} />
          <VideoSummary summary={video.summary} />
        </div>
        <div className="space-y-6">
          <SegmentTimeline segments={video.segments} currentTime={currentTime} onSegmentClick={handleTimestampClick} />
          <KeyConcepts concepts={video.keyConcepts} onTimestampClick={handleTimestampClick} />
          <ActionItems items={video.actionItems} onTimestampClick={handleTimestampClick} />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create frontend/src/pages/Search.tsx**

```typescript
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSearch } from '../hooks/useSearch';
import SearchBar from '../components/SearchBar';
import SearchResults from '../components/SearchResults';

export default function Search() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const { results, isSearching, search } = useSearch();

  useEffect(() => {
    if (query) search(query);
  }, [query, search]);

  return (
    <div className="space-y-6">
      <SearchBar initialQuery={query} />
      {isSearching ? (
        <p className="text-gray-500">Searching...</p>
      ) : (
        <SearchResults results={results} />
      )}
    </div>
  );
}
```

- [ ] **Step 6: Create frontend/.env.example**

```
VITE_COGNITO_USER_POOL_ID=
VITE_COGNITO_CLIENT_ID=
VITE_API_URL=
VITE_CDN_URL=
```

- [ ] **Step 7: Verify frontend builds**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/frontend && npm run build`
Expected: Build succeeds (may have type warnings for missing .env values, but should compile)

- [ ] **Step 8: Commit**

```bash
git add frontend/src/pages/ frontend/.env.example
git commit -m "feat: add all pages (Login, Dashboard, Upload, VideoDetail, Search)"
```

---

### Task 17: VideoUpload Component (drag-and-drop)

**Files:**
- Create: `frontend/src/components/VideoUpload.tsx`

- [ ] **Step 1: Create frontend/src/components/VideoUpload.tsx**

```typescript
import { useState, DragEvent } from 'react';

interface Props {
  onFileSelect: (file: File) => void;
  selectedFile: File | null;
}

export default function VideoUpload({ onFileSelect, selectedFile }: Props) {
  const [isDragging, setIsDragging] = useState(false);

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('video/')) onFileSelect(file);
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
        isDragging ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300'
      }`}
    >
      {selectedFile ? (
        <p className="text-gray-700">{selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(1)} MB)</p>
      ) : (
        <div>
          <p className="text-gray-500 mb-2">Drag and drop a video file here, or</p>
          <label className="cursor-pointer text-indigo-600 hover:text-indigo-800 font-medium">
            browse files
            <input type="file" accept="video/*" className="hidden" onChange={e => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
            }} />
          </label>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/components/VideoUpload.tsx
git commit -m "feat: add drag-and-drop VideoUpload component"
```

---

## Phase 4: Final Integration

### Task 18: OpenSearch Data Access Policy Fix

The `grantReadWrite` method in search-stack.ts needs to handle multiple roles. Update it to accept multiple calls properly.

**Files:**
- Modify: `infrastructure/lib/search-stack.ts`
- Modify: `infrastructure/bin/app.ts`

- [ ] **Step 1: Update search-stack.ts grantReadWrite to accumulate principals**

Replace the `grantReadWrite` method:

```typescript
  private principals: string[] = [];

  public grantReadWrite(role: iam.IRole): void {
    this.principals.push(role.roleArn);
  }

  public createAccessPolicy(): void {
    if (this.principals.length === 0) return;

    new opensearchserverless.CfnAccessPolicy(this, 'DataAccessPolicy', {
      name: 'videoknowledge-data-access',
      type: 'data',
      policy: JSON.stringify([
        {
          Rules: [
            {
              ResourceType: 'index',
              Resource: [`index/${this.collectionName}/*`],
              Permission: ['aoss:CreateIndex', 'aoss:UpdateIndex', 'aoss:DescribeIndex', 'aoss:ReadDocument', 'aoss:WriteDocument'],
            },
            {
              ResourceType: 'collection',
              Resource: [`collection/${this.collectionName}`],
              Permission: ['aoss:CreateCollectionItems', 'aoss:DescribeCollectionItems', 'aoss:UpdateCollectionItems'],
            },
          ],
          Principal: this.principals,
        },
      ]),
    });
  }
```

- [ ] **Step 2: Update bin/app.ts to call createAccessPolicy at the end**

Add at the end of `infrastructure/bin/app.ts`:

```typescript
search.grantReadWrite(processing.processingRole);
// Get the API role from api stack — expose it as a public property
// For now, grant via the ApiStack's role directly
search.createAccessPolicy();
```

Note: The ApiStack should expose its role. Add `public readonly apiRole: iam.Role;` to ApiStack and assign it. Then:

```typescript
search.grantReadWrite(processing.processingRole);
search.grantReadWrite(api.apiRole);
search.createAccessPolicy();
```

- [ ] **Step 3: Update ApiStack to expose apiRole**

In `infrastructure/lib/api-stack.ts`, change `const apiRole` to `this.apiRole` and add the public property declaration.

- [ ] **Step 4: Verify synth**

Run: `cd /Users/zongshi/code/knowledge-capture-demo/infrastructure && npx cdk synth`
Expected: All six stacks synthesize without errors

- [ ] **Step 5: Commit**

```bash
git add infrastructure/
git commit -m "fix: expose API role and fix OpenSearch access policy for multiple principals"
```

---

### Task 19: Build and Synth Verification

**Files:** None new — verification only

- [ ] **Step 1: Install all dependencies**

Run: `cd /Users/zongshi/code/knowledge-capture-demo && npm install`

- [ ] **Step 2: Build backend**

Run: `npm run build:backend`
Expected: Compiles to backend/dist/ without errors

- [ ] **Step 3: Synth infrastructure**

Run: `cd infrastructure && npx cdk synth`
Expected: All stacks synthesize, CloudFormation templates generated in cdk.out/

- [ ] **Step 4: Build frontend**

Run: `npm run build:frontend`
Expected: Vite builds to frontend/dist/

- [ ] **Step 5: Final commit**

```bash
git add .
git commit -m "chore: verify full build (backend + infra + frontend)"
```

---

## Deployment Notes

After all tasks are complete:

1. Create a `.env` in `frontend/` with values from CDK outputs
2. Deploy infrastructure: `cd infrastructure && cdk deploy --all`
3. Create a Cognito user: `aws cognito-idp admin-create-user --user-pool-id <id> --username <email> --temporary-password <pass> --region ap-southeast-2`
4. Build and deploy frontend: `cd frontend && npm run build` then sync `dist/` to SPA bucket
5. Create the OpenSearch index (first video upload will trigger this via `createIndexIfNotExists`)
