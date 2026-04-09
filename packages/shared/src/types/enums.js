"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationType = exports.CloudActionStatus = exports.CloudActionType = exports.AnomalySeverity = exports.ExportFormat = exports.PlanTier = exports.SubscriptionStatus = exports.AlertThresholdType = exports.BudgetPeriod = exports.RecommendationStatus = exports.RecommendationType = exports.SyncStatus = exports.AccountStatus = exports.CloudProvider = exports.Role = void 0;
var Role;
(function (Role) {
    Role["ADMIN"] = "ADMIN";
    Role["FINANCE"] = "FINANCE";
    Role["ENGINEER"] = "ENGINEER";
    Role["VIEWER"] = "VIEWER";
})(Role || (exports.Role = Role = {}));
var CloudProvider;
(function (CloudProvider) {
    CloudProvider["AWS"] = "AWS";
    CloudProvider["GCP"] = "GCP";
    CloudProvider["AZURE"] = "AZURE";
    CloudProvider["DIGITALOCEAN"] = "DIGITALOCEAN";
})(CloudProvider || (exports.CloudProvider = CloudProvider = {}));
var AccountStatus;
(function (AccountStatus) {
    AccountStatus["ACTIVE"] = "ACTIVE";
    AccountStatus["INACTIVE"] = "INACTIVE";
    AccountStatus["ERROR"] = "ERROR";
    AccountStatus["PENDING_VERIFICATION"] = "PENDING_VERIFICATION";
})(AccountStatus || (exports.AccountStatus = AccountStatus = {}));
var SyncStatus;
(function (SyncStatus) {
    SyncStatus["PENDING"] = "PENDING";
    SyncStatus["RUNNING"] = "RUNNING";
    SyncStatus["SUCCESS"] = "SUCCESS";
    SyncStatus["FAILED"] = "FAILED";
})(SyncStatus || (exports.SyncStatus = SyncStatus = {}));
var RecommendationType;
(function (RecommendationType) {
    RecommendationType["IDLE_RESOURCE"] = "IDLE_RESOURCE";
    RecommendationType["RIGHTSIZING"] = "RIGHTSIZING";
    RecommendationType["RESERVED_INSTANCE"] = "RESERVED_INSTANCE";
    RecommendationType["SPOT_INSTANCE"] = "SPOT_INSTANCE";
    RecommendationType["STORAGE_OPTIMIZATION"] = "STORAGE_OPTIMIZATION";
    RecommendationType["NETWORK_OPTIMIZATION"] = "NETWORK_OPTIMIZATION";
})(RecommendationType || (exports.RecommendationType = RecommendationType = {}));
var RecommendationStatus;
(function (RecommendationStatus) {
    RecommendationStatus["OPEN"] = "OPEN";
    RecommendationStatus["IN_PROGRESS"] = "IN_PROGRESS";
    RecommendationStatus["APPLIED"] = "APPLIED";
    RecommendationStatus["DISMISSED"] = "DISMISSED";
})(RecommendationStatus || (exports.RecommendationStatus = RecommendationStatus = {}));
var BudgetPeriod;
(function (BudgetPeriod) {
    BudgetPeriod["DAILY"] = "DAILY";
    BudgetPeriod["WEEKLY"] = "WEEKLY";
    BudgetPeriod["MONTHLY"] = "MONTHLY";
    BudgetPeriod["QUARTERLY"] = "QUARTERLY";
    BudgetPeriod["ANNUAL"] = "ANNUAL";
})(BudgetPeriod || (exports.BudgetPeriod = BudgetPeriod = {}));
var AlertThresholdType;
(function (AlertThresholdType) {
    AlertThresholdType["PERCENTAGE"] = "PERCENTAGE";
    AlertThresholdType["ABSOLUTE"] = "ABSOLUTE";
})(AlertThresholdType || (exports.AlertThresholdType = AlertThresholdType = {}));
var SubscriptionStatus;
(function (SubscriptionStatus) {
    SubscriptionStatus["TRIALING"] = "TRIALING";
    SubscriptionStatus["ACTIVE"] = "ACTIVE";
    SubscriptionStatus["PAST_DUE"] = "PAST_DUE";
    SubscriptionStatus["CANCELED"] = "CANCELED";
    SubscriptionStatus["UNPAID"] = "UNPAID";
})(SubscriptionStatus || (exports.SubscriptionStatus = SubscriptionStatus = {}));
var PlanTier;
(function (PlanTier) {
    PlanTier["STARTER"] = "STARTER";
    PlanTier["PROFESSIONAL"] = "PROFESSIONAL";
    PlanTier["ENTERPRISE"] = "ENTERPRISE";
})(PlanTier || (exports.PlanTier = PlanTier = {}));
var ExportFormat;
(function (ExportFormat) {
    ExportFormat["CSV"] = "CSV";
    ExportFormat["PDF"] = "PDF";
    ExportFormat["XLSX"] = "XLSX";
})(ExportFormat || (exports.ExportFormat = ExportFormat = {}));
var AnomalySeverity;
(function (AnomalySeverity) {
    AnomalySeverity["LOW"] = "LOW";
    AnomalySeverity["MEDIUM"] = "MEDIUM";
    AnomalySeverity["HIGH"] = "HIGH";
    AnomalySeverity["CRITICAL"] = "CRITICAL";
})(AnomalySeverity || (exports.AnomalySeverity = AnomalySeverity = {}));
var CloudActionType;
(function (CloudActionType) {
    CloudActionType["STOP_EC2_INSTANCE"] = "STOP_EC2_INSTANCE";
    CloudActionType["RELEASE_ELASTIC_IP"] = "RELEASE_ELASTIC_IP";
    CloudActionType["DELETE_EBS_VOLUME"] = "DELETE_EBS_VOLUME";
    CloudActionType["DELETE_S3_BUCKET"] = "DELETE_S3_BUCKET";
    CloudActionType["DOWNSIZE_RDS_INSTANCE"] = "DOWNSIZE_RDS_INSTANCE";
    CloudActionType["STOP_GCP_COMPUTE"] = "STOP_GCP_COMPUTE";
    CloudActionType["DELETE_GCS_DISK"] = "DELETE_GCS_DISK";
    CloudActionType["RELEASE_GCP_STATIC_IP"] = "RELEASE_GCP_STATIC_IP";
    CloudActionType["DELETE_GCP_SNAPSHOT"] = "DELETE_GCP_SNAPSHOT";
    CloudActionType["STOP_AZURE_VM"] = "STOP_AZURE_VM";
    CloudActionType["DELETE_AZURE_DISK"] = "DELETE_AZURE_DISK";
    CloudActionType["RESIZE_AZURE_VM"] = "RESIZE_AZURE_VM";
    CloudActionType["STOP_DO_DROPLET"] = "STOP_DO_DROPLET";
    CloudActionType["DELETE_DO_VOLUME"] = "DELETE_DO_VOLUME";
    CloudActionType["RESIZE_DO_DROPLET"] = "RESIZE_DO_DROPLET";
})(CloudActionType || (exports.CloudActionType = CloudActionType = {}));
var CloudActionStatus;
(function (CloudActionStatus) {
    CloudActionStatus["PENDING"] = "PENDING";
    CloudActionStatus["APPROVED"] = "APPROVED";
    CloudActionStatus["IGNORED"] = "IGNORED";
    CloudActionStatus["SNOOZED"] = "SNOOZED";
    CloudActionStatus["EXECUTING"] = "EXECUTING";
    CloudActionStatus["EXECUTED"] = "EXECUTED";
    CloudActionStatus["FAILED"] = "FAILED";
})(CloudActionStatus || (exports.CloudActionStatus = CloudActionStatus = {}));
var NotificationType;
(function (NotificationType) {
    NotificationType["CLOUD_ACTION_PENDING"] = "CLOUD_ACTION_PENDING";
    NotificationType["CLOUD_ACTION_EXECUTED"] = "CLOUD_ACTION_EXECUTED";
    NotificationType["CLOUD_ACTION_FAILED"] = "CLOUD_ACTION_FAILED";
    NotificationType["ANOMALY_DETECTED"] = "ANOMALY_DETECTED";
    NotificationType["BUDGET_BREACHED"] = "BUDGET_BREACHED";
})(NotificationType || (exports.NotificationType = NotificationType = {}));
//# sourceMappingURL=enums.js.map