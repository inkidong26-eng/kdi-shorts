// 회원 DB 연결 (Neon Postgres). DATABASE_URL 이 없으면 null → 회원 기능 전체가 꺼지고 예전처럼 동작
import { Pool } from 'pg';

export function db() {
  const url = String(process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (!globalThis.__kdiPool) {
    globalThis.__kdiPool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    globalThis.__kdiPool.on('error', () => { /* 끊긴 연결은 다음 요청에서 새로 맺음 */ });
  }
  return globalThis.__kdiPool;
}
