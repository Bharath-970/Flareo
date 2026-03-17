import { Injectable, Logger } from '@nestjs/common';
import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  Granularity,
} from '@aws-sdk/client-cost-explorer';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import { format } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

@Injectable()
export class AwsProvider implements ICloudProvider {
  private readonly logger = new Logger(AwsProvider.name);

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

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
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
    const sts = this.getStsClient(credentials);
    const identity = await sts.send(new GetCallerIdentityCommand({}));
    return identity.Account ?? 'unknown';
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const client = this.getCostExplorerClient(credentials);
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

          if (amount > 0) {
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
