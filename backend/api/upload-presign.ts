import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ulid } from 'ulid';

const s3Client = new S3Client({ region: 'ap-southeast-2' });
const VIDEOS_BUCKET_NAME = process.env.VIDEOS_BUCKET_NAME!;

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = { 'Access-Control-Allow-Origin': '*' };

  const userId = event.requestContext.authorizer?.claims?.sub;
  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ message: 'Unauthorized' }) };
  }

  const body = JSON.parse(event.body || '{}');
  const { fileName, contentType } = body;

  if (!fileName || !contentType) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ message: 'Missing required fields: fileName, contentType' }),
    };
  }

  const videoId = ulid();
  const s3Key = `uploads/${userId}/${videoId}/${fileName}`;

  const command = new PutObjectCommand({
    Bucket: VIDEOS_BUCKET_NAME,
    Key: s3Key,
    ContentType: contentType,
  });

  const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ presignedUrl, videoId, s3Key }),
  };
}
