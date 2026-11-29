// 관리자: GET 회원·추가 요청 목록 / POST { action: 'grant'|'reject'|'status', ... }
import { who, json } from '../../../lib/guard';
import { adminList, adminGrant, adminGrantClass, adminReject, adminStatus, cleanupOld } from '../../../lib/member';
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
    if (b.action === 'grant') await adminGrant(String(b.userId), b.n || 3, w.user.email);
    else if (b.action === 'grantClass') { const n = await adminGrantClass(b.classCode, b.n || 3, w.user.email); return json(200, { ok: true, n }); }
    else if (b.action === 'reject') await adminReject(Number(b.requestId), w.user.email);
    else if (b.action === 'status') await adminStatus(String(b.userId), b.status);
    else return json(400, { ok: false, error: '알 수 없는 요청이에요.' });
    return json(200, { ok: true });
  } catch { return json(503, { ok: false, error: '처리하지 못했어요. 잠시 뒤 다시 눌러 주세요.' }); }
}
