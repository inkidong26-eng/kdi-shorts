// Narration AI voice (Gemini TTS). Uses GEMINI_API_KEY; without it answers 503.
// Request: { text, voice: one of VOICE_IDS (or legacy 'female'|'male'), sessionId } -> { ok, audio: base64 WAV }
import { speak, geminiKey } from '../../../lib/gemini-tts';
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { opsLog } from '../../../lib/ops';
export const runtime = 'nodejs';
export const maxDuration = 60;
const MAX_CHARS = 200;
const DAY_LIMIT = process.env.VERCEL_ENV === 'preview' ? 30 : 200; // 시험용 주소는 아주 적게 // 입장 표 1개당 하루 줄 수 (서버 인스턴스별 대략치)
const USED = new Map();
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
function usedToday(token) { const u = USED.get(token); return u && u.day === today() ? u.n : 0; }
// 목소리를 실제로 만든 것만 셈 (실패는 횟수에서 빼지 않음)
function countUse(token) {
  if (USED.size > 5000) USED.clear();
  USED.set(token, { day: today(), n: usedToday(token) + 1 });
}
const M = {
  nokey: "AI 목소리가 아직 준비되지 않았어요. (강사님이 설정 중)", bad: "요청을 읽지 못했어요.", empty: "읽을 글이 없어요.", nosession: "입장한 뒤에 쓸 수 있어요.", expired: "입장한 지 오래됐어요. 첫 화면에서 접속 코드를 다시 넣어 주세요.", limit: "오늘 목소리 만들기 횟수(200줄)를 다 썼어요. 나레이션을 끄고 만들거나 내일 다시 해 주세요.", fail: "목소리를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요. 나레이션을 끄고 만들 수도 있어요.",
};
export async function POST(req) {
  const key = geminiKey();
  if (!key) return Response.json({ ok: false, error: M.nokey }, { status: 503 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: false, error: M.bad }, { status: 400 }); }
  const text = String(body.text || '').trim().slice(0, MAX_CHARS);
  if (!text) return Response.json({ ok: false, error: M.empty }, { status: 400 });
  const teacher = (!!process.env.INSTRUCTOR_CODE && sameCode(body.code, process.env.INSTRUCTOR_CODE)) || (await isAdminRequest(req));
  if (!teacher) {
    const c = checkToken(body.sessionId);
    if (!c.ok) return Response.json({ ok: false, error: c.why === 'missing' ? M.nosession : M.expired }, { status: 401 });
    if (usedToday(String(body.sessionId)) >= DAY_LIMIT) return Response.json({ ok: false, error: M.limit }, { status: 429 });
  }
  try {
    const w = await speak(text, String(body.voice || ''), key);
    if (!teacher) countUse(String(body.sessionId));
    return Response.json({ ok: true, audio: w.toString('base64') });
  } catch {
    await opsLog('ai-fail-tts');
    return Response.json({ ok: false, error: M.fail }, { status: 502 });
  }
}
