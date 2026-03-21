-- Migration 004: Trust Layer + Autopilot Safety Rails
-- Adds confidence scoring, severity, rollback, autopilot fields, protected resources

-- ── CloudAction: Trust Layer fields ─────────────────────────────────────────
ALTER TABLE cloud_actions
  ADD COLUMN IF NOT EXISTS reason               TEXT,
  ADD COLUMN IF NOT EXISTS evidence             JSONB,
  ADD COLUMN IF NOT EXISTS confidence_score     INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS verdict              TEXT,
  ADD COLUMN IF NOT EXISTS severity             TEXT NOT NULL DEFAULT 'LOW',
  ADD COLUMN IF NOT EXISTS simulation_result    JSONB,
  ADD COLUMN IF NOT EXISTS scheduled_execute_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS rollback_available   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rollback_expires_at  TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS rolled_back_at       TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS rolled_back_by       UUID;

CREATE INDEX IF NOT EXISTS cloud_actions_scheduled_execute_at_idx ON cloud_actions (scheduled_execute_at);

-- ── Organization: Autopilot fields ──────────────────────────────────────────
ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS auto_approve_mode                TEXT NOT NULL DEFAULT 'DISABLED',
  ADD COLUMN IF NOT EXISTS autopilot_paused_at              TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS autopilot_first_action_confirmed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS autopilot_daily_limit            INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS executed_actions_count           INT NOT NULL DEFAULT 0;

-- ── Protected Resources table ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS protected_resources (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  resource_id     TEXT NOT NULL,
  cloud_provider  TEXT NOT NULL,
  label           TEXT,
  protected_by    UUID NOT NULL,
  protected_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, resource_id)
);

CREATE INDEX IF NOT EXISTS protected_resources_org_idx ON protected_resources (organization_id);
