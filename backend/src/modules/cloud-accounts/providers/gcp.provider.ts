import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { format } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

@Injectable()
export class GcpProvider implements ICloudProvider {
  private readonly logger = new Logger(GcpProvider.name);
  private readonly gcpBillingApiBase = 'https://cloudbilling.googleapis.com/v1';

  private async getAccessToken(credentials: CloudProviderCredentials): Promise<string> {
    // Use service account key JSON to get OAuth2 token
    const serviceAccount = JSON.parse(credentials.serviceAccountKey ?? '{}') as {
      client_email: string;
      private_key: string;
    };

    // In production, use google-auth-library for proper JWT signing
    // This is a simplified placeholder
    this.logger.debug(`Getting GCP token for: ${serviceAccount.client_email}`);
    return 'gcp-access-token-placeholder';
  }

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    try {
      const token = await this.getAccessToken(credentials);
      const response = await axios.get(
        `${this.gcpBillingApiBase}/projects/${credentials.projectId}/billingInfo`,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 10000,
        },
      );
      return response.status === 200;
    } catch (err) {
      this.logger.warn(`GCP credential verification failed: ${(err as Error).message}`);
      return false;
    }
  }

  async getAccountId(credentials: CloudProviderCredentials): Promise<string> {
    return credentials.projectId ?? 'unknown-project';
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const results: CostDataPoint[] = [];

    try {
      const token = await this.getAccessToken(credentials);

      // Query BigQuery billing export (recommended GCP approach)
      // For now we use the Cloud Billing API
      const response = await axios.get(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${credentials.projectId}/queries`,
        {
          headers: { Authorization: `Bearer ${token}` },
          params: {
            startDate: format(startDate, 'yyyy-MM-dd'),
            endDate: format(endDate, 'yyyy-MM-dd'),
          },
          timeout: 25000,
        },
      );

      // Parse BigQuery response into CostDataPoint[]
      const rows = (response.data as { rows?: Array<{ f: Array<{ v: string }> }> }).rows ?? [];
      for (const row of rows) {
        results.push({
          date: new Date(row.f[0]!.v),
          service: row.f[1]!.v,
          region: row.f[2]!.v,
          amount: parseFloat(row.f[3]!.v),
          currency: 'USD',
        });
      }
    } catch (err) {
      this.logger.error(`GCP cost fetch failed: ${(err as Error).message}`);
    }

    this.logger.log(`GCP: fetched ${results.length} cost records`);
    return results;
  }
}
