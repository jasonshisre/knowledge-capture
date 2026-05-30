import { Client } from '@opensearch-project/opensearch';
import { AwsSigv4Signer } from '@opensearch-project/opensearch/aws';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { SearchResult } from './types';

const REGION = 'ap-southeast-2';
const ENDPOINT = process.env.OPENSEARCH_ENDPOINT!;
const INDEX_NAME = process.env.OPENSEARCH_INDEX_NAME!;

const client = new Client({
  ...AwsSigv4Signer({
    region: REGION,
    service: 'aoss',
    getCredentials: () => {
      const credentialsProvider = defaultProvider();
      return credentialsProvider();
    },
  }),
  node: ENDPOINT,
});

export async function createIndexIfNotExists(): Promise<void> {
  const exists = await client.indices.exists({ index: INDEX_NAME });
  if (exists.body) {
    return;
  }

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
          transcriptText: {
            type: 'text',
            analyzer: 'standard',
          },
          visualDescription: { type: 'text' },
          concepts: { type: 'keyword' },
          embeddingVector: {
            type: 'knn_vector',
            dimension: 1024,
            method: {
              name: 'hnsw',
              space_type: 'l2',
              engine: 'nmslib',
              parameters: {
                ef_construction: 128,
                m: 24,
              },
            },
          },
        },
      },
    },
  });
}

export interface SegmentDocument {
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
}

export async function indexSegment(doc: SegmentDocument): Promise<void> {
  await client.index({
    index: INDEX_NAME,
    id: `${doc.videoId}_${doc.segmentId}`,
    body: doc,
  });
}

export async function hybridSearch(
  query: string,
  queryEmbedding: number[],
  userId: string
): Promise<SearchResult[]> {
  const response = await client.search({
    index: INDEX_NAME,
    body: {
      size: 20,
      query: {
        bool: {
          must: [
            {
              term: { userId },
            },
          ],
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
    },
  });

  const hits = response.body.hits.hits;
  return hits.map((hit: any) => ({
    videoId: hit._source.videoId,
    segmentId: hit._source.segmentId,
    startTime: hit._source.startTime,
    endTime: hit._source.endTime,
    topic: hit._source.topic,
    transcriptText: hit._source.transcriptText,
    visualDescription: hit._source.visualDescription,
    score: hit._score,
  }));
}

export async function deleteSegmentsByVideoId(videoId: string): Promise<void> {
  await client.deleteByQuery({
    index: INDEX_NAME,
    body: {
      query: {
        term: { videoId },
      },
    },
  });
}
