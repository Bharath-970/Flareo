import { Injectable, Logger } from '@nestjs/common';
import { GoogleAuth, JWT } from 'google-auth-library';
import axios from 'axios';
import { format, subDays } from 'date-fns';
import {
  ICloudProvider,
  CloudProviderCredentials,
  CostDataPoint,
} from '../interfaces/cloud-provider.interface';

interface ServiceAccountKey {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
}

const BILLING_SCOPES = [
  'https://www.googleapis.com/auth/cloud-billing.readonly',
  'https://www.googleapis.com/auth/bigquery.readonly',
];

@Injectable()
export class GcpProvider implements ICloudProvider {
  private readonly logger = new Logger(GcpProvider.name);

  private parseServiceAccount(credentials: CloudProviderCredentials): ServiceAccountKey {
    const raw = credentials.serviceAccountKey;
    if (!raw) throw new Error('serviceAccountKey is required for GCP');

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('serviceAccountKey is not valid JSON');
    }

    const sa = parsed as ServiceAccountKey;
    if (!sa.client_email || !sa.private_key || !sa.project_id) {
      throw new Error('serviceAccountKey is missing required fields: client_email, private_key, project_id');
    }
    return sa;
  }

  private getAuthClient(credentials: CloudProviderCredentials): JWT {
    const sa = this.parseServiceAccount(credentials);
    return new JWT({
      email: sa.client_email,
      key: sa.private_key,
      scopes: BILLING_SCOPES,
    });
  }

  private async getAccessToken(credentials: CloudProviderCredentials): Promise<string> {
    // OAuth path: access token already provided directly
    if (credentials.accessToken) return credentials.accessToken;
    // Service account path
    const client = this.getAuthClient(credentials);
    const tokenResponse = await client.getAccessToken();
    const token = tokenResponse.token;
    if (!token) throw new Error('Failed to obtain GCP access token');
    return token;
  }

  async verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean> {
    try {
      // OAuth path: use provided access token
      const projectId = credentials.projectId ?? (credentials.serviceAccountKey ? this.parseServiceAccount(credentials).project_id : undefined);
      if (!projectId) return false;
      const token = await this.getAccessToken(credentials);

      const response = await axios.get(
        `https://cloudbilling.googleapis.com/v1/projects/${projectId}/billingInfo`,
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
    if (credentials.accessToken) return credentials.projectId ?? 'unknown';
    const sa = this.parseServiceAccount(credentials);
    return credentials.projectId ?? sa.project_id;
  }

  async getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]> {
    const projectId = credentials.projectId ??
      (credentials.serviceAccountKey ? this.parseServiceAccount(credentials).project_id : undefined);
    if (!projectId) throw new Error('GCP projectId is required for cost data');

    // Validate projectId against GCP naming convention to prevent SQL injection
    const GCP_PROJECT_ID_REGEX = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
    if (!GCP_PROJECT_ID_REGEX.test(projectId)) {
      throw new Error('Invalid GCP project ID format');
    }

    const results: CostDataPoint[] = [];

    let token: string;
    try {
      token = await this.getAccessToken(credentials);
    } catch (err) {
      throw new Error(`GCP authentication failed: ${(err as Error).message}`);
    }

    // Use Cloud Billing Budget API to get cost data per service
    // Falls back to Billing API timeline if BigQuery export is not configured
    try {
      const response = await axios.post(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${projectId}/queries`,
        {
          query: `
            SELECT
              DATE(usage_start_time) as date,
              service.description as service,
              location.region as region,
              SUM(cost) as amount,
              currency
            FROM \`${projectId}.billing_export.gcp_billing_export_v1_*\`
            WHERE DATE(usage_start_time) >= '${format(startDate, 'yyyy-MM-dd')}'
              AND DATE(usage_start_time) <= '${format(endDate, 'yyyy-MM-dd')}'
              AND cost > 0
            GROUP BY date, service, region, currency
            ORDER BY date ASC
          `,
          useLegacySql: false,
          timeoutMs: 25000,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        },
      );

      const rows = (response.data as { rows?: Array<{ f: Array<{ v: string }> }> }).rows ?? [];
      for (const row of rows) {
        const f = row.f;
        if (!f || f.length < 5) continue;
        const amount = parseFloat(f[3]?.v ?? '0');
        if (isNaN(amount) || amount <= 0) continue;

        results.push({
          date: new Date(f[0]!.v),
          service: f[1]?.v ?? 'Unknown',
          region: f[2]?.v || undefined,
          amount,
          currency: f[4]?.v ?? 'USD',
        });
      }

      this.logger.log(`GCP: fetched ${results.length} cost records via BigQuery`);
    } catch (err) {
      // BigQuery export may not be configured — this is a non-fatal setup issue
      const msg = (err as Error).message;
      this.logger.warn(`GCP BigQuery cost fetch failed: ${msg}. Ensure billing export is enabled.`);
      throw new Error(
        `GCP cost sync failed: ${msg}. ` +
        'Please enable Cloud Billing export to BigQuery in the GCP Console.',
      );
    }

    return results;
  }
}
