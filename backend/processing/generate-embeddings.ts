import { generateTextEmbedding } from '../shared/bedrock';
import { NovaProResponse } from '../shared/types';

export async function handler(event: any): Promise<any> {
  // This receives the output of the Parallel state (array of 2 results)
  const parallelResults: any[] = event;

  // Find the Nova Pro result (has .analysis property)
  const novaProResult = parallelResults.find((item: any) => item.analysis);
  const analysis: NovaProResponse = novaProResult.analysis;

  // Find s3Key from either branch result
  const s3Key: string = novaProResult.s3Key || parallelResults.find((item: any) => item.s3Key)?.s3Key;

  // Generate embeddings for each segment
  const embeddings: Array<{ segmentIndex: number; embedding: number[] }> = [];

  for (let i = 0; i < analysis.segments.length; i++) {
    const segment = analysis.segments[i];
    const text = `${segment.topic}. ${segment.visual_description}`;
    const embedding = await generateTextEmbedding(text);
    embeddings.push({ segmentIndex: i, embedding });
  }

  return { embeddings, analysis, s3Key };
}
