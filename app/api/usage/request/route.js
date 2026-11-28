// 추가 횟수 요청 → 관리자 화면 '추가 요청' 목록에 올라감
import { who, json } from '../../../../lib/guard';
import { requestMore } from '../../../../lib/member';
export const runtime = 'nodejs';

export async function POST(req) {
  const w = await who(req);
  if (!w.enabled || !w.user || !w.profile) return json(401, { ok: false, error: '먼저 로그인해 주세요.' });
  try {
    const r = await requestMore(w.user.id);
    return json(200, { ok: true, created: r.created, message: r.created ? '요청을 보냈어요. 관리자가 승인하면 바로 다시 만들 수 있어요.' : '이미 요청이 접수되어 있어요. 승인을 기다려 주세요.' });
  } catch { return json(503, { ok: false, error: '요청을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.' }); }
}
