// 초대의 글 써 주기 — 행사·초대(청첩장·잔치 등)와 조문 감사 인사의 인사말 3가지 (Gemini 글 모델)
// 요청: { sessionId, code?, kind, purpose, tone, season, length, name, addr, line, wish }
// 응답: { ok, letters:[3개] }   GEMINI_API_KEY 없으면 503
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { geminiKey } from '../../../lib/gemini-tts';
import { opsLog } from '../../../lib/ops';
export const runtime = 'nodejs';
export const maxDuration = 60;

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com') + '/v1beta/models/';
const MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
const DAY_LIMIT = process.env.VERCEL_ENV === 'preview' ? 5 : 30; // 시험용 주소는 아주 적게
const USED = new Map();
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const used = (k) => { const u = USED.get(k); return u && u.day === today() ? u.n : 0; };
const count = (k) => { if (USED.size > 5000) USED.clear(); USED.set(k, { day: today(), n: used(k) + 1 }); };
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const M = {
  nokey: 'AI 글쓰기가 아직 준비되지 않았어요. (강사님이 설정 중)', bad: '요청을 읽지 못했어요.',
  nosession: '입장한 뒤에 쓸 수 있어요.', expired: '입장한 지 오래됐어요. 첫 화면에서 다시 들어와 주세요.',
  noname: '주인공·행사 이름을 먼저 적어 주세요.', limit: `오늘 AI 글쓰기 횟수(${DAY_LIMIT}번)를 다 썼어요. 내일 다시 해 주세요.`,
  fail: 'AI가 글을 쓰지 못했어요. 잠시 뒤 다시 눌러 주세요.',
};
const TONES = {
  formal: '격식 있게: 공손하고 예를 갖춘 전통 인사말. "~하겠습니다"체 높임말.',
  precious: '소중하게: 정성과 감동을 담아 마음을 전하는 글. 부드럽고 서정적으로.',
  warm: '따뜻하게: 이웃에게 건네듯 다정하고 포근한 높임말.',
  casual: '편하게: 가볍고 부담 없는 존댓말. 친구·동료에게 보내듯.',
  cheerful: '밝고 유쾌하게: 신나고 경쾌한 짧은 문장. 존댓말.',
  brief: '간결하게: 카톡용 3줄. 1줄 무엇을, 2줄 언제·어디서, 3줄 부탁 인사.',
  respectful: '정중하게: 조문에 와 주시고 위로해 주신 데 대한 감사만. 꾸밈 없이 차분하게.',
};
const SEASONS = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };

function prompt(b) {
  const memorial = b.purpose === 'memorial';
  const tone = memorial ? TONES.respectful : (TONES[b.tone] || TONES.warm);
  const len = b.tone === 'brief' ? '정확히 3줄' : b.length === 'short' ? '2~3문장, 120자 안팎' : '3~5문장, 250자 안팎';
  return `너는 한국어 ${memorial ? '조문 감사 인사' : '초대장 인사말'} 작가야. 서로 다른 글 3개를 써.
행사 종류: ${b.kind || '행사'}
주인공·행사 이름: ${b.name}
날짜·장소: ${b.addr || '(없음)'}
전하고 싶은 한마디: ${b.line || '(없음)'}
꼭 넣고 싶은 말: ${b.wish || '(없음)'}
느낌: ${tone}
${memorial ? '계절 인사는 쓰지 마.' : `계절: ${SEASONS[b.season] || '(정하지 않음)'} — 첫 문장에 이 계절에 어울리는 인사를 자연스럽게 넣어.`}
길이: 글 하나당 ${len}.

규칙:
1. 위에 없는 사실(사람 이름, 부모님 성함, 나이, 시간, 장소, 사연)은 지어내지 마. 꼭 필요하면 [신랑 아버지 성함]처럼 대괄호 빈칸으로 남겨.
2. 날짜·장소가 있으면 그대로 써. 고치거나 요일을 새로 붙이지 마.
3. 유명한 시, 노래 가사, 경전 구절을 인용하거나 베끼지 말고 새로 써.
4. ${memorial ? '느낌표, 밝은 표현, 특정 종교 표현은 절대 쓰지 마.' : '광고·판매·할인 표현은 쓰지 마.'}
5. 이모지와 해시태그는 쓰지 마. 줄바꿈은 \\n으로 넣어도 돼.
6. 아래 JSON 형식으로만 답해: {"letters":["글1","글2","글3"]}`;
}

async function ask(text, key) {
  let last = null;
  for (const model of MODELS) {
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetch(API + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { temperature: 0.9, responseMimeType: 'application/json' } }),
        });
        if (r.status === 404 || r.status === 400) { last = new Error('model ' + r.status); break; }
        if (!r.ok) { last = new Error('http ' + r.status); continue; }
        const j = await r.json();
        const out = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        const m = out.match(/\{[\s\S]*\}/);
        const data = JSON.parse(m ? m[0] : out);
        if (Array.isArray(data.letters) && data.letters.length) return data.letters;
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
  const q = {
    kind: clip(b.kind, 30), purpose: b.purpose === 'memorial' ? 'memorial' : 'event',
    tone: Object.hasOwn(TONES, b.tone) ? b.tone : 'warm', season: Object.hasOwn(SEASONS, b.season) ? b.season : '',
    length: b.length === 'short' ? 'short' : 'normal',
    name: clip(b.name, 60), addr: clip(b.addr, 100), line: clip(b.line, 100), wish: clip(b.wish, 150),
  };
  if (!q.name) return Response.json({ ok: false, error: M.noname }, { status: 400 });
  try {
    const raw = await ask(prompt(q), key);
    if (!teacher) count(sid);
    let letters = raw.slice(0, 3).map((x) => String(x || '').replace(/\\n/g, '\n').replace(/[#][^\s#]+/g, '').trim().slice(0, 500)).filter(Boolean);
    if (q.purpose === 'memorial') letters = letters.map((x) => x.replace(/!+/g, '.'));
    if (!letters.length) throw new Error('empty');
    opsLog('use-ai-letter').catch(() => {});
    return Response.json({ ok: true, letters });
  } catch {
    await opsLog('ai-fail-letter');
    return Response.json({ ok: false, error: M.fail }, { status: 502 });
  }
}
