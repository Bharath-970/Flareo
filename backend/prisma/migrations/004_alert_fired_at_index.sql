-- Add composite index on alerts(organization_id, fired_at DESC)
-- Optimises ORDER BY firedAt DESC queries on the alerts list endpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "alerts_organization_id_fired_at_idx"
  ON "alerts" ("organization_id", "fired_at" DESC);
