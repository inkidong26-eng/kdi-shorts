// 회원 DB 연결 (Neon Postgres). DATABASE_URL 이 없으면 null → 회원 기능 전체가 꺼지고 예전처럼 동작
import { Pool } from 'pg';

// 폰에서 복사해 붙여 넣으면 "psql '…'"·"DATABASE_URL=…"·줄바꿈·따옴표가 섞일 수 있어, 주소 부분만 골라냄
export function cleanDbUrl(raw) {
  const s = String(raw || '').replace(/\s+/g, '');
  const m = s.match(/postgres(?:ql)?:\/\/[^'"`]+/);
  return (m ? m[0] : s).replace(/([?&])sslmode=require(?=&|$)/, '$1sslmode=verify-full'); // 지금과 같은 보안 수준을 명시 (경고 없앰)
}

// 주소 모양 검사: postgres(ql)://아이디@호스트/DB 이름 이 아니면 회원 기능을 저절로 끔 (로그인 화면만 보이고 안 되는 상태 막기)
export function validDbUrl(url) {
  if (!/^postgres(?:ql)?:\/\//.test(url)) return false;
  try { const u = new URL(url); if (/^\*+$/.test(u.password)) return false; /* 가려진 비밀번호(****)를 복사한 경우 */ return !!(u.hostname && (u.hostname.includes('.') || u.hostname === 'localhost') && u.pathname.length > 1 && u.username); } catch { return false; }
}
let warned = false;
export function db() {
  const raw = process.env.DATABASE_URL;
  const url = cleanDbUrl(raw);
  if (!url) return null;
  if (!validDbUrl(url)) {
    if (!warned) { // 비밀은 남기지 않고 모양만 기록
      warned = true;
      console.warn(`[db] DATABASE_URL 모양이 이상해 회원 기능을 껐어요: 길이 ${String(raw || '').length}, postgres로 시작 ${/postgres(ql)?:\/\//.test(String(raw || ''))}, '@' 포함 ${String(raw || '').includes('@')}, neon.tech 포함 ${String(raw || '').includes('neon.tech')}`);
    }
    return null;
  }
  if (!globalThis.__kdiPool) {
    globalThis.__kdiPool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    globalThis.__kdiPool.on('error', () => { /* 끊긴 연결은 다음 요청에서 새로 맺음 */ });
  }
  return globalThis.__kdiPool;
}
