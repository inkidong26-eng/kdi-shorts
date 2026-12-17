// 운영 기록: AI 실패 같은 일을 개수만 남김 (개인정보 없음 · 30일 뒤 삭제) → 매일 아침 관리자 알림 메일에 씀
import { db } from './db';

export async function opsLog(ev) {
  const d = db(); if (!d) return;
  try {
    await d.query('insert into kdi_ops (ev) values ($1)', [String(ev).slice(0, 40)]);
    if (Math.random() < 0.03) await d.query("delete from kdi_ops where created_at < now() - interval '30 days'");
  } catch { /* 기록 실패는 무시 */ }
}
