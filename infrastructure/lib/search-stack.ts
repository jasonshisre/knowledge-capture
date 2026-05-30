import * as cdk from 'aws-cdk-lib';
import * as opensearchserverless from 'aws-cdk-lib/aws-opensearchserverless';
import { Construct } from 'constructs';

export class SearchStack extends cdk.Stack {
  public readonly collectionEndpoint: string;
  public readonly collectionArn: string;
  public readonly collectionName: string = 'videoknowledge-segments';

  private readonly collection: opensearchserverless.CfnCollection;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Encryption Policy — AWS-owned key
    const encryptionPolicy = new opensearchserverless.CfnSecurityPolicy(this, 'EncryptionPolicy', {
      name: 'videoknowledge-segments-enc',
      type: 'encryption',
      policy: JSON.stringify({
        Rules: [
          {
            Resource: ['collection/videoknowledge-segments'],
            ResourceType: 'collection',
          },
        ],
        AWSOwnedKey: true,
      }),
    });

    // Network Policy — allow public access to collection and dashboard
    const networkPolicy = new opensearchserverless.CfnSecurityPolicy(this, 'NetworkPolicy', {
      name: 'videoknowledge-segments-net',
      type: 'network',
      policy: JSON.stringify([
        {
          Rules: [
            {
              Resource: ['collection/videoknowledge-segments'],
              ResourceType: 'collection',
            },
            {
              Resource: ['collection/videoknowledge-segments'],
              ResourceType: 'dashboard',
            },
          ],
          AllowFromPublic: true,
        },
      ]),
    });

    // Collection — type VECTORSEARCH
    this.collection = new opensearchserverless.CfnCollection(this, 'Collection', {
      name: 'videoknowledge-segments',
      type: 'VECTORSEARCH',
    });

    this.collection.addDependency(encryptionPolicy);
    this.collection.addDependency(networkPolicy);

    this.collectionEndpoint = this.collection.attrCollectionEndpoint;
    this.collectionArn = this.collection.attrArn;
  }

  /**
   * Creates a data access policy for the given principals.
   * Call this from a stack that depends on Search to avoid cycles.
   */
  public static createAccessPolicy(scope: Construct, id: string, collectionName: string, principalArns: string[]): opensearchserverless.CfnAccessPolicy {
    return new opensearchserverless.CfnAccessPolicy(scope, id, {
      name: 'videoknowledge-segments-access',
      type: 'data',
      policy: JSON.stringify([
        {
          Rules: [
            {
              Resource: [`index/${collectionName}/*`],
              ResourceType: 'index',
              Permission: [
                'aoss:CreateIndex',
                'aoss:UpdateIndex',
                'aoss:DescribeIndex',
                'aoss:ReadDocument',
                'aoss:WriteDocument',
              ],
            },
            {
              Resource: [`collection/${collectionName}`],
              ResourceType: 'collection',
              Permission: [
                'aoss:CreateCollectionItems',
                'aoss:DescribeCollectionItems',
                'aoss:UpdateCollectionItems',
              ],
            },
          ],
          Principal: principalArns,
        },
      ]),
    });
  }
}
