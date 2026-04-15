import { Injectable, Logger } from '@nestjs/common';
import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  Granularity,
} from '@aws-sdk/client-cost-explorer';
import { EC2Client, StopInstancesCommand } from '@aws-sdk/client-ec2';

import { STSClient, GetCallerIdentityCommand, AssumeRoleCommand } from '@aws-sdk/client-sts';
import { format } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

@Injectable()
export class AwsProvider implements ICloudProvider {
  private readonly logger = new Logger(AwsProvider.name);

  /**
   * Build an STS client using Flareo's own AWS credentials.
   * Falls back to the default credential chain (env / ~/.aws / instance role).
   * Set FLAREO_AWS_ACCESS_KEY_ID + FLAREO_AWS_SECRET_ACCESS_KEY in .env for production.
   */
  private getFlareoStsClient(): STSClient {
    const accessKeyId = process.env['FLAREO_AWS_ACCESS_KEY_ID'];
    const secretAccessKey = process.env['FLAREO_AWS_SECRET_ACCESS_KEY'];
    return new STSClient({
      region: 'us-east-1',
      requestHandler: { requestTimeout: 15000 },
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  private getAwsCredentials(credentials: CloudProviderCredentials) {
    return {
      accessKeyId: credentials.accessKeyId!,
      secretAccessKey: credentials.secretAccessKey!,
      ...(credentials.sessionToken ? { sessionToken: credentials.sessionToken } : {}),
    };
  }

  private getCostExplorerClient(credentials: CloudProviderCredentials): CostExplorerClient {
    // Cost Explorer is always us-east-1 regardless of account region
    return new CostExplorerClient({
      region: 'us-east-1',
      credentials: this.getAwsCredentials(credentials),
      requestHandler: { requestTimeout: 25000 },
    });
  }

  private getStsClient(credentials: CloudProviderCredentials): STSClient {
    return new STSClient({
      region: credentials.region ?? 'us-east-1',
      credentials: this.getAwsCredentials(credentials),
      requestHandler: { requestTimeout: 10000 },
    });
  }

  /**
   * Verify IAM Role by attempting AssumeRole with the provided externalId.
   * Returns the assumed role credentials on success.
   */
  async verifyRole(
    roleArn: string,
    externalId: string,
  ): Promise<boolean> {
    try {
      const sts = this.getFlareoStsClient();
      const result = await sts.send(
        new AssumeRoleCommand({
          RoleArn: roleArn,
          RoleSessionName: 'FlareoVerify',
          ExternalId: externalId,
          DurationSeconds: 900,
        }),
      );
      return !!result.Credentials;
    } catch (err) {
      this.logger.warn(
        `IAM Role verification failed | roleArn=${roleArn} | externalId=${externalId} | error=${(err as Error).message}`,
      );
      return false;
    }
  }

  /**
   * Get temporary credentials by assuming the IAM Role.
   * Used by getCostData / verifyCredentials when connectionType === 'role'.
   */
  async getCredentialsFromRole(
    roleArn: string,
    externalId: string,
  ): Promise<CloudProviderCredentials> {
    const sts = this.getFlareoStsClient();
    const result = await sts.send(
      new AssumeRoleCommand({
        RoleArn: roleArn,
        RoleSessionName: 'FlareoSync',
        ExternalId: externalId,
        DurationSeconds: 3600,
      }),
    );
    const c = result.Credentials;
    if (!c?.AccessKeyId || !c.SecretAccessKey) {
      throw new Error('AssumeRole succeeded but returned no credentials');
    }
    return {
      accessKeyId: c.AccessKeyId,
      secretAccessKey: c.SecretAccessKey,
      sessionToken: c.SessionToken,
      region: 'us-east-1',
    };
  }

  async verifyWritePermissions(credentials: CloudProviderCredentials): Promise<boolean> {
    const ec2 = new EC2Client({
      region: credentials.region ?? 'us-east-1', // EC2 client needs a region
      credentials: this.getAwsCredentials(credentials),
      requestHandler: { requestTimeout: 10000 },
    });
    try {
      // Attempt a dry run of a StopInstances command
      await ec2.send(new StopInstancesCommand({ InstanceIds: ['i-0000000000000000'], DryRun: true }));
      return false; // Should not reach here if DryRun works as expected
    } catch (err: any) {
      return err.name === 'DryRunOperation'; // If DryRunOperation error, it means the user has permission
    }
  }
  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    // IAM Role path
    if (credentials.roleArn) {
      return this.verifyRole(credentials.roleArn, credentials.externalId ?? '');
    }

    if (!credentials.accessKeyId || !credentials.secretAccessKey) {
      this.logger.warn('AWS credential verification failed: missing accessKeyId or secretAccessKey');
      return false;
    }

    try {
      // Use STS GetCallerIdentity — cheapest/fastest credential check, no billing needed
      const sts = this.getStsClient(credentials);
      await sts.send(new GetCallerIdentityCommand({}));
      return true;
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.warn(`AWS credential verification failed: ${msg}`);
      return false;
    }
  }

  async getAccountId(credentials: CloudProviderCredentials): Promise<string> {
    // IAM Role path: assume role first, then get caller identity
    let resolvedCreds = credentials;
    if (credentials.roleArn) {
      resolvedCreds = await this.getCredentialsFromRole(
        credentials.roleArn,
        credentials.externalId ?? '',
      );
    }
    const sts = this.getStsClient(resolvedCreds);
    const identity = await sts.send(new GetCallerIdentityCommand({}));
    return identity.Account ?? 'unknown';
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    // IAM Role path: exchange role for temporary credentials
    let resolvedCreds = credentials;
    if (credentials.roleArn) {
      resolvedCreds = await this.getCredentialsFromRole(
        credentials.roleArn,
        credentials.externalId ?? '',
      );
    }
    const client = this.getCostExplorerClient(resolvedCreds);
    const results: CostDataPoint[] = [];

    let nextPageToken: string | undefined;

    do {
      const response = await client.send(
        new GetCostAndUsageCommand({
          TimePeriod: {
            Start: format(startDate, 'yyyy-MM-dd'),
            End: format(endDate, 'yyyy-MM-dd'),
          },
          Granularity: Granularity.DAILY,
          Metrics: ['UnblendedCost', 'UsageQuantity'],
          GroupBy: [
            { Type: 'DIMENSION', Key: 'SERVICE' },
            { Type: 'DIMENSION', Key: 'REGION' },
          ],
          NextPageToken: nextPageToken,
        }),
      );

      for (const result of response.ResultsByTime ?? []) {
        const date = new Date(result.TimePeriod!.Start!);

        for (const group of result.Groups ?? []) {
          const service = group.Keys?.[0] ?? 'Unknown';
          const region = group.Keys?.[1] ?? 'global';
          const amount = parseFloat(group.Metrics?.['UnblendedCost']?.Amount ?? '0');
          const currency = group.Metrics?.['UnblendedCost']?.Unit ?? 'USD';
          const usageQuantity = parseFloat(group.Metrics?.['UsageQuantity']?.Amount ?? '0');

          // Keep rows when there is real usage even if credits offset cost to 0,
          // and also keep non-zero amounts (including negative credit adjustments).
          if (amount !== 0 || usageQuantity > 0) {
            results.push({
              date,
              service,
              region: region === 'NoRegion' ? undefined : region,
              amount,
              currency,
              usageQuantity,
            });
          }
        }
      }

      nextPageToken = response.NextPageToken;
    } while (nextPageToken);

    this.logger.log(
      `AWS: fetched ${results.length} cost records from ${format(startDate, 'yyyy-MM-dd')} to ${format(endDate, 'yyyy-MM-dd')}`,
    );

    return results;
  }
}
