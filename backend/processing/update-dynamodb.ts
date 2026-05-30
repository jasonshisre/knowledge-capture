import { updateVideoStatus } from '../shared/dynamodb';
import { parseTimestamp, NovaProResponse, KeyConcept, ActionItem, Segment } from '../shared/types';
import { ulid } from 'ulid';

export async function handler(event: any): Promise<any> {
  const { videoId, userId } = event.indexResult;

  // Extract analysis from event chain
  const analysis: NovaProResponse = event.embeddings?.analysis || event.indexResult?.analysis || event.analysis;

  const keyConcepts: KeyConcept[] = analysis.key_concepts.map((kc) => ({
    concept: kc.concept,
    definition: kc.definition,
    timestamp: kc.timestamp,
    timestampSeconds: parseTimestamp(kc.timestamp),
  }));

  const actionItems: ActionItem[] = analysis.action_items.map((ai) => ({
    item: ai.item,
    timestamp: ai.timestamp,
    timestampSeconds: parseTimestamp(ai.timestamp),
  }));

  const segments: Segment[] = analysis.segments.map((seg) => ({
    segmentId: ulid(),
    startTime: parseTimestamp(seg.start_time),
    endTime: parseTimestamp(seg.end_time),
    topic: seg.topic,
    visualDescription: seg.visual_description,
  }));

  await updateVideoStatus(videoId, userId, 'ready', {
    summary: analysis.summary,
    keyConcepts,
    actionItems,
    segments,
    processingCompleted: new Date().toISOString(),
  });

  return { videoId, userId, status: 'ready' };
}
