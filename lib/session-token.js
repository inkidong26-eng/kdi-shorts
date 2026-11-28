// 입장 표(세션 토큰): 서버만 아는 비밀로 서명해, 아무 값이나 넣어 AI 목소리를 쓰는 것을 막음
// 형식: uuid.발급시각(ms).서명   비밀: SESSION_SECRET (없으면 INSTRUCTOR_CODE)
import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

export const TOKEN_HOURS = 24;
// 이 기능을 올리기 전에 입장한 사람(서명 없는 uuid)은 이 시각까지만 받아 줌 → 수업 중 끊김 방지
const LEGACY_UNTIL = Date.parse('2026-11-30T23:59:59+09:00');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function secret() {
  return String(process.env.SESSION_SECRET || process.env.INSTRUCTOR_CODE || '').trim();
}
function mac(s, body) {
  return createHmac('sha256', s).update(body).digest('base64url').slice(0, 32);
}

export function issueToken() {
  const id = randomUUID();
  const s = secret();
  if (!s) return id; // 비밀이 없으면 예전 방식 그대로
  const body = `${id}.${Date.now()}`;
  return `${body}.${mac(s, body)}`;
}

// 돌려줌: { ok: true } 또는 { ok: false, why: 'missing'|'expired'|'bad' }
export function checkToken(token) {
  const t = String(token || '').trim();
  if (!t) return { ok: false, why: 'missing' };
  const s = secret();
  if (!s) return { ok: true }; // 비밀이 없으면 예전처럼 입장만 확인
  if (UUID.test(t)) return Date.now() <= LEGACY_UNTIL ? { ok: true } : { ok: false, why: 'expired' };
  const parts = t.split('.');
  if (parts.length !== 3 || !UUID.test(parts[0]) || !/^\d{10,14}$/.test(parts[1])) return { ok: false, why: 'bad' };
  const want = Buffer.from(mac(s, `${parts[0]}.${parts[1]}`));
  const got = Buffer.from(parts[2]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, why: 'bad' };
  const age = Date.now() - Number(parts[1]);
  if (age < -60_000 || age > TOKEN_HOURS * 3600_000) return { ok: false, why: 'expired' };
  return { ok: true };
}

export function sameCode(a, b) {
  const x = String(a || '').trim().toUpperCase(), y = String(b || '').trim().toUpperCase();
  if (!x || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
