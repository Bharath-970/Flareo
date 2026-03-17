-- ============================================================
-- Flareo — Row Level Security Policies
-- Run this migration against Supabase after applying the
-- Prisma schema (which creates the tables).
-- ============================================================

-- Enable RLS on all tenant-scoped tables
ALTER TABLE "Organization"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganizationMember"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CloudAccount"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CostRecord"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DailyCostSummary"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncJob"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CostAnomaly"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Recommendation"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Budget"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlertRule"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Alert"                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Report"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subscription"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog"              ENABLE ROW LEVEL SECURITY;

-- User table: users can only see their own row
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_self_only"
  ON "User"
  FOR ALL
  USING (id = auth.uid()::text);

-- RefreshToken: users see only their own tokens
ALTER TABLE "RefreshToken" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "refresh_tokens_self_only"
  ON "RefreshToken"
  FOR ALL
  USING ("userId" = auth.uid()::text);

-- ============================================================
-- Helper function: get the current user's org IDs
-- ============================================================
CREATE OR REPLACE FUNCTION get_my_org_ids()
RETURNS TEXT[] AS $$
  SELECT ARRAY(
    SELECT "organizationId"
    FROM "OrganizationMember"
    WHERE "userId" = auth.uid()::text
  );
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- ============================================================
-- Organization: only members can see their org
-- ============================================================
CREATE POLICY "org_members_see_org"
  ON "Organization"
  FOR SELECT
  USING (id = ANY(get_my_org_ids()));

CREATE POLICY "org_admin_update"
  ON "Organization"
  FOR UPDATE
  USING (id = ANY(get_my_org_ids()));

-- ============================================================
-- OrganizationMember: members of the same org
-- ============================================================
CREATE POLICY "org_member_see_members"
  ON "OrganizationMember"
  FOR SELECT
  USING ("organizationId" = ANY(get_my_org_ids()));

CREATE POLICY "org_admin_manage_members"
  ON "OrganizationMember"
  FOR ALL
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- CloudAccount: org-scoped
-- ============================================================
CREATE POLICY "cloud_account_org_scoped"
  ON "CloudAccount"
  FOR ALL
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- CostRecord: via cloud account → org
-- ============================================================
CREATE POLICY "cost_record_org_scoped"
  ON "CostRecord"
  FOR ALL
  USING (
    "cloudAccountId" IN (
      SELECT id FROM "CloudAccount"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- DailyCostSummary: via cloud account → org
-- ============================================================
CREATE POLICY "daily_summary_org_scoped"
  ON "DailyCostSummary"
  FOR ALL
  USING (
    "cloudAccountId" IN (
      SELECT id FROM "CloudAccount"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- SyncJob: via cloud account → org
-- ============================================================
CREATE POLICY "sync_job_org_scoped"
  ON "SyncJob"
  FOR ALL
  USING (
    "cloudAccountId" IN (
      SELECT id FROM "CloudAccount"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- CostAnomaly: via cloud account → org
-- ============================================================
CREATE POLICY "anomaly_org_scoped"
  ON "CostAnomaly"
  FOR ALL
  USING (
    "cloudAccountId" IN (
      SELECT id FROM "CloudAccount"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- Recommendation: via cloud account → org
-- ============================================================
CREATE POLICY "recommendation_org_scoped"
  ON "Recommendation"
  FOR ALL
  USING (
    "cloudAccountId" IN (
      SELECT id FROM "CloudAccount"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- Budget: org-scoped
-- ============================================================
CREATE POLICY "budget_org_scoped"
  ON "Budget"
  FOR ALL
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- AlertRule: via budget → org
-- ============================================================
CREATE POLICY "alert_rule_org_scoped"
  ON "AlertRule"
  FOR ALL
  USING (
    "budgetId" IN (
      SELECT id FROM "Budget"
      WHERE "organizationId" = ANY(get_my_org_ids())
    )
  );

-- ============================================================
-- Alert: org-scoped
-- ============================================================
CREATE POLICY "alert_org_scoped"
  ON "Alert"
  FOR ALL
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- Report: org-scoped
-- ============================================================
CREATE POLICY "report_org_scoped"
  ON "Report"
  FOR ALL
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- Subscription: org-scoped
-- ============================================================
CREATE POLICY "subscription_org_scoped"
  ON "Subscription"
  FOR SELECT
  USING ("organizationId" = ANY(get_my_org_ids()));

-- ============================================================
-- AuditLog: org-scoped, read-only for all members
-- (writes happen via service role key only)
-- ============================================================
CREATE POLICY "audit_log_org_scoped_read"
  ON "AuditLog"
  FOR SELECT
  USING ("organizationId" = ANY(get_my_org_ids()));

-- Prevent direct inserts from client (only service role)
CREATE POLICY "audit_log_service_role_write"
  ON "AuditLog"
  FOR INSERT
  WITH CHECK (false); -- blocked for anon/authenticated; service role bypasses RLS
