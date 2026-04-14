import { Injectable, Logger } from '@nestjs/common';
import { ClientSecretCredential } from '@azure/identity';
import { CostManagementClient } from '@azure/arm-costmanagement';
import { format } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

@Injectable()
export class AzureProvider implements ICloudProvider {
  private readonly logger = new Logger(AzureProvider.name);

  private getClient(credentials: CloudProviderCredentials): CostManagementClient {
    // OAuth path: use bearer token directly
    if (credentials.accessToken) {
      const token = credentials.accessToken;
      const tokenCredential = {
        getToken: async () => ({ token, expiresOnTimestamp: Date.now() + 3600_000 }),
      };
      return new CostManagementClient(tokenCredential as never);
    }
    const azureCredential = new ClientSecretCredential(
      credentials.tenantId!,
      credentials.clientId!,
      credentials.clientSecret!,
    );
    return new CostManagementClient(azureCredential);
  }

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    try {
      const client = this.getClient(credentials);
      const scope = `/subscriptions/${credentials.subscriptionId}`;

      // Try to query a small date range
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const today = new Date();

      await client.query.usage(scope, {
        type: 'ActualCost',
        timeframe: 'Custom',
        timePeriod: {
          from: yesterday,
          to: today,
        },
        dataset: {
          granularity: 'Daily',
          aggregation: {
            totalCost: { name: 'Cost', function: 'Sum' },
          },
        },
      });
      return true;
    } catch (err) {
      this.logger.warn(`Azure credential verification failed: ${(err as Error).message}`);
      return false;
    }
  }

  async getAccountId(credentials: CloudProviderCredentials): Promise<string> {
    return credentials.subscriptionId ?? 'unknown-subscription';
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const results: CostDataPoint[] = [];

    try {
      const client = this.getClient(credentials);
      const scope = `/subscriptions/${credentials.subscriptionId}`;

      const response = await client.query.usage(scope, {
        type: 'ActualCost',
        timeframe: 'Custom',
        timePeriod: { from: startDate, to: endDate },
        dataset: {
          granularity: 'Daily',
          aggregation: {
            totalCost: { name: 'Cost', function: 'Sum' },
          },
          grouping: [
            { type: 'Dimension', name: 'ServiceName' },
            { type: 'Dimension', name: 'ResourceLocation' },
          ],
        },
      });

      const columns = response.columns ?? [];
      const dateCol = columns.findIndex((c) => c.name === 'UsageDate');
      const serviceCol = columns.findIndex((c) => c.name === 'ServiceName');
      const regionCol = columns.findIndex((c) => c.name === 'ResourceLocation');
      const costCol = columns.findIndex((c) => c.name === 'Cost');
      const currencyCol = columns.findIndex((c) => c.name === 'Currency');

      for (const row of response.rows ?? []) {
        const dateStr = String(row[dateCol]);
        const date = new Date(
          `${dateStr.substring(0, 4)}-${dateStr.substring(4, 6)}-${dateStr.substring(6, 8)}`,
        );
        const amount = parseFloat(String(row[costCol]));

        if (amount > 0) {
          results.push({
            date,
            service: String(row[serviceCol]),
            region: String(row[regionCol]),
            amount,
            currency: String(row[currencyCol] ?? 'USD'),
          });
        }
      }
    } catch (err) {
      this.logger.error(`Azure cost fetch failed: ${(err as Error).message}`);
      // Re-throw so the sync job fails and retries (don't return empty results silently)
      throw err;
    }

    this.logger.log(
      `Azure: fetched ${results.length} cost records from ${format(startDate, 'yyyy-MM-dd')} to ${format(endDate, 'yyyy-MM-dd')}`,
    );
    return results;
  }
}
