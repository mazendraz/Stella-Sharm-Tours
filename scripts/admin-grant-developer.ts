import { connectDatabase } from '../packages/db/src/index';

const email = process.argv[2]?.trim().toLowerCase();
const connectionString = process.env.MIGRATION_DATABASE_URL;
if (!email || !connectionString)
  throw new Error(
    'Usage: set MIGRATION_DATABASE_URL and pass the account email',
  );

const { pool } = connectDatabase(connectionString);
try {
  const result = await pool.query(
    `with promoted as (
       update admin_users set role = 'developer'
       where email = $1 and disabled_at is null and role not in ('owner', 'developer')
       returning id
     ), revoked as (
       delete from sessions where user_id in (select id from promoted)
     )
     select id from promoted`,
    [email],
  );
  if (result.rowCount !== 1)
    throw new Error('Expected an active manager, editor or sales account');
  console.log('Developer access granted.');
} finally {
  await pool.end();
}
