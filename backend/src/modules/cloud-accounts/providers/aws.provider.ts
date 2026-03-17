import { Injectable, Logger } from '@nestjs/common';
import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  Granularity,
} from '@aws-sdk/client-cost-explorer';
import { format } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

@Injectable()
export class AwsProvider implements ICloudProvider {
  private readonly logger = new Logger(AwsProvider.name);

  private getClient(credentials: CloudProviderCredentials): CostExplorerClient {
    return new CostExplorerClient({
      region: credentials.region ?? 'us-east-1',
      credentials: {
        accessKeyId: credentials.accessKeyId!,
        secretAccessKey: credentials.secretAccessKey!,
      },
      requestHandler: {
        requestTimeout: 25000,
      },
    });
  }

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    try {
      const client = this.getClient(credentials);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const today = new Date();

      await client.send(
        new GetCostAndUsageCommand({
          TimePeriod: {
            Start: format(yesterday, 'yyyy-MM-dd'),
            End: format(today, 'yyyy-MM-dd'),
          },
          Granularity: Granularity.DAILY,
          Metrics: ['UnblendedCost'],
        }),
      );
      return true;
    } catch (err) {
      this.logger.warn(`AWS credential verification failed: ${(err as Error).message}`);
      return false;
    }
  }

  async getAccountId(_credentials: CloudProviderCredentials): Promise<string> {
    // In a real implementation, use STS GetCallerIdentity
    return 'aws-account-id';
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const client = this.getClient(credentials);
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
          const amount = parseFloat(
            group.Metrics?.['UnblendedCost']?.Amount ?? '0',
          );
          const currency = group.Metrics?.['UnblendedCost']?.Unit ?? 'USD';
          const usageQuantity = parseFloat(
            group.Metrics?.['UsageQuantity']?.Amount ?? '0',
          );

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
