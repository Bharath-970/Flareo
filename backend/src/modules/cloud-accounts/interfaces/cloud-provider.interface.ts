export interface CostDataPoint {
  date: Date;
  service: string;
  region?: string;
  resourceId?: string;
  resourceType?: string;
  usageType?: string;
  amount: number;
  currency: string;
  unit?: string;
  usageQuantity?: number;
  tags?: Record<string, string>;
}

export interface CloudProviderCredentials {
  // AWS
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  region?: string;
  roleArn?: string;
  externalId?: string; // AWS IAM Role external ID

  // GCP
  projectId?: string;
  serviceAccountKey?: string; // JSON string of service account

  // Azure
  tenantId?: string;
  clientId?: string;
  clientSecret?: string;
  subscriptionId?: string;

  // DigitalOcean
  apiToken?: string;

  // OAuth (GCP / Azure / DO)
  accessToken?: string;  // short-lived OAuth access token
  refreshToken?: string; // long-lived refresh token
}

export interface ICloudProvider {
  verifyCredentials(credentials: CloudProviderCredentials): Promise<boolean>;
  getCostData(
    credentials: CloudProviderCredentials,
    startDate: Date,
    endDate: Date,
  ): Promise<CostDataPoint[]>;
  getAccountId(credentials: CloudProviderCredentials): Promise<string>;
}
