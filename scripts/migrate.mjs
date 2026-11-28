// DB 표 만들기: node scripts/migrate.mjs            → DATABASE_URL 에 바로 적용
//               node scripts/migrate.mjs --sql out.sql → 적용하지 않고 SQL만 파일로 저장(Neon 콘솔용)
import pg from 'pg';
import fs from 'node:fs';
import { getMigrations } from 'better-auth/db/migration';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL 이 없어요'); process.exit(1); }
const pool = new pg.Pool({ connectionString: url });
const opts = { database: pool, secret: 'x'.repeat(32), emailAndPassword: { enabled: true }, socialProviders: { google: { clientId: 'x', clientSecret: 'x' } } };
const appSchema = (await import('../lib/member.schema.mjs')).APP_SCHEMA;

const m = await getMigrations(opts);
const authSql = await m.compileMigrations();
const all = authSql + '\n' + appSchema.map((s) => s + ';').join('\n') + '\n';
const i = process.argv.indexOf('--sql');
if (i > 0) { fs.writeFileSync(process.argv[i + 1], all); console.log('SQL 저장:', process.argv[i + 1]); }
else {
  await m.runMigrations();
  for (const s of appSchema) await pool.query(s);
  console.log('적용 완료');
}
await pool.end();
