-- Owner decision 2026-12-10: staff sign in with e-mail and password only.
-- Two-step verification is off for every account: authenticator secrets and
-- recovery codes are deleted, nobody is asked to enrol, and sessions that
-- were waiting for a code count as signed in (the password was checked).
-- The columns stay (unused) so older releases still run after a rollback.
UPDATE "admin_users" SET "totp_enabled" = false, "totp_secret_enc" = NULL, "recovery_codes_hash" = NULL, "last_totp_step" = NULL, "mfa_required" = false;--> statement-breakpoint
UPDATE "sessions" SET "mfa_passed" = true WHERE "mfa_passed" = false;
