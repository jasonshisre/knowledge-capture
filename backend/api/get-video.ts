import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { getVideo } from '../shared/dynamodb';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ message: 'Unauthorized' }) };
  }

  const videoId = event.pathParameters?.id;
  if (!videoId) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ message: 'Missing videoId path parameter' }),
    };
  }

  const video = await getVideo(videoId, userId);
  if (!video) {
    return {
      statusCode: 404,
      headers,
      body: JSON.stringify({ message: 'Video not found' }),
    };
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify(video),
  };
}
