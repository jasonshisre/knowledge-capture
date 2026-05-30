import { ulid } from 'ulid';
import { createIndexIfNotExists, indexSegment } from '../shared/opensearch';
import { NovaProResponse } from '../shared/types';

function parseTime(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export async function handler(event: any): Promise<any> {
  const { embeddings, analysis, s3Key } = event.embeddings || event;

  await createIndexIfNotExists();

  // Parse userId and videoId from s3Key: uploads/{userId}/{videoId}/{filename}
  const parts = s3Key.split('/');
  const userId = parts[1];
  const videoId = parts[2];

  const typedAnalysis = analysis as NovaProResponse;
  const concepts = typedAnalysis.key_concepts.map((kc) => kc.concept);

  for (let i = 0; i < typedAnalysis.segments.length; i++) {
    const segment = typedAnalysis.segments[i];
    const embeddingEntry = embeddings.find((e: any) => e.segmentIndex === i);

    await indexSegment({
      segmentId: ulid(),
      videoId,
      userId,
      startTime: parseTime(segment.start_time),
      endTime: parseTime(segment.end_time),
      topic: segment.topic,
      transcriptText: segment.visual_description,
      visualDescription: segment.visual_description,
      concepts,
      embeddingVector: embeddingEntry?.embedding || [],
    });
  }

  return { indexed: typedAnalysis.segments.length, videoId, userId };
}
