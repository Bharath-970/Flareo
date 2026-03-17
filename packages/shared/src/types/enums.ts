export enum Role {
  ADMIN = 'ADMIN',
  FINANCE = 'FINANCE',
  ENGINEER = 'ENGINEER',
  VIEWER = 'VIEWER',
}

export enum CloudProvider {
  AWS = 'AWS',
  GCP = 'GCP',
  AZURE = 'AZURE',
  DIGITALOCEAN = 'DIGITALOCEAN',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  ERROR = 'ERROR',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
}

export enum SyncStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export enum RecommendationType {
  IDLE_RESOURCE = 'IDLE_RESOURCE',
  RIGHTSIZING = 'RIGHTSIZING',
  RESERVED_INSTANCE = 'RESERVED_INSTANCE',
  SPOT_INSTANCE = 'SPOT_INSTANCE',
  STORAGE_OPTIMIZATION = 'STORAGE_OPTIMIZATION',
  NETWORK_OPTIMIZATION = 'NETWORK_OPTIMIZATION',
}

export enum RecommendationStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  APPLIED = 'APPLIED',
  DISMISSED = 'DISMISSED',
}

export enum BudgetPeriod {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  ANNUAL = 'ANNUAL',
}

export enum AlertThresholdType {
  PERCENTAGE = 'PERCENTAGE',
  ABSOLUTE = 'ABSOLUTE',
}

export enum SubscriptionStatus {
  TRIALING = 'TRIALING',
  ACTIVE = 'ACTIVE',
  PAST_DUE = 'PAST_DUE',
  CANCELED = 'CANCELED',
  UNPAID = 'UNPAID',
}

export enum PlanTier {
  STARTER = 'STARTER',
  PROFESSIONAL = 'PROFESSIONAL',
  ENTERPRISE = 'ENTERPRISE',
}

export enum ExportFormat {
  CSV = 'CSV',
  PDF = 'PDF',
  XLSX = 'XLSX',
}

export enum AnomalySeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}
