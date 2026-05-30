import {
  TranscribeClient,
  GetTranscriptionJobCommand,
} from '@aws-sdk/client-transcribe';

const transcribeClient = new TranscribeClient({ region: 'ap-southeast-2' });

export async function handler(event: any): Promise<any> {
  const jobName: string = event.transcribeJob?.jobName || event.jobName;

  const response = await transcribeClient.send(
    new GetTranscriptionJobCommand({
      TranscriptionJobName: jobName,
    })
  );

  const job = response.TranscriptionJob!;

  return {
    status: job.TranscriptionJobStatus,
    jobName,
    transcriptUri: job.Transcript?.TranscriptFileUri,
  };
}
