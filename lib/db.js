// 회원 DB 연결 (Neon Postgres). DATABASE_URL 이 없으면 null → 회원 기능 전체가 꺼지고 예전처럼 동작
import { Pool } from 'pg';

// 폰에서 복사해 붙여 넣으면 "psql '…'"·"DATABASE_URL=…"·줄바꿈·따옴표가 섞일 수 있어, 주소 부분만 골라냄
export function cleanDbUrl(raw) {
  const s = String(raw || '').replace(/\s+/g, '');
  const m = s.match(/postgres(?:ql)?:\/\/[^'"`]+/);
  return (m ? m[0] : s).replace(/([?&])sslmode=require(?=&|$)/, '$1sslmode=verify-full'); // 지금과 같은 보안 수준을 명시 (경고 없앰)
}

export function db() {
  const url = cleanDbUrl(process.env.DATABASE_URL);
  if (!url) return null;
  if (!globalThis.__kdiPool) {
    globalThis.__kdiPool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    globalThis.__kdiPool.on('error', () => { /* 끊긴 연결은 다음 요청에서 새로 맺음 */ });
  }
  return globalThis.__kdiPool;
}
