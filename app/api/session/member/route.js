// 회원 입장: 로그인 + 가입 정보가 있으면 작업용 입장 표(서명 토큰)를 줌 → 기존 소스 넣기·만들기 화면 그대로 사용
import { who, json } from '../../../../lib/guard';
import { issueToken } from '../../../../lib/session-token';
import { quota } from '../../../../lib/member';
export const runtime = 'nodejs';

export async function POST(req) {
  const w = await who(req);
  if (!w.enabled || !w.user) return json(401, { ok: false, error: '먼저 로그인해 주세요.' });
  if (!w.profile) return json(409, { ok: false, need: 'join', error: '가입 정보를 먼저 적어 주세요.' });
  if (w.profile.status === 'suspended') return json(403, { ok: false, error: '이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.' });
  let q = null;
  try { q = await quota(w.user.id); } catch { q = null; }
  return json(200, { ok: true, sessionId: issueToken(), name: w.profile.name, remaining: q ? q.remaining : null });
}
