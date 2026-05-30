import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const snsClient = new SNSClient({ region: 'ap-southeast-2' });

export async function handler(event: any): Promise<any> {
  const { videoId, userId } = event.updateResult || event;

  await snsClient.send(
    new PublishCommand({
      TopicArn: process.env.SNS_TOPIC_ARN!,
      Subject: 'Video Processing Complete',
      Message: JSON.stringify({
        videoId,
        userId,
        message: `Video ${videoId} has been processed successfully.`,
      }),
    })
  );

  return { notified: true, videoId };
}
