import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, ListObjectsV2Command, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getVideo, deleteVideo } from '../shared/dynamodb';
import { deleteSegmentsByVideoId } from '../shared/opensearch';

const s3Client = new S3Client({ region: 'ap-southeast-2' });
const VIDEOS_BUCKET_NAME = process.env.VIDEOS_BUCKET_NAME!;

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

  // Delete S3 objects
  const prefix = `uploads/${userId}/${videoId}/`;
  const listResponse = await s3Client.send(
    new ListObjectsV2Command({
      Bucket: VIDEOS_BUCKET_NAME,
      Prefix: prefix,
    })
  );

  if (listResponse.Contents) {
    for (const object of listResponse.Contents) {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: VIDEOS_BUCKET_NAME,
          Key: object.Key!,
        })
      );
    }
  }

  // Delete segments from OpenSearch
  await deleteSegmentsByVideoId(videoId);

  // Delete video record from DynamoDB
  await deleteVideo(videoId, userId);

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ message: 'Video deleted' }),
  };
}
