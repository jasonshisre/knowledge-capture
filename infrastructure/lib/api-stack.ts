import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as path from 'path';
import { Construct } from 'constructs';

export interface ApiStackProps extends cdk.StackProps {
  videosBucket: s3.IBucket;
  videosTable: dynamodb.ITable;
  userPool: cognito.IUserPool;
  opensearchEndpoint: string;
  opensearchCollectionArn: string;
}

export class ApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;
  public readonly apiRole: iam.Role;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    // API Lambda execution role
    this.apiRole = new iam.Role(this, 'ApiLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    // S3 read/write
    props.videosBucket.grantReadWrite(this.apiRole);

    // DynamoDB read/write
    props.videosTable.grantReadWriteData(this.apiRole);

    // Bedrock InvokeModel for Titan Embed
    this.apiRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['bedrock:InvokeModel'],
      resources: ['arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.titan-embed-text-v2:0'],
    }));

    // AOSS APIAccessAll
    this.apiRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['aoss:APIAccessAll'],
      resources: [props.opensearchCollectionArn],
    }));

    // Common Lambda configuration
    const commonLambdaProps: Omit<lambda.FunctionProps, 'handler' | 'functionName'> = {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 256,
      timeout: cdk.Duration.seconds(30),
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
      role: this.apiRole,
      environment: {
        VIDEOS_TABLE_NAME: props.videosTable.tableName,
        VIDEOS_BUCKET_NAME: props.videosBucket.bucketName,
        OPENSEARCH_ENDPOINT: props.opensearchEndpoint,
        OPENSEARCH_INDEX_NAME: 'video-segments',
        BEDROCK_TITAN_EMBED_MODEL_ID: 'amazon.titan-embed-text-v2:0',
        COGNITO_USER_POOL_ID: props.userPool.userPoolId,
      },
    };

    // Lambda Functions
    const uploadPresignFn = new lambda.Function(this, 'UploadPresignFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-UploadPresign',
      handler: 'api/upload-presign.handler',
    });

    const createVideoFn = new lambda.Function(this, 'CreateVideoFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-CreateVideo',
      handler: 'api/create-video.handler',
    });

    const listVideosFn = new lambda.Function(this, 'ListVideosFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-ListVideos',
      handler: 'api/list-videos.handler',
    });

    const getVideoFn = new lambda.Function(this, 'GetVideoFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-GetVideo',
      handler: 'api/get-video.handler',
    });

    const searchFn = new lambda.Function(this, 'SearchFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-Search',
      handler: 'api/search.handler',
    });

    const deleteVideoFn = new lambda.Function(this, 'DeleteVideoFunction', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-DeleteVideo',
      handler: 'api/delete-video.handler',
    });

    // REST API Gateway
    this.api = new apigateway.RestApi(this, 'VideoKnowledgeApi', {
      restApiName: 'VideoKnowledge-API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    // Cognito Authorizer
    const cognitoAuthorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'CognitoAuthorizer', {
      cognitoUserPools: [props.userPool],
    });

    const authOptions: apigateway.MethodOptions = {
      authorizer: cognitoAuthorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    };

    // API Routes
    const apiResource = this.api.root.addResource('api');

    // /api/upload
    const uploadResource = apiResource.addResource('upload');
    const presignResource = uploadResource.addResource('presign');
    presignResource.addMethod('POST', new apigateway.LambdaIntegration(uploadPresignFn), authOptions);

    // /api/videos
    const videosResource = apiResource.addResource('videos');
    videosResource.addMethod('POST', new apigateway.LambdaIntegration(createVideoFn), authOptions);
    videosResource.addMethod('GET', new apigateway.LambdaIntegration(listVideosFn), authOptions);

    // /api/videos/{id}
    const videoByIdResource = videosResource.addResource('{id}');
    videoByIdResource.addMethod('GET', new apigateway.LambdaIntegration(getVideoFn), authOptions);
    videoByIdResource.addMethod('DELETE', new apigateway.LambdaIntegration(deleteVideoFn), authOptions);

    // /api/search
    const searchResource = apiResource.addResource('search');
    searchResource.addMethod('GET', new apigateway.LambdaIntegration(searchFn), authOptions);

    // Output
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: this.api.url,
    });
  }
}
