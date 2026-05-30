import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { Video } from '../shared/types';
import { putVideo } from '../shared/dynamodb';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ message: 'Unauthorized' }) };
  }

  const body = JSON.parse(event.body || '{}');
  const { videoId, title, description, s3Key, fileSize } = body;

  if (!videoId || !title || !s3Key) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ message: 'Missing required fields: videoId, title, s3Key' }),
    };
  }

  const video: Video = {
    videoId,
    userId,
    title,
    description,
    s3Key,
    fileSize,
    status: 'processing',
    uploadDate: new Date().toISOString(),
  };

  await putVideo(video);

  return {
    statusCode: 201,
    headers,
    body: JSON.stringify(video),
  };
}
