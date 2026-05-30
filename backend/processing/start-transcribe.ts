import {
  TranscribeClient,
  StartTranscriptionJobCommand,
} from '@aws-sdk/client-transcribe';
import { ulid } from 'ulid';

const transcribeClient = new TranscribeClient({ region: 'ap-southeast-2' });

export async function handler(event: any): Promise<any> {
  const s3Key: string = event.object?.key || event.s3Key;
  const bucketName: string = event.bucket?.name || process.env.VIDEOS_BUCKET_NAME!;

  // Parse userId and videoId from s3Key: uploads/{userId}/{videoId}/{filename}
  const parts = s3Key.split('/');
  const userId = parts[1];
  const videoId = parts[2];

  const jobName = `VideoKnowledge-${ulid()}`;
  const mediaUri = `s3://${bucketName}/${s3Key}`;

  await transcribeClient.send(
    new StartTranscriptionJobCommand({
      TranscriptionJobName: jobName,
      LanguageCode: 'en-US',
      MediaFormat: 'mp4',
      Media: {
        MediaFileUri: mediaUri,
      },
      OutputBucketName: process.env.VIDEOS_BUCKET_NAME!,
      OutputKey: `transcripts/${userId}/${videoId}/transcript.json`,
    })
  );

  return { jobName, s3Key, bucketName };
}
