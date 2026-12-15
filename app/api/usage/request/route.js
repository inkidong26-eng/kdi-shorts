// 추가 횟수 요청 → 관리자 화면 '추가 요청' 목록 + 관리자 메일 알림(하루 20통까지)
// 안전: 대기 중 1건만 · 한 달 3번까지 · 월 최대 횟수면 요청 안 받음 · 메모 30자(링크·전화번호 지움)
import { who, json } from '../../../../lib/guard';
import { requestMore, mailOf, FREE_PER_MONTH, MAX_PER_MONTH, REQ_PER_MONTH } from '../../../../lib/member';
import { sendNoticeMail } from '../../../../lib/mail';
import { after } from 'next/server';
export const runtime = 'nodejs';

const adminTo = () => String(process.env.ADMIN_EMAILS || '').split(',').map((x) => x.trim()).filter(Boolean)[0] || '';

export async function POST(req) {
  const w = await who(req);
  if (!w.enabled || !w.user || !w.profile) return json(401, { ok: false, error: '먼저 로그인해 주세요.' });
  if (w.profile.status === 'suspended') return json(403, { ok: false, error: '이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.' });
  let b = {}; try { b = await req.json(); } catch { b = {}; }
  try {
    const r = await requestMore(w.user.id, b && b.note);
    if (!r.ok) {
      const msg = r.why === 'cap' ? `이번 달 최대 ${MAX_PER_MONTH}회까지 받으셨어요. 다음 달 1일에 기본 ${FREE_PER_MONTH}회로 다시 시작돼요.`
        : `이번 달 추가 요청은 ${REQ_PER_MONTH}번까지 할 수 있어요. 다음 달에 다시 요청해 주세요.`;
      return json(200, { ok: false, error: msg, why: r.why });
    }
    if (!r.created) return json(200, { ok: true, created: false, message: '이미 요청이 접수되어 있어요. 승인을 기다려 주세요.' });
    if (r.mailAdmin) after(async () => {
      const m = await mailOf(w.user.id).catch(() => null);
      const who2 = m ? `${m.name || '이름 없음'}${m.classCode ? ` (${m.classCode} 수업)` : ''}` : '회원';
      await sendNoticeMail(adminTo(), `추가 요청 1건 · ${who2}`, [
        `${who2}님이 영상 추가 횟수를 요청했어요.`,
        ...(b && b.note ? [`메모: ${String(b.note).slice(0, 30)}`] : []),
        '관리자 화면에서 승인하거나 거절해 주세요. (메일로는 승인되지 않아요)',
      ]);
    });
    return json(200, { ok: true, created: true, message: '요청했어요. 승인되면 남은 횟수가 바로 늘어나요.' });
  } catch { return json(503, { ok: false, error: '요청을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.' }); }
}
