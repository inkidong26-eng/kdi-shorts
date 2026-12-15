// 관리자: GET 회원·추가 요청 목록 / POST { action: 'grant'|'reject'|'status', ... }
import { who, json } from '../../../lib/guard';
import { adminList, adminGrant, adminGrantClass, adminReject, adminStatus, cleanupOld, mailOf, MAX_PER_MONTH } from '../../../lib/member';
import { sendNoticeMail } from '../../../lib/mail';
export const runtime = 'nodejs';

async function admin(req) {
  const w = await who(req);
  if (!w.enabled) return [null, json(404, { ok: false, error: '회원 기능이 꺼져 있어요.' })];
  if (!w.user) return [null, json(401, { ok: false, error: '관리자 계정으로 로그인해 주세요.' })];
  if (!w.admin) return [null, json(403, { ok: false, error: '관리자만 볼 수 있어요.' })];
  return [w, null];
}

export async function GET(req) {
  const [w, bad] = await admin(req); if (bad) return bad;
  const q = new URL(req.url).searchParams.get('q') || '';
  try { cleanupOld().catch(() => {}); return json(200, { ok: true, me: w.user.email, ...(await adminList({ q })) }); }
  catch { return json(503, { ok: false, error: '목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' }); }
}

export async function POST(req) {
  const [w, bad] = await admin(req); if (bad) return bad;
  let b;
  try { b = await req.json(); } catch { return json(400, { ok: false, error: '요청을 읽지 못했어요.' }); }
  try {
    if (b.action === 'grant') {
      const g = await adminGrant(String(b.userId), b.n || 3, w.user.email);
      if (g.given > 0) {
        const m = await mailOf(String(b.userId)).catch(() => null);
        const mailed = !!(m && m.email) && await sendNoticeMail(m.email, `${g.given}회가 추가됐어요`, [`${m.name || '회원'}님, 이번 달 영상 횟수가 ${g.given}회 추가됐어요.`, `지금 ${g.used} / ${g.limit}회 사용 중이에요. 바로 다시 만들 수 있어요.`]);
        return json(200, { ok: true, given: g.given, mailed, message: mailed ? `✓ ${g.given}회 추가했어요. 회원에게 메일로 알렸어요.` : `✓ ${g.given}회 추가했어요. (메일은 보내지 못했어요. 회원에게 직접 알려 주세요.)` });
      }
      return json(200, { ok: true, given: 0, message: `이미 이번 달 최대 ${MAX_PER_MONTH}회예요. 더 줄 수 없어요.` });
    }
    else if (b.action === 'grantClass') { const n = await adminGrantClass(b.classCode, b.n || 3, w.user.email); return json(200, { ok: true, n }); }
    else if (b.action === 'reject') {
      const uid = await adminReject(Number(b.requestId), w.user.email);
      const m = uid ? await mailOf(uid).catch(() => null) : null;
      const mailed = !!(m && m.email) && await sendNoticeMail(m.email, '추가 요청 안내', [`${m.name || '회원'}님, 이번 달 추가 요청은 어려워요.`, '다음 달 1일에 기본 횟수로 다시 시작돼요. 궁금한 점은 강사님께 문의해 주세요.']);
      return json(200, { ok: true, mailed, message: mailed ? '✓ 거절했어요. 회원에게 메일로 알렸어요.' : '✓ 거절했어요. (메일은 보내지 못했어요. 회원에게 직접 알려 주세요.)' });
    }
    else if (b.action === 'status') await adminStatus(String(b.userId), b.status);
    else return json(400, { ok: false, error: '알 수 없는 요청이에요.' });
    return json(200, { ok: true });
  } catch { return json(503, { ok: false, error: '처리하지 못했어요. 잠시 뒤 다시 눌러 주세요.' }); }
}
