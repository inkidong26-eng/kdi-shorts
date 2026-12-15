// 회원 기능: 가입 정보·월 사용 횟수·추가 승인·추가 요청·탈퇴·관리자 조회
// 영상·사진은 서버에 저장하지 않음. 여기에는 이름·이메일·횟수 기록만 있음.
import { db } from './db';

export const FREE_PER_MONTH = Number(process.env.FREE_PER_MONTH) || 3;
export const REDO_MIN = 30; // 같은 작업은 30분 안에 다시 만들어도 횟수를 더 쓰지 않음
export const KEEP_DAYS = 365; // 사용 기록 보관 기간
export const MAX_PER_MONTH = Number(process.env.MAX_PER_MONTH) || 12; // 승인을 더해도 한 사람 한 달 최대 횟수
export const REQ_PER_MONTH = 3; // 한 사람이 한 달에 보낼 수 있는 추가 요청 수
export const ADMIN_MAIL_PER_DAY = 20; // 관리자에게 가는 요청 알림 메일 하루 최대

// 요청 메모: 30자, 링크·전화번호·메일 주소는 지움 (개인정보가 쌓이지 않게)
export function cleanNote(s) {
  return String(s || '').replace(/(https?|www)\S*/gi, '').replace(/\S+@\S+/g, '').replace(/\d[\d\s-]{6,}\d/g, '')
    .replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
}

export { APP_SCHEMA } from './member.schema.mjs';

// 한국 시간 기준 'YYYY-MM' (매달 1일 0시에 다시 3회)
export function monthKST(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 7);
}

export async function getProfile(userId) {
  const r = await db().query('select name, contact_email, class_code, status, created_at from kdi_profile where user_id = $1', [userId]);
  return r.rows[0] || null;
}

export async function saveProfile(userId, { name, contactEmail, classCode }) {
  await db().query(
    `insert into kdi_profile (user_id, name, contact_email, class_code, consent_at)
     values ($1, $2, $3, $4, now())
     on conflict (user_id) do update set name = excluded.name,
       contact_email = coalesce(excluded.contact_email, kdi_profile.contact_email),
       class_code = coalesce(excluded.class_code, kdi_profile.class_code)`,
    [userId, name, contactEmail || null, classCode || null],
  );
}

async function quotaWith(q, userId, month) {
  const r = await q.query(
    `select
       (select count(*) from kdi_usage where user_id = $1 and month = $2)::int as used,
       (select coalesce(sum(extra), 0) from kdi_grant where user_id = $1 and month = $2)::int as extra,
       (select count(*) from kdi_request where user_id = $1 and month = $2 and status = 'pending')::int as pending`,
    [userId, month],
  );
  const { used, extra, pending } = r.rows[0];
  const limit = FREE_PER_MONTH + extra;
  return { month, used, limit, remaining: Math.max(0, limit - used), pending: pending > 0, max: MAX_PER_MONTH };
}

export function quota(userId, month = monthKST()) {
  return quotaWith(db(), userId, month);
}

// 영상 만들기 시작: 1회 차감. 같은 작업(jobId)을 30분 안에 다시 만들면 차감하지 않음
export async function startJob(userId, jobId) {
  const month = monthKST();
  const c = await db().connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(hashtext($1))', [userId]); // 두 번 눌러도 한 번만 차감
    if (jobId && /^[0-9a-f-]{36}$/i.test(jobId)) {
      const same = await c.query(
        `select 1 from kdi_usage where user_id = $1 and job_id = $2 and created_at > now() - ($3 || ' minutes')::interval limit 1`,
        [userId, jobId, String(REDO_MIN)],
      );
      if (same.rowCount) {
        const q = await quotaWith(c, userId, month);
        await c.query('commit');
        return { ok: true, jobId, charged: false, ...q };
      }
    }
    const q = await quotaWith(c, userId, month);
    if (q.remaining <= 0) { await c.query('commit'); return { ok: false, needMore: true, ...q }; }
    const ins = await c.query('insert into kdi_usage (user_id, month, job_id) values ($1, $2, gen_random_uuid()) returning job_id', [userId, month]);
    await c.query('commit');
    return { ok: true, jobId: ins.rows[0].job_id, charged: true, ...q, used: q.used + 1, remaining: q.remaining - 1 };
  } catch (e) {
    try { await c.query('rollback'); } catch { /* 무시 */ }
    throw e;
  } finally { c.release(); }
}

// 추가 횟수 요청: 대기 중 1건만 · 한 달 3번까지 · 이미 월 최대면 요청 안 받음
export async function requestMore(userId, note) {
  const month = monthKST();
  const c = await db().connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(hashtext($1))', [userId + ':req']);
    const q = await quotaWith(c, userId, month);
    if (q.pending) { await c.query('commit'); return { ok: true, created: false, why: 'pending' }; }
    if (q.limit >= MAX_PER_MONTH) { await c.query('commit'); return { ok: false, why: 'cap' }; }
    const n = (await c.query('select count(*)::int n from kdi_request where user_id = $1 and month = $2', [userId, month])).rows[0].n;
    if (n >= REQ_PER_MONTH) { await c.query('commit'); return { ok: false, why: 'many' }; }
    const r = await c.query('insert into kdi_request (user_id, month, note) values ($1, $2, $3) returning id', [userId, month, cleanNote(note) || null]);
    const today = (await c.query(`select count(*)::int n from kdi_request where created_at > date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'`)).rows[0].n;
    await c.query('commit');
    return { ok: true, created: true, id: r.rows[0].id, mailAdmin: today <= ADMIN_MAIL_PER_DAY, today };
  } catch (e) { try { await c.query('rollback'); } catch { /* 무시 */ } throw e; } finally { c.release(); }
}

// 알림 메일 받을 주소 (카카오 임시 주소는 빼고 연락용 메일 우선)
export async function mailOf(userId) {
  const r = await db().query('select u.email, p.contact_email, p.name, p.class_code from "user" u left join kdi_profile p on p.user_id = u.id where u.id = $1', [userId]);
  const x = r.rows[0]; if (!x) return null;
  const email = x.contact_email || (/@users\.kakao\.local$/.test(x.email) ? '' : x.email);
  return { email, name: x.name || '', classCode: x.class_code || '' };
}

export async function pendingCount() {
  const r = await db().query("select count(*)::int n from kdi_request where status = 'pending' and month = $1", [monthKST()]);
  return r.rows[0].n;
}

// 회원 탈퇴: 사용 기록은 누구인지 모르게(user_id 비움) 남기고, 이름·이메일·로그인 정보는 즉시 삭제
export async function withdraw(userId) {
  const c = await db().connect();
  try {
    await c.query('begin');
    await c.query('update kdi_usage set user_id = null where user_id = $1', [userId]);
    await c.query('delete from "user" where id = $1', [userId]);
    await c.query('commit');
  } catch (e) {
    try { await c.query('rollback'); } catch { /* 무시 */ }
    throw e;
  } finally { c.release(); }
}

// 1년 지난 사용 기록 지우기 (관리자 화면을 열 때마다 조용히 실행)
export async function cleanupOld() {
  await db().query(`delete from kdi_usage where created_at < now() - ($1 || ' days')::interval`, [String(KEEP_DAYS)]);
}

// ===== 관리자 =====
export async function adminList({ q = '', limit = 200 } = {}) {
  const month = monthKST();
  const like = '%' + String(q).trim().slice(0, 40) + '%';
  const users = await db().query(
    `select u.id, u.email, u."emailVerified" as verified, u."createdAt" as joined,
       p.name, p.contact_email, p.class_code, p.status,
       (select string_agg(a."providerId", ',') from account a where a."userId" = u.id) as providers,
       (select count(*) from kdi_usage g where g.user_id = u.id and g.month = $1)::int as used,
       (select coalesce(sum(extra), 0) from kdi_grant k where k.user_id = u.id and k.month = $1)::int as extra
     from "user" u left join kdi_profile p on p.user_id = u.id
     where ($2 = '%%' or p.name ilike $2 or u.email ilike $2 or p.contact_email ilike $2 or p.class_code ilike $2)
     order by u."createdAt" desc limit $3`,
    [month, like, limit],
  );
  const reqs = await db().query(
    `select r.id, r.user_id, r.created_at, r.note, p.name, p.class_code, coalesce(p.contact_email, u.email) as email,
       (select count(*) from kdi_usage g where g.user_id = r.user_id and g.month = r.month)::int as used,
       (select coalesce(sum(extra), 0) from kdi_grant k where k.user_id = r.user_id and k.month = r.month)::int as extra
     from kdi_request r join "user" u on u.id = r.user_id left join kdi_profile p on p.user_id = r.user_id
     where r.status = 'pending' and r.month = $1 order by r.created_at asc limit 100`, [month],
  );
  // 수업별 모아 보기 (가입 때 적은 수업 코드)
  const classes = await db().query(
    `select p.class_code, count(*)::int as n,
       sum((select count(*) from kdi_usage g where g.user_id = p.user_id and g.month = $1))::int as used
     from kdi_profile p where p.class_code is not null and p.class_code <> '' group by p.class_code order by max(p.created_at) desc limit 50`,
    [month],
  );
  return {
    month,
    free: FREE_PER_MONTH,
    max: MAX_PER_MONTH,
    classes: classes.rows,
    users: users.rows.map((x) => ({ ...x, email: /@users\.kakao\.local$/.test(x.email) ? x.contact_email || '(카카오·이메일 없음)' : x.email, limit: FREE_PER_MONTH + x.extra })),
    requests: reqs.rows.map((x) => ({ ...x, limit: FREE_PER_MONTH + x.extra })),
  };
}

// 추가 승인: 월 최대(MAX_PER_MONTH)를 넘지 않게 줄여서 줌. 돌려줌: 실제로 준 횟수(0이면 이미 최대)
export async function adminGrant(userId, n, by) {
  const want = Math.max(1, Math.min(50, Math.round(Number(n) || 0)));
  const month = monthKST();
  const q = await quota(userId, month);
  const extra = Math.min(want, Math.max(0, MAX_PER_MONTH - q.limit));
  if (extra > 0) await db().query('insert into kdi_grant (user_id, month, extra, granted_by) values ($1, $2, $3, $4)', [userId, month, extra, by]);
  await db().query(`update kdi_request set status = 'approved', handled_by = $2, handled_at = now() where user_id = $1 and month = $3 and status = 'pending'`, [userId, by, month]);
  return { given: extra, limit: q.limit + extra, used: q.used };
}

// 수업 수강생 모두에게 이번 달 +n회 (정지된 회원은 빼고). 돌려줌: 받은 사람 수
export async function adminGrantClass(classCode, n, by) {
  const code = String(classCode || '').trim().toUpperCase().slice(0, 20);
  if (!code) return 0;
  const extra = Math.max(1, Math.min(50, Math.round(Number(n) || 0)));
  const month = monthKST();
  const r = await db().query(
    `insert into kdi_grant (user_id, month, extra, granted_by)
     select p.user_id, $2, least($3, $5 - $6 - coalesce((select sum(k.extra) from kdi_grant k where k.user_id = p.user_id and k.month = $2), 0))::int, $4
     from kdi_profile p where p.class_code = $1 and p.status <> 'suspended'
       and $5 - $6 - coalesce((select sum(k.extra) from kdi_grant k where k.user_id = p.user_id and k.month = $2), 0) > 0`,
    [code, month, extra, by, MAX_PER_MONTH, FREE_PER_MONTH],
  );
  await db().query(
    `update kdi_request set status = 'approved', handled_by = $3, handled_at = now()
     where month = $2 and status = 'pending' and user_id in (select user_id from kdi_profile where class_code = $1)`,
    [code, month, by],
  );
  return r.rowCount || 0;
}

export async function adminReject(requestId, by) {
  const r = await db().query(`update kdi_request set status = 'rejected', handled_by = $2, handled_at = now() where id = $1 and status = 'pending' returning user_id`, [requestId, by]);
  return r.rows[0] ? r.rows[0].user_id : null;
}

export async function adminStatus(userId, status) {
  const s = status === 'suspended' ? 'suspended' : 'active';
  await db().query('update kdi_profile set status = $2 where user_id = $1', [userId, s]);
  if (s === 'suspended') await db().query('delete from session where "userId" = $1', [userId]); // 바로 로그아웃
}
