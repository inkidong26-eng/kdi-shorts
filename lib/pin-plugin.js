// 숫자 6자리 로그인 (Better Auth 플러그인) — 메일 인증번호로 처음 로그인한 뒤 정해 두고, 다음부터 메일(자동 채움)+숫자 6자리
// 안전: 숫자는 scrypt로 되돌릴 수 없게 저장 · 5번 틀리면 잠김(메일로 로그인해서 새로 정해야 풀림) · 쉬운 숫자 막기 · 1분 5번 제한
import crypto from 'node:crypto';
import { createAuthEndpoint, sessionMiddleware, APIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { db } from './db';
import { weakPin } from './pin-rules';
export { weakPin };

const MAX_FAILS = 5;
const N = 16384, KEYLEN = 32;

const scrypt = (pin, salt) => new Promise((res, rej) => crypto.scrypt(pin, salt, KEYLEN, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));
async function hashPin(pin) { const salt = crypto.randomBytes(16); const k = await scrypt(pin, salt); return `s1$${salt.toString('base64')}$${k.toString('base64')}`; }
async function verifyPin(pin, stored) {
  const [v, s, h] = String(stored || '').split('$'); if (v !== 's1' || !s || !h) return false;
  const k = await scrypt(pin, Buffer.from(s, 'base64')); const want = Buffer.from(h, 'base64');
  return want.length === k.length && crypto.timingSafeEqual(want, k);
}
const DUMMY = 's1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const err = (status, code, message, extra) => { throw new APIError(status, { code, message, ...(extra || {}) }); };

export async function pinStatus(userId) {
  const r = await db().query('select fails from kdi_pin where user_id = $1', [userId]);
  if (!r.rowCount) return { has: false, locked: false };
  return { has: true, locked: r.rows[0].fails >= MAX_FAILS };
}

export const pinPlugin = () => ({
  id: 'kdi-pin',
  endpoints: {
    // 숫자 정하기·바꾸기 (로그인한 사람만)
    pinSet: createAuthEndpoint('/pin/set', { method: 'POST', use: [sessionMiddleware] }, async (ctx) => {
      const pin = String(ctx.body?.pin || '');
      const w = weakPin(pin); if (w) err('BAD_REQUEST', 'WEAK_PIN', w);
      const hash = await hashPin(pin);
      await db().query(
        `insert into kdi_pin (user_id, hash, fails, updated_at) values ($1, $2, 0, now())
         on conflict (user_id) do update set hash = excluded.hash, fails = 0, updated_at = now()`,
        [ctx.context.session.user.id, hash],
      );
      return ctx.json({ ok: true });
    }),
    // 숫자 로그인 끄기
    pinRemove: createAuthEndpoint('/pin/remove', { method: 'POST', use: [sessionMiddleware] }, async (ctx) => {
      await db().query('delete from kdi_pin where user_id = $1', [ctx.context.session.user.id]);
      return ctx.json({ ok: true });
    }),
    // 메일 + 숫자 6자리로 로그인
    pinSignIn: createAuthEndpoint('/pin/sign-in', { method: 'POST' }, async (ctx) => {
      const email = String(ctx.body?.email || '').trim().toLowerCase();
      const pin = String(ctx.body?.pin || '');
      if (!email || !/^\d{6}$/.test(pin)) err('BAD_REQUEST', 'BAD_INPUT', '메일 주소와 숫자 6자리를 넣어 주세요.');
      const found = await ctx.context.internalAdapter.findUserByEmail(email);
      const user = found && found.user;
      const row = user ? (await db().query('select hash, fails from kdi_pin where user_id = $1', [user.id])).rows[0] : null;
      if (!user || !row) { await verifyPin(pin, DUMMY); err('UNAUTHORIZED', 'NO_PIN', '이 메일은 숫자 로그인이 아직 없어요. 메일 인증번호로 로그인해 주세요.'); }
      if (row.fails >= MAX_FAILS) err('FORBIDDEN', 'LOCKED', `${MAX_FAILS}번 틀려서 잠겼어요. "숫자를 잊었어요"를 눌러 메일 인증번호로 로그인한 뒤 새 숫자를 정해 주세요.`);
      if (!(await verifyPin(pin, row.hash))) {
        const r = await db().query('update kdi_pin set fails = fails + 1 where user_id = $1 returning fails', [user.id]);
        const left = MAX_FAILS - r.rows[0].fails;
        if (left <= 0) err('FORBIDDEN', 'LOCKED', `${MAX_FAILS}번 틀려서 잠겼어요. "숫자를 잊었어요"를 눌러 메일 인증번호로 로그인한 뒤 새 숫자를 정해 주세요.`);
        err('UNAUTHORIZED', 'WRONG_PIN', `숫자가 맞지 않아요. (${left}번 더 틀리면 잠겨요)`, { left });
      }
      await db().query('update kdi_pin set fails = 0 where user_id = $1', [user.id]);
      const session = await ctx.context.internalAdapter.createSession(user.id, false);
      if (!session) err('INTERNAL_SERVER_ERROR', 'SESSION', '로그인하지 못했어요. 잠시 뒤 다시 해 주세요.');
      await setSessionCookie(ctx, { session, user }, false);
      return ctx.json({ ok: true });
    }),
  },
  rateLimit: [{ pathMatcher: (p) => p.startsWith('/pin/sign-in'), window: 60, max: 10 }, { pathMatcher: (p) => p.startsWith('/pin/set'), window: 60, max: 10 }],
});
