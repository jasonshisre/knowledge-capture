import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { listVideosByUser } from '../shared/dynamodb';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ message: 'Unauthorized' }) };
  }

  const videos = await listVideosByUser(userId);

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ videos }),
  };
}
