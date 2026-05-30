#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { StorageStack } from '../lib/storage-stack';
import { AuthStack } from '../lib/auth-stack';
import { SearchStack } from '../lib/search-stack';
import { ProcessingStack } from '../lib/processing-stack';
import { ApiStack } from '../lib/api-stack';

const app = new cdk.App();

const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-southeast-2' };

const storage = new StorageStack(app, 'VideoKnowledge-Storage', { env });

const auth = new AuthStack(app, 'VideoKnowledge-Auth', { env });

const search = new SearchStack(app, 'VideoKnowledge-Search', { env });

const processing = new ProcessingStack(app, 'VideoKnowledge-Processing', {
  env,
  videosBucket: storage.bucket,
  videosTable: storage.table,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});

const api = new ApiStack(app, 'VideoKnowledge-Api', {
  env,
  videosBucket: storage.bucket,
  videosTable: storage.table,
  userPool: auth.userPool,
  opensearchEndpoint: search.collectionEndpoint,
  opensearchCollectionArn: search.collectionArn,
});

// Create OpenSearch data access policy in the Processing stack (avoids cyclic dependency)
SearchStack.createAccessPolicy(processing, 'OpenSearchAccessPolicy', search.collectionName, [
  processing.processingRole.roleArn,
  api.apiRole.roleArn,
]);
