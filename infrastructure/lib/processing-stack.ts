import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as path from 'path';
import { Construct } from 'constructs';

export interface ProcessingStackProps extends cdk.StackProps {
  videosBucket: s3.IBucket;
  videosTable: dynamodb.ITable;
  opensearchEndpoint: string;
  opensearchCollectionArn: string;
}

export class ProcessingStack extends cdk.Stack {
  public readonly processingRole: iam.Role;
  public readonly notificationTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: ProcessingStackProps) {
    super(scope, id, props);

    // SNS Topic
    this.notificationTopic = new sns.Topic(this, 'ProcessingCompleteTopic', {
      topicName: 'VideoKnowledge-ProcessingComplete',
    });

    // Processing Lambda Role
    this.processingRole = new iam.Role(this, 'ProcessingLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    // S3 read/write
    props.videosBucket.grantReadWrite(this.processingRole);

    // DynamoDB read/write
    props.videosTable.grantReadWriteData(this.processingRole);

    // Transcribe permissions
    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['transcribe:StartTranscriptionJob', 'transcribe:GetTranscriptionJob'],
      resources: ['*'],
    }));

    // Bedrock InvokeModel
    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [
        'arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.nova-pro-v1:0',
        'arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.titan-embed-text-v2:0',
      ],
    }));

    // AOSS APIAccessAll
    this.processingRole.addToPolicy(new iam.PolicyStatement({
      actions: ['aoss:APIAccessAll'],
      resources: [props.opensearchCollectionArn],
    }));

    // SNS publish
    this.notificationTopic.grantPublish(this.processingRole);

    // Common Lambda environment variables
    const commonEnv = {
      VIDEOS_TABLE_NAME: props.videosTable.tableName,
      VIDEOS_BUCKET_NAME: props.videosBucket.bucketName,
      OPENSEARCH_ENDPOINT: props.opensearchEndpoint,
      OPENSEARCH_INDEX_NAME: 'video-segments',
      BEDROCK_NOVA_PRO_MODEL_ID: 'amazon.nova-pro-v1:0',
      BEDROCK_TITAN_EMBED_MODEL_ID: 'amazon.titan-embed-text-v2:0',
      SNS_TOPIC_ARN: this.notificationTopic.topicArn,
    };

    // Common Lambda props
    const commonLambdaProps = {
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: 512,
      timeout: cdk.Duration.minutes(5),
      code: lambda.Code.fromAsset(path.join(__dirname, '../../backend/dist')),
      role: this.processingRole,
      environment: commonEnv,
    };

    // Lambda Functions
    const startTranscribeFn = new lambda.Function(this, 'StartTranscribeFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-StartTranscribe',
      handler: 'processing/start-transcribe.handler',
    });

    const checkTranscribeFn = new lambda.Function(this, 'CheckTranscribeFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-CheckTranscribe',
      handler: 'processing/check-transcribe.handler',
    });

    const invokeNovaProFn = new lambda.Function(this, 'InvokeNovaProFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-InvokeNovaPro',
      handler: 'processing/invoke-nova-pro.handler',
      timeout: cdk.Duration.minutes(15),
      memorySize: 1024,
    });

    const generateEmbeddingsFn = new lambda.Function(this, 'GenerateEmbeddingsFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-GenerateEmbeddings',
      handler: 'processing/generate-embeddings.handler',
      timeout: cdk.Duration.minutes(10),
    });

    const indexOpensearchFn = new lambda.Function(this, 'IndexOpensearchFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-IndexOpensearch',
      handler: 'processing/index-opensearch.handler',
    });

    const updateDynamoDBFn = new lambda.Function(this, 'UpdateDynamoDBFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-UpdateDynamoDB',
      handler: 'processing/update-dynamodb.handler',
    });

    const notifyCompleteFn = new lambda.Function(this, 'NotifyCompleteFn', {
      ...commonLambdaProps,
      functionName: 'VideoKnowledge-NotifyComplete',
      handler: 'processing/notify-complete.handler',
    });

    // Step Functions State Machine
    const startTranscribeTask = new tasks.LambdaInvoke(this, 'StartTranscribe', {
      lambdaFunction: startTranscribeFn,
      payloadResponseOnly: true,
      resultPath: '$.transcribeJob',
    });

    const waitForTranscribe = new sfn.Wait(this, 'WaitForTranscribe', {
      time: sfn.WaitTime.duration(cdk.Duration.seconds(30)),
    });

    const checkTranscribeTask = new tasks.LambdaInvoke(this, 'CheckTranscribe', {
      lambdaFunction: checkTranscribeFn,
      payloadResponseOnly: true,
      resultPath: '$.transcribeStatus',
    });

    const transcribeComplete = new sfn.Pass(this, 'TranscribeComplete');
    const transcribeFailed = new sfn.Fail(this, 'TranscribeFailed', {
      cause: 'Transcription job failed',
    });

    const checkTranscribeChoice = new sfn.Choice(this, 'TranscribeJobStatus')
      .when(sfn.Condition.stringEquals('$.transcribeStatus.status', 'COMPLETED'), transcribeComplete)
      .when(sfn.Condition.stringEquals('$.transcribeStatus.status', 'FAILED'), transcribeFailed)
      .otherwise(waitForTranscribe);

    // Branch 1: Transcription pipeline
    const transcribeBranch = startTranscribeTask
      .next(waitForTranscribe)
      .next(checkTranscribeTask)
      .next(checkTranscribeChoice);

    // Branch 2: Nova Pro analysis
    const invokeNovaProTask = new tasks.LambdaInvoke(this, 'InvokeNovaPro', {
      lambdaFunction: invokeNovaProFn,
      payloadResponseOnly: true,
      resultPath: '$.novaProResult',
    });

    // Parallel execution
    const parallelState = new sfn.Parallel(this, 'ParallelProcessing');
    parallelState.branch(transcribeBranch);
    parallelState.branch(invokeNovaProTask);

    // Post-parallel tasks
    const generateEmbeddingsTask = new tasks.LambdaInvoke(this, 'GenerateEmbeddings', {
      lambdaFunction: generateEmbeddingsFn,
      payloadResponseOnly: true,
      resultPath: '$.embeddings',
    });

    const indexOpensearchTask = new tasks.LambdaInvoke(this, 'IndexOpenSearch', {
      lambdaFunction: indexOpensearchFn,
      payloadResponseOnly: true,
      resultPath: '$.indexResult',
    });

    const updateDynamoDBTask = new tasks.LambdaInvoke(this, 'UpdateDynamoDB', {
      lambdaFunction: updateDynamoDBFn,
      payloadResponseOnly: true,
      resultPath: '$.updateResult',
    });

    const notifyCompleteTask = new tasks.LambdaInvoke(this, 'NotifyComplete', {
      lambdaFunction: notifyCompleteFn,
      payloadResponseOnly: true,
      resultPath: '$.notifyResult',
    });

    // Chain: Parallel → GenerateEmbeddings → IndexOpenSearch → UpdateDynamoDB → NotifyComplete
    const definition = parallelState
      .next(generateEmbeddingsTask)
      .next(indexOpensearchTask)
      .next(updateDynamoDBTask)
      .next(notifyCompleteTask);

    const stateMachine = new sfn.StateMachine(this, 'ProcessingStateMachine', {
      stateMachineName: 'VideoKnowledge-Processing',
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: cdk.Duration.hours(1),
    });

    // EventBridge Rule — trigger state machine on S3 Object Created
    const rule = new events.Rule(this, 'S3UploadRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: {
            name: [props.videosBucket.bucketName],
          },
          object: {
            key: [{ prefix: 'uploads/' }],
          },
        },
      },
    });

    rule.addTarget(new targets.SfnStateMachine(stateMachine, {
      input: events.RuleTargetInput.fromEventPath('$.detail'),
    }));
  }
}
