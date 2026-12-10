ALTER TABLE "admin_users" ADD COLUMN "totp_secret_enc" "bytea";--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "totp_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "mfa_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "recovery_codes_hash" text[];--> statement-breakpoint
ALTER TABLE "admin_users" ADD COLUMN "last_totp_step" bigint;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "mfa_passed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Audit 2026-12: two-step verification is mandatory again for owner, manager
-- and developer (auth.ts `mandatory`). Sessions of other roles stay valid;
-- sessions of those roles end, so their next sign-in enrols an authenticator.
UPDATE "sessions" SET "mfa_passed" = true
WHERE "user_id" IN (SELECT "id" FROM "admin_users" WHERE "role" NOT IN ('owner', 'manager', 'developer'));--> statement-breakpoint
DELETE FROM "sessions"
WHERE "user_id" IN (SELECT "id" FROM "admin_users" WHERE "role" IN ('owner', 'manager', 'developer'));
