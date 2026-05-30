import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { generateTextEmbedding } from '../shared/bedrock';
import { hybridSearch } from '../shared/opensearch';

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ message: 'Unauthorized' }) };
  }

  const query = event.queryStringParameters?.q;
  if (!query) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ message: 'Missing required query parameter: q' }),
    };
  }

  const queryEmbedding = await generateTextEmbedding(query);
  const results = await hybridSearch(query, queryEmbedding, userId);

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ results }),
  };
}
