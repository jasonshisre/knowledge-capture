import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  QueryCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { Video } from './types';

const client = new DynamoDBClient({ region: 'ap-southeast-2' });
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.VIDEOS_TABLE_NAME!;

export async function putVideo(video: Video): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: video,
    })
  );
}

export async function getVideo(videoId: string, userId: string): Promise<Video | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { videoId, userId },
    })
  );
  return result.Item as Video | undefined;
}

export async function listVideosByUser(userId: string): Promise<Video[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: 'userId-uploadDate-index',
      KeyConditionExpression: '#userId = :userId',
      ExpressionAttributeNames: {
        '#userId': 'userId',
      },
      ExpressionAttributeValues: {
        ':userId': userId,
      },
      ScanIndexForward: false,
    })
  );
  return (result.Items as Video[]) || [];
}

export async function updateVideoStatus(
  videoId: string,
  userId: string,
  status: Video['status'],
  extra?: Partial<Video>
): Promise<void> {
  const fields: Record<string, any> = { status, ...extra };

  const expressionParts: string[] = [];
  const expressionAttributeNames: Record<string, string> = {};
  const expressionAttributeValues: Record<string, any> = {};

  Object.entries(fields).forEach(([key, value], index) => {
    const nameAlias = `#field${index}`;
    const valueAlias = `:val${index}`;
    expressionParts.push(`${nameAlias} = ${valueAlias}`);
    expressionAttributeNames[nameAlias] = key;
    expressionAttributeValues[valueAlias] = value;
  });

  const updateExpression = `SET ${expressionParts.join(', ')}`;

  await docClient.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { videoId, userId },
      UpdateExpression: updateExpression,
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
    })
  );
}

export async function deleteVideo(videoId: string, userId: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { videoId, userId },
    })
  );
}
