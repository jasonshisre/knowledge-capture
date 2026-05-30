# Video Knowledge Capture Platform — Technical Specification

## Project Overview

Build an AI-powered video knowledge capture platform as a serverless SPA on AWS. Users upload training videos; the system automatically extracts learning content and enables searchable video moments with timestamp-based playback.

Related research: [[video-knowledge-capture-platform-architecture]]
Customer: [[Contact-Energy]]
Workstream: [[2604-video-to-sop-hackathon]]

## Tech Stack

- **Frontend:** React + TypeScript + Vite
- **UI Library:** Tailwind CSS + shadcn/ui
- **Video Player:** video.js (with timestamp jump support)
- **Infrastructure:** AWS CDK (TypeScript)
- **Runtime:** Node.js 20 (Lambda)
- **Language:** TypeScript throughout

## AWS Services

| Service | Purpose |
|---------|---------|
| S3 | SPA hosting + video storage + thumbnails |
| CloudFront | CDN for SPA and video delivery |
| Cognito | User authentication (email/password) |
| API Gateway (REST) | Backend API |
| Lambda | API handlers + processing functions |
| Step Functions | Processing pipeline orchestration |
| Amazon Transcribe | Speech-to-text with timestamps |
| Amazon Bedrock (Nova Pro) | Video analysis, summarization, concept extraction |
| Amazon Bedrock (Marengo Embed 3.0) | Video segment embeddings for search |
| OpenSearch Serverless | Hybrid text + vector search |
| DynamoDB | Video metadata and user data |
| EventBridge + SNS | Processing completion notifications |

## Architecture

### Frontend Routes

```
/                   → Dashboard (recent videos, search bar)
/upload             → Video upload page
/video/:id          → Video detail page (player + summary + concepts + actions)
/search?q=          → Search results page
/login              → Auth page
```

### API Endpoints

```
POST   /api/upload/presign     → Generate presigned URL for S3 upload
POST   /api/videos             → Create video record (after upload)
GET    /api/videos             → List user's videos
GET    /api/videos/:id         → Get video details (metadata + analysis)
GET    /api/videos/:id/status  → Get processing status
GET    /api/search?q=&type=    → Search (type: text|visual|hybrid)
DELETE /api/videos/:id         → Delete video and all associated data
```

### Processing Pipeline (Step Functions State Machine)

```
StartProcessing
  ├── StartTranscribeJob
  │     └── WaitForTranscribe (poll every 30s)
  ├── InvokeNovaPro (parallel with Transcribe wait)
  │     └── Parse structured output
  ├── InvokeMarengoEmbed (after video segments identified)
  │     └── Async invocation, poll for completion
  ├── IndexToOpenSearch
  │     └── Write segments with text + vectors
  ├── UpdateDynamoDB
  │     └── Write summary, concepts, action items
  └── NotifyUser
        └── SNS email notification
```

### Data Models

**DynamoDB — Videos Table:**

```typescript
interface Video {
  videoId: string;          // PK (ULID)
  userId: string;           // SK
  title: string;
  description?: string;
  uploadDate: string;       // ISO 8601
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  duration?: number;        // seconds
  fileSize?: number;        // bytes
  s3Key: string;
  thumbnailS3Key?: string;
  // Analysis results (populated after processing)
  summary?: string;
  keyConcepts?: KeyConcept[];
  actionItems?: ActionItem[];
  segments?: Segment[];
  transcriptS3Key?: string;
  processingStarted?: string;
  processingCompleted?: string;
  errorMessage?: string;
}

interface KeyConcept {
  concept: string;
  definition: string;
  timestamp: string;        // "MM:SS" or "HH:MM:SS"
  timestampSeconds: number;
}

interface ActionItem {
  item: string;
  timestamp: string;
  timestampSeconds: number;
}

interface Segment {
  segmentId: string;
  startTime: number;        // seconds
  endTime: number;
  topic: string;
  visualDescription: string;
}
```

**OpenSearch — Segments Index Mapping:**

```json
{
  "mappings": {
    "properties": {
      "videoId": { "type": "keyword" },
      "segmentId": { "type": "keyword" },
      "userId": { "type": "keyword" },
      "startTime": { "type": "integer" },
      "endTime": { "type": "integer" },
      "topic": { "type": "text" },
      "transcriptText": { "type": "text", "analyzer": "standard" },
      "visualDescription": { "type": "text" },
      "concepts": { "type": "keyword" },
      "embeddingVector": {
        "type": "knn_vector",
        "dimension": 1024,
        "method": {
          "name": "hnsw",
          "engine": "nmslib",
          "parameters": { "ef_construction": 128, "m": 24 }
        }
      }
    }
  }
}
```

### Nova Pro Prompt Template

```
Analyze this training video and return a JSON object with the following structure:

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
```

### Search Implementation

```typescript
// Hybrid search: combine BM25 text + k-NN vector
async function hybridSearch(query: string, userId: string) {
  // 1. Get text embedding for vector search
  const queryEmbedding = await getMarengoTextEmbedding(query);

  // 2. OpenSearch hybrid query
  const response = await opensearch.search({
    index: 'video-segments',
    body: {
      query: {
        bool: {
          must: [{ term: { userId } }],
          should: [
            // Text search (BM25)
            {
              multi_match: {
                query,
                fields: ['transcriptText^2', 'visualDescription', 'topic', 'concepts'],
              }
            },
            // Vector search (k-NN)
            {
              knn: {
                embeddingVector: {
                  vector: queryEmbedding,
                  k: 10
                }
              }
            }
          ]
        }
      },
      _source: ['videoId', 'segmentId', 'startTime', 'endTime', 'topic', 'transcriptText', 'visualDescription'],
      size: 20
    }
  });

  return response.hits.hits;
}
```

## Project Structure

```
video-knowledge-platform/
├── infrastructure/           # AWS CDK
│   ├── bin/
│   │   └── app.ts
│   ├── lib/
│   │   ├── storage-stack.ts        # S3, DynamoDB
│   │   ├── auth-stack.ts           # Cognito
│   │   ├── api-stack.ts            # API Gateway + Lambda
│   │   ├── processing-stack.ts     # Step Functions + processing Lambdas
│   │   ├── search-stack.ts         # OpenSearch Serverless
│   │   └── cdn-stack.ts            # CloudFront
│   ├── cdk.json
│   ├── package.json
│   └── tsconfig.json
├── backend/                  # Lambda functions
│   ├── api/
│   │   ├── upload-presign.ts
│   │   ├── create-video.ts
│   │   ├── list-videos.ts
│   │   ├── get-video.ts
│   │   ├── search.ts
│   │   └── delete-video.ts
│   ├── processing/
│   │   ├── start-transcribe.ts
│   │   ├── check-transcribe.ts
│   │   ├── invoke-nova-pro.ts
│   │   ├── invoke-marengo.ts
│   │   ├── check-marengo.ts
│   │   ├── index-opensearch.ts
│   │   └── notify-complete.ts
│   ├── shared/
│   │   ├── types.ts
│   │   ├── dynamodb.ts
│   │   ├── opensearch.ts
│   │   └── bedrock.ts
│   ├── package.json
│   └── tsconfig.json
├── frontend/                 # React SPA
│   ├── src/
│   │   ├── components/
│   │   │   ├── VideoPlayer.tsx       # video.js with timestamp jump
│   │   │   ├── SearchBar.tsx
│   │   │   ├── SearchResults.tsx
│   │   │   ├── VideoUpload.tsx
│   │   │   ├── VideoSummary.tsx
│   │   │   ├── KeyConcepts.tsx
│   │   │   ├── ActionItems.tsx
│   │   │   └── SegmentTimeline.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Upload.tsx
│   │   │   ├── VideoDetail.tsx
│   │   │   ├── Search.tsx
│   │   │   └── Login.tsx
│   │   ├── hooks/
│   │   │   ├── useAuth.ts
│   │   │   ├── useUpload.ts
│   │   │   ├── useSearch.ts
│   │   │   └── useVideo.ts
│   │   ├── lib/
│   │   │   ├── api.ts
│   │   │   └── auth.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── vite.config.ts
├── package.json              # Root workspace
└── README.md
```

## Build Order (for Claude Code)

1. **Infrastructure first** — CDK stacks (storage → auth → search → processing → api → cdn)
2. **Backend Lambda functions** — shared utilities, then API handlers, then processing functions
3. **Step Functions state machine** — define in CDK with Lambda integrations
4. **Frontend** — pages and components, connect to API
5. **Integration testing** — deploy and test end-to-end

## Key Implementation Notes

1. **Video upload:** Use multipart presigned URL for files >100MB. Frontend shows upload progress.
2. **S3 event trigger:** Use S3 EventBridge notification to trigger Step Functions (not S3 notifications directly — more reliable).
3. **Nova Pro invocation:** Use Bedrock Converse API with video as S3 URI. Parse JSON from response.
4. **Marengo invocation:** Use StartAsyncInvoke (async) — poll for completion in Step Functions wait loop.
5. **OpenSearch Serverless:** Create collection with vector search policy. Use AOSS (not managed OpenSearch) for zero-ops.
6. **Video playback:** CloudFront signed URLs with 24hr expiry. Player uses `video.currentTime = startTime` for jump.
7. **Long videos (>1hr):** Split into 30-min segments for Nova Pro processing, merge results. Marengo handles up to 4hr natively.
8. **Error handling:** Step Functions catch blocks with DynamoDB status update to 'failed' + error message.
9. **Cost control:** Use Bedrock batch inference if processing many videos overnight (cheaper than on-demand).

## Environment Variables (per Lambda)

```
VIDEOS_TABLE_NAME
VIDEOS_BUCKET_NAME
OPENSEARCH_ENDPOINT
OPENSEARCH_INDEX_NAME
COGNITO_USER_POOL_ID
BEDROCK_NOVA_PRO_MODEL_ID=amazon.nova-pro-v1:0
BEDROCK_MARENGO_MODEL_ID=twelvelabs.marengo-embed-3-0-v1:0
SNS_TOPIC_ARN
```

## Deployment

```bash
cd infrastructure
npm install
cdk bootstrap
cdk deploy --all

cd ../frontend
npm install
npm run build
# Upload dist/ to S3 SPA bucket
```
