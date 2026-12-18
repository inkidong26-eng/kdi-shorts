// 운영 기록: AI 실패·사용 같은 일을 개수만 남김 (개인정보 없음) → 아침 알림 메일·관리자 날짜별 사용에 씀
// 보관: 실패 기록은 30일, 사용 기록(use-…)은 400일
import { db } from './db';

export async function opsLog(ev) {
  const d = db(); if (!d) return;
  try {
    await d.query('insert into kdi_ops (ev) values ($1)', [String(ev).slice(0, 40)]);
    if (Math.random() < 0.03) { await d.query("delete from kdi_ops where ev not like 'use-%' and created_at < now() - interval '30 days'"); await d.query("delete from kdi_ops where ev like 'use-%' and created_at < now() - interval '400 days'"); }
  } catch { /* 기록 실패는 무시 */ }
}
