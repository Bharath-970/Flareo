-- Migration: Add OAuth / IAM Role connection support to cloud_accounts

ALTER TABLE "cloud_accounts" ADD COLUMN IF NOT EXISTS "connection_type" TEXT NOT NULL DEFAULT 'keys';
ALTER TABLE "cloud_accounts" ADD COLUMN IF NOT EXISTS "external_id" TEXT;
ALTER TABLE "cloud_accounts" ADD COLUMN IF NOT EXISTS "token_expires_at" TIMESTAMP(3);
