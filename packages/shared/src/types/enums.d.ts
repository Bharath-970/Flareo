export declare enum Role {
    ADMIN = "ADMIN",
    FINANCE = "FINANCE",
    ENGINEER = "ENGINEER",
    VIEWER = "VIEWER"
}
export declare enum CloudProvider {
    AWS = "AWS",
    GCP = "GCP",
    AZURE = "AZURE",
    DIGITALOCEAN = "DIGITALOCEAN"
}
export declare enum AccountStatus {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    ERROR = "ERROR",
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
}
export declare enum SyncStatus {
    PENDING = "PENDING",
    RUNNING = "RUNNING",
    SUCCESS = "SUCCESS",
    FAILED = "FAILED"
}
export declare enum RecommendationType {
    IDLE_RESOURCE = "IDLE_RESOURCE",
    RIGHTSIZING = "RIGHTSIZING",
    RESERVED_INSTANCE = "RESERVED_INSTANCE",
    SPOT_INSTANCE = "SPOT_INSTANCE",
    STORAGE_OPTIMIZATION = "STORAGE_OPTIMIZATION",
    NETWORK_OPTIMIZATION = "NETWORK_OPTIMIZATION"
}
export declare enum RecommendationStatus {
    OPEN = "OPEN",
    IN_PROGRESS = "IN_PROGRESS",
    APPLIED = "APPLIED",
    DISMISSED = "DISMISSED"
}
export declare enum BudgetPeriod {
    DAILY = "DAILY",
    WEEKLY = "WEEKLY",
    MONTHLY = "MONTHLY",
    QUARTERLY = "QUARTERLY",
    ANNUAL = "ANNUAL"
}
export declare enum AlertThresholdType {
    PERCENTAGE = "PERCENTAGE",
    ABSOLUTE = "ABSOLUTE"
}
export declare enum SubscriptionStatus {
    TRIALING = "TRIALING",
    ACTIVE = "ACTIVE",
    PAST_DUE = "PAST_DUE",
    CANCELED = "CANCELED",
    UNPAID = "UNPAID"
}
export declare enum PlanTier {
    STARTER = "STARTER",
    PROFESSIONAL = "PROFESSIONAL",
    ENTERPRISE = "ENTERPRISE"
}
export declare enum ExportFormat {
    CSV = "CSV",
    PDF = "PDF",
    XLSX = "XLSX"
}
export declare enum AnomalySeverity {
    LOW = "LOW",
    MEDIUM = "MEDIUM",
    HIGH = "HIGH",
    CRITICAL = "CRITICAL"
}
export declare enum CloudActionType {
    STOP_EC2_INSTANCE = "STOP_EC2_INSTANCE",
    RELEASE_ELASTIC_IP = "RELEASE_ELASTIC_IP",
    STOP_GCP_COMPUTE = "STOP_GCP_COMPUTE",
    DELETE_EBS_VOLUME = "DELETE_EBS_VOLUME",
    DELETE_GCS_DISK = "DELETE_GCS_DISK",
    STOP_AZURE_VM = "STOP_AZURE_VM",
    STOP_DO_DROPLET = "STOP_DO_DROPLET",
    DELETE_S3_BUCKET = "DELETE_S3_BUCKET",
    DOWNSIZE_RDS_INSTANCE = "DOWNSIZE_RDS_INSTANCE"
}
export declare enum CloudActionStatus {
    PENDING = "PENDING",
    APPROVED = "APPROVED",
    IGNORED = "IGNORED",
    SNOOZED = "SNOOZED",
    EXECUTING = "EXECUTING",
    EXECUTED = "EXECUTED",
    FAILED = "FAILED"
}
export declare enum NotificationType {
    CLOUD_ACTION_PENDING = "CLOUD_ACTION_PENDING",
    CLOUD_ACTION_EXECUTED = "CLOUD_ACTION_EXECUTED",
    CLOUD_ACTION_FAILED = "CLOUD_ACTION_FAILED",
    ANOMALY_DETECTED = "ANOMALY_DETECTED",
    BUDGET_BREACHED = "BUDGET_BREACHED"
}
