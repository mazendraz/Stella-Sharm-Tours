import { connectDatabase } from '../packages/db/src/index';

/**
 * Last-resort recovery when a staff member has lost both the authenticator
 * phone and the recovery codes (audit 2026-12 SEC-01). Run on the server only,
 * with the migration database credential:
 *
 *   docker compose ... run --rm --no-deps migrate \
 *     node --import tsx scripts/admin-reset-2fa.ts <email>
 *
 * It removes the account's authenticator secret and recovery codes and ends
 * all its sessions. The password is unchanged; at the next sign-in an owner,
 * manager or developer must enrol a new authenticator before using the admin.
 * The reset is written to the audit log.
 */
const email = process.argv[2]?.trim().toLowerCase();
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!email || !connectionString)
  throw new Error(
    'Usage: set MIGRATION_DATABASE_URL and pass the account email',
  );

const { pool } = connectDatabase(connectionString);
try {
  const result = await pool.query(
    `with reset as (
       update admin_users
          set totp_secret_enc = null, totp_enabled = false,
              recovery_codes_hash = null, last_totp_step = null
        where email = $1 and disabled_at is null
       returning id
     ), revoked as (
       delete from sessions where user_id in (select id from reset)
     ), logged as (
       insert into audit_log (user_id, action, entity, entity_id, after)
       select null, 'mfa.reset_by_operator', 'admin_user', id::text,
              jsonb_build_object('via', 'server command')
         from reset
     )
     select id from reset`,
    [email],
  );
  if (result.rowCount !== 1) throw new Error('Expected one active account');
  console.log(
    'Two-step verification reset. The next sign-in enrols a new authenticator.',
  );
} finally {
  await pool.end();
}
