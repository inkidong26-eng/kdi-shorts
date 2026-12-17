// 매일 아침 9시(한국) 운영 점검 → 눈여겨볼 일이 있을 때만 관리자(ADMIN_EMAILS 첫 주소)에게 메일
// 보는 것: 어제 영상 만들기 수(최근 7일 평균의 3배↑), AI 실패 수, 12시간 넘게 기다리는 추가 요청, 사진 넘김 실패
// 보안: Vercel 예약 실행만 받음 (CRON_SECRET 환경 변수가 있으면 그것과 맞아야 함). 메일은 20시간에 한 번까지. 개인정보는 메일에 넣지 않음
import { db } from '../../../../lib/db';
import { sendNoticeMail, mailReady } from '../../../../lib/mail';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const adminTo = () => String(process.env.ADMIN_EMAILS || '').split(/[,\s]+/).filter(Boolean)[0] || '';

export async function GET(req) {
  const secret = String(process.env.CRON_SECRET || '').trim();
  const okCall = secret ? req.headers.get('authorization') === `Bearer ${secret}` : /^vercel-cron\//.test(req.headers.get('user-agent') || '');
  if (!okCall) return Response.json({ ok: false }, { status: 401 });
  const d = db(); if (!d) return Response.json({ ok: true, skipped: 'no-db' });
  const one = async (sql) => { try { const r = await d.query(sql); return Number(r.rows[0]?.n || 0); } catch { return 0; } };
  const made = await one("select count(*) n from kdi_usage where created_at >= now() - interval '1 day'");
  const week = await one("select count(*) n from kdi_usage where created_at >= now() - interval '8 days' and created_at < now() - interval '1 day'");
  const avg = week / 7;
  const aiFail = await one("select count(*) n from kdi_ops where ev like 'ai-fail%' and created_at >= now() - interval '1 day'");
  const waiting = await one("select count(*) n from kdi_request where status = 'pending' and created_at < now() - interval '12 hours'");
  const photoFail = await one("select count(*) n from kdi_diag where got < want and created_at >= now() - interval '1 day'");
  const joined = await one("select count(*) n from kdi_profile where created_at >= now() - interval '1 day'");
  const lines = [];
  if (made >= 10 && made >= avg * 3) lines.push(`📈 어제 영상 만들기 ${made}번 — 평소(하루 ${avg.toFixed(1)}번)보다 크게 늘었어요. 수업이 아니라면 관리자 화면에서 확인해 주세요.`);
  if (aiFail >= 3) lines.push(`⚠ AI 글·목소리 실패 ${aiFail}번 — Gemini 사용 한도나 키 상태를 확인해 주세요.`);
  if (waiting > 0) lines.push(`⏳ 12시간 넘게 기다리는 추가 요청 ${waiting}건 — 관리자 화면에서 승인·거절해 주세요.`);
  if (photoFail >= 3) lines.push(`📷 사진 넘기기 실패 ${photoFail}번 — 특정 폰에서 문제가 있을 수 있어요.`);
  if (!lines.length) return Response.json({ ok: true, sent: false, made, aiFail, waiting, photoFail });
  lines.push('', `어제 요약: 영상 ${made}번 · 새 가입 ${joined}명`, '이 메일은 눈여겨볼 일이 있을 때만 와요.');
  const recent = await one("select count(*) n from kdi_ops where ev = 'ops-mail' and created_at >= now() - interval '20 hours'");
  if (recent) return Response.json({ ok: true, sent: false, why: 'already' });
  const sent = mailReady() ? await sendNoticeMail(adminTo(), '운영 알림', lines) : false;
  if (sent) { try { await d.query("insert into kdi_ops (ev) values ('ops-mail')"); } catch { /* 무시 */ } }
  return Response.json({ ok: true, sent, made, aiFail, waiting, photoFail });
}
