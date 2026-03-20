-- Add invite_code to organizations for shareable invite links
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS invite_code VARCHAR(32) UNIQUE;
