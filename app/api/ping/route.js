// 사용 개수만 세기 (포스터 저장·매체 그림 저장) — 내용·사진은 받지 않음, 로그인한 회원만
import { who } from '../../../lib/guard';
import { opsLog } from '../../../lib/ops';
export const runtime = 'nodejs';
const OK = new Set(['poster', 'kit']);

export async function POST(req) {
  let ev = '';
  try { ev = String((await req.json()).ev || ''); } catch { /* 빈 요청 */ }
  if (!OK.has(ev)) return Response.json({ ok: false }, { status: 400 });
  try { const w = await who(req); if (!w.user) return Response.json({ ok: true, counted: false }); } catch { return Response.json({ ok: true, counted: false }); }
  await opsLog('use-' + ev);
  return Response.json({ ok: true, counted: true });
}
