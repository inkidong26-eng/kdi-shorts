// 영상 만들기 시작: 회원은 이번 달 횟수에서 1회 차감 (같은 작업은 30분 안에 다시 만들어도 그대로)
// DB가 잠시 안 되면: FAIL_OPEN(기본 켜짐) → 만들기를 허용하고 degraded 표시
import { who, json } from '../../../../lib/guard';
import { startJob } from '../../../../lib/member';
export const runtime = 'nodejs';

export async function POST(req) {
  const w = await who(req);
  if (!w.enabled) return json(200, { ok: true, member: false });
  if (!w.user) return json(200, { ok: true, member: false }); // 수업 코드로 들어온 사람(11월 30일까지 쓰던 입장 표)
  if (w.admin) return json(200, { ok: true, member: true, admin: true, unlimited: true, charged: false }); // 관리자(강사)는 횟수 제한 없음
  if (!w.profile) return json(409, { ok: false, need: 'join', error: '가입 정보를 먼저 적어 주세요.' });
  if (w.profile.status === 'suspended') return json(403, { ok: false, error: '이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.' });
  let b = {};
  try { b = await req.json(); } catch { /* 빈 요청 */ }
  try {
    const r = await startJob(w.user.id, String(b.jobId || ''));
    return json(200, { member: true, ...r });
  } catch {
    if (process.env.FAIL_OPEN === '0') return json(503, { ok: false, error: '잠시 연결이 불안정해요. 1~2분 뒤 다시 눌러 주세요.' });
    return json(200, { ok: true, member: true, degraded: true });
  }
}
