// AI가 자막·나레이션 글 써 주기 (PRD F-05, F-06) — Gemini 글 모델. GEMINI_API_KEY 없으면 503.
// 요청: { sessionId, code?, store:{name,line,addr}, industry, scenes, lengthSec, userText?, tone? }
// 응답: { ok, captions:[...], narration:[...], flagged:[...] }
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { geminiKey } from '../../../lib/gemini-tts';
import { bannedFor, findBanned } from '../../../lib/banned';
import { opsLog } from '../../../lib/ops';
export const runtime = 'nodejs';
export const maxDuration = 60;

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com') + '/v1beta/models/';
const MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
const DAY_LIMIT = process.env.VERCEL_ENV === 'preview' ? 5 : 30; // 시험용 주소는 아주 적게 // 입장 표 1개당 하루 (서버 인스턴스별 대략치)
const USED = new Map();
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const used = (k) => { const u = USED.get(k); return u && u.day === today() ? u.n : 0; };
const count = (k) => { if (USED.size > 5000) USED.clear(); USED.set(k, { day: today(), n: used(k) + 1 }); };
const M = {
  nokey: 'AI 글쓰기가 아직 준비되지 않았어요. (강사님이 설정 중)', bad: '요청을 읽지 못했어요.',
  nosession: '입장한 뒤에 쓸 수 있어요.', expired: '입장한 지 오래됐어요. 첫 화면에서 다시 들어와 주세요.',
  noname: '가게(주인공·행사) 이름을 먼저 적어 주세요.', limit: `오늘 AI 글쓰기 횟수(${DAY_LIMIT}번)를 다 썼어요. 내일 다시 해 주세요.`,
  fail: 'AI가 글을 쓰지 못했어요. 잠시 뒤 다시 눌러 주세요.',
};
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

const EVENT_RULES = {
  event: (n) => `너는 한국어 초대 영상 글 작가야. 광고가 아니라 정중하고 따뜻한 초대·안내 글이야.
규칙:
1. 장면마다 "caption"(화면 자막)과 "narration"(읽어 줄 말)을 하나씩, 정확히 ${n}개 만들어.
2. caption은 15자 이내. narration은 한 문장, 25음절 이내.
3. 1번 장면은 반가운 인사나 소식으로 시작해 (질문 말고).
4. 마지막 장면은 날짜·시간·장소를 알리고 와 달라고 정중히 부탁해. 정보에 없는 날짜·장소는 지어내지 마.
5. 판매·할인·광고 표현, 과장 표현은 쓰지 마. 높임말로 써.
6. 이모지·해시태그·따옴표 없이 써.
7. 아래 JSON 형식으로만 답해: {"scenes":[{"caption":"...","narration":"..."}]}`,
  memorial: (n) => `너는 한국어 조문 감사 인사 글 작가야. 장례에 와 주시고 위로해 주신 분들께 드리는 정중한 감사 인사야.
규칙:
1. 장면마다 "caption"과 "narration"을 하나씩, 정확히 ${n}개 만들어.
2. caption은 15자 이내. narration은 한 문장, 25음절 이내.
3. 아주 차분하고 정중한 높임말로 써. 밝거나 들뜬 표현, 느낌표, 광고 표현은 절대 쓰지 마.
4. 고인에 대한 사실(나이·사인·경력)을 지어내지 마. 정보에 있는 것만 써.
5. 특정 종교 표현은 쓰지 마.
6. 아래 JSON 형식으로만 답해: {"scenes":[{"caption":"...","narration":"..."}]}`,
};

function prompt({ store, industry, n, sec, userText, banned, purpose }) {
  const syl = Math.round(sec * 4.5);
  if (EVENT_RULES[purpose]) return `종류: ${industry || '행사'} / 영상 길이: ${sec}초 / 장면 수: ${n}
주인공·행사 이름: ${store.name}
날짜·장소: ${store.addr || '(없음)'}
전하고 싶은 한마디: ${store.line || '(없음)'}
사용자가 쓴 글(참고): ${userText || '(없음)'}
나레이션 전체는 ${syl}음절 이내.
${EVENT_RULES[purpose](n)}`;
  return `너는 한국 소상공인의 홍보 쇼츠 대본 작가야. 쉬운 우리말로, 어르신도 바로 이해하게 써.
업종: ${industry || '알 수 없음'} / 영상 길이: ${sec}초 / 장면 수: ${n}
가게 이름: ${store.name}
자랑 한 줄: ${store.line || '(없음)'}
주소·찾아오는 곳: ${store.addr || '(없음)'}
사장님이 쓴 글(참고): ${userText || '(없음)'}

규칙:
1. 장면마다 "caption"(화면 자막)과 "narration"(읽어 줄 말)을 하나씩, 정확히 ${n}개 만들어.
2. caption은 15자 이내, 짧고 굵게. narration은 한 문장, 25음절 이내. 나레이션 전체는 ${syl}음절 이내.
3. 1번 장면은 손님의 고민이나 궁금증을 묻는 질문으로 시작해 (첫 1초 후킹).
4. 마지막 장면은 가게 이름과 찾아오는 방법(방문·주문)으로 끝내.
5. 다음 표현은 절대 쓰지 마: ${banned.join(', ')}
6. 근거 없는 최상급, 질병·치료 효능, 결과 장담 표현 금지.
7. 가게 정보에 없는 사실(수상, 인증, 판매량, 가격, 할인, 전화번호)을 지어내지 마.
8. 이모지·해시태그·따옴표 없이 써.
9. 아래 JSON 형식으로만 답해: {"scenes":[{"caption":"...","narration":"..."}]}`;
}

async function ask(text, key) {
  let last = null;
  for (const model of MODELS) {
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetch(API + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }],
            generationConfig: { temperature: 0.8, responseMimeType: 'application/json' } }),
        });
        if (r.status === 404 || r.status === 400) { last = new Error('model ' + r.status); break; } // 다음 모델로
        if (!r.ok) { last = new Error('http ' + r.status); continue; }
        const j = await r.json();
        const out = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        const m = out.match(/\{[\s\S]*\}/);
        const data = JSON.parse(m ? m[0] : out);
        if (Array.isArray(data.scenes) && data.scenes.length) return data.scenes;
        last = new Error('empty');
      } catch (e) { last = e; }
    }
  }
  throw last || new Error('fail');
}

export async function POST(req) {
  const key = geminiKey();
  if (!key) return Response.json({ ok: false, error: M.nokey }, { status: 503 });
  let b; try { b = await req.json(); } catch { return Response.json({ ok: false, error: M.bad }, { status: 400 }); }
  const teacher = (!!process.env.INSTRUCTOR_CODE && sameCode(b.code, process.env.INSTRUCTOR_CODE)) || (await isAdminRequest(req));
  const sid = String(b.sessionId || '');
  if (!teacher) {
    const c = checkToken(sid);
    if (!c.ok) return Response.json({ ok: false, error: c.why === 'missing' ? M.nosession : M.expired }, { status: 401 });
    if (used(sid) >= DAY_LIMIT) return Response.json({ ok: false, error: M.limit }, { status: 429 });
  }
  const store = { name: clip(b.store?.name, 40), line: clip(b.store?.line, 120), addr: clip(b.store?.addr, 80) };
  if (!store.name) return Response.json({ ok: false, error: M.noname }, { status: 400 });
  const industry = clip(b.industry, 40);
  const n = Math.max(2, Math.min(24, Number(b.scenes) || 6));
  const sec = Math.max(10, Math.min(180, Number(b.lengthSec) || 30));
  const purpose = ['event', 'memorial'].includes(b.purpose) ? b.purpose : 'shop';
  const banned = purpose === 'shop' ? bannedFor(industry) : [];
  try {
    const raw = await ask(prompt({ store, industry, n, sec, userText: clip(b.userText, 400), banned, purpose }), key);
    if (!teacher) count(sid);
    const scenes = raw.slice(0, n).map((s) => ({ caption: clip(s.caption, 20), narration: clip(s.narration, 60) }));
    while (scenes.length < n) scenes.push({ caption: '', narration: '' });
    // 금지 표현 한 번 더 검사: 걸린 문장은 비우고 알려 줌 (사용자가 직접 고치도록)
    const flagged = [];
    scenes.forEach((s, i) => {
      for (const k of ['caption', 'narration']) {
        const hit = findBanned(s[k], banned);
        if (hit.length) { flagged.push({ scene: i + 1, words: hit }); s[k] = ''; }
      }
    });
    opsLog('use-ai-script').catch(() => {});
    return Response.json({ ok: true, captions: scenes.map((s) => s.caption), narration: scenes.map((s) => s.narration), flagged });
  } catch {
    await opsLog('ai-fail-script');
    return Response.json({ ok: false, error: M.fail }, { status: 502 });
  }
}
