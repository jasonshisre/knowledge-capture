import { analyzeVideoWithNovaPro } from '../shared/bedrock';

export async function handler(event: any): Promise<any> {
  const s3Key: string = event.object?.key || event.s3Key;
  const bucketName: string = event.bucket?.name || process.env.VIDEOS_BUCKET_NAME!;

  const s3Uri = `s3://${bucketName}/${s3Key}`;

  const analysis = await analyzeVideoWithNovaPro(s3Uri);

  return { analysis, s3Key };
}
