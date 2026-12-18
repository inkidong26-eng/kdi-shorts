// 매체별 글 한 번에 받기 — 인스타·블로그·당근 소식·카톡 글을 AI 한 번으로 (Gemini 글 모델)
// 요청: { sessionId, code?, kind, purpose, name, title, points[], addr, phone, line, link }
// 응답: { ok, insta, blog:{title,body}, daangn:{title,body}, kakao, flagged[] }   GEMINI_API_KEY 없으면 503
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { geminiKey } from '../../../lib/gemini-tts';
import { bannedFor, findBanned } from '../../../lib/banned';
import { opsLog } from '../../../lib/ops';
export const runtime = 'nodejs';
export const maxDuration = 60;

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com') + '/v1beta/models/';
const MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
const DAY_LIMIT = process.env.VERCEL_ENV === 'preview' ? 5 : 20; // 시험용 주소는 아주 적게
const USED = new Map();
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const used = (k) => { const u = USED.get(k); return u && u.day === today() ? u.n : 0; };
const count = (k) => { if (USED.size > 5000) USED.clear(); USED.set(k, { day: today(), n: used(k) + 1 }); };
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const keep = (s, n) => String(s || '').replace(/\\n/g, '\n').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const M = {
  nokey: 'AI 글쓰기가 아직 준비되지 않았어요. (강사님이 설정 중)', bad: '요청을 읽지 못했어요.',
  nosession: '입장한 뒤에 쓸 수 있어요.', expired: '입장한 지 오래됐어요. 첫 화면에서 다시 들어와 주세요.',
  noname: '가게(행사) 이름이나 자막을 먼저 적어 주세요.', limit: `오늘 매체별 글 받기 횟수(${DAY_LIMIT}번)를 다 썼어요. 내일 다시 해 주세요.`,
  fail: 'AI가 글을 쓰지 못했어요. 잠시 뒤 다시 눌러 주세요.',
};

function prompt(q, banned) {
  const ev = q.purpose === 'event' || q.purpose === 'memorial';
  return `너는 한국 동네 ${ev ? '행사 안내' : '가게 홍보'} 글 작가야. 아래 재료로 매체 4곳에 올릴 글을 각각 써.
업종·행사 종류: ${q.kind || '(없음)'}
이름: ${q.name || '(없음)'}
대표 문장: ${q.title || '(없음)'}
핵심 내용: ${q.points.join(' / ') || '(없음)'}
주소·날짜: ${q.addr || '(없음)'}
전화: ${q.phone || '(없음)'}
한마디: ${q.line || '(없음)'}
링크: ${q.link || '(없음)'}

매체별 규칙:
1. insta(인스타그램 게시글): 첫 줄에 눈길 끄는 한 문장, 3~6줄 본문, 이모지 2~4개, 맨 끝 줄에 해시태그 8~10개(#동네·#업종·#이름 위주). 300자 안팎.
2. blog(블로그): title은 검색에 잘 걸리게 [이름]과 업종·동네(주소에 있으면)를 넣어 30자 이내. body는 600~900자, 소제목 3개를 "■ "로 시작하는 줄로 나누고(예: ■ 어떤 곳인가요, ■ 이런 점이 좋아요, ■ 찾아오시는 길), 사진을 넣을 자리에 [사진] 줄을 3번 넣어. 이모지·해시태그 없이 친절한 존댓말.
3. daangn(당근 비즈프로필 소식): 이웃에게 말하듯 담백하게. title은 20자 이내 한 가지 주제. body는 첫 문장에 핵심, 4~6문장, 마지막 줄에 문의 방법(전화·당근 채팅 중 재료에 있는 것). 과장·해시태그 없이. 250자 안팎.
4. kakao(카카오톡 채널 메시지): 반드시 "(광고)"로 시작. 전체 350자 이내. 3~5줄. 마지막 줄에 전화나 링크(재료에 있을 때만).

공통 규칙:
- 재료에 없는 사실(가격, 할인율, 날짜, 시간, 메뉴 이름, 수상 경력, 후기)은 절대 지어내지 마. 꼭 필요하면 [가격]처럼 대괄호 빈칸으로 남겨.
- 주소·전화·날짜는 재료에 있는 그대로 써.
${banned.length ? `- 다음 표현은 절대 쓰지 마: ${banned.join(', ')}` : ''}
${q.purpose === 'memorial' ? '- 조문 감사 안내이므로 광고·판매 표현, 이모지, 해시태그, 느낌표를 쓰지 말고 차분하게 써. kakao는 "(광고)" 없이 써.' : ''}
- 유명한 시·노래 가사를 인용하지 마.
- 아래 JSON 형식으로만 답해:
{"insta":"...","blog":{"title":"...","body":"..."},"daangn":{"title":"...","body":"..."},"kakao":"..."}`;
}

async function ask(text, key) {
  let last = null;
  for (const model of MODELS) {
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetch(API + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { temperature: 0.8, responseMimeType: 'application/json' } }),
        });
        if (r.status === 404 || r.status === 400) { last = new Error('model ' + r.status); break; }
        if (!r.ok) { last = new Error('http ' + r.status); continue; }
        const j = await r.json();
        const out = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        const m = out.match(/\{[\s\S]*\}/);
        const d = JSON.parse(m ? m[0] : out);
        if (d && (d.insta || d.blog || d.daangn || d.kakao)) return d;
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
  const purpose = ['shop', 'event', 'memorial', 'org'].includes(b.purpose) ? b.purpose : 'shop';
  const q = {
    kind: clip(b.kind, 30), purpose, name: clip(b.name, 60), title: clip(b.title, 80),
    points: (Array.isArray(b.points) ? b.points : []).map((x) => clip(x, 60)).filter(Boolean).slice(0, 6),
    addr: clip(b.addr, 100), phone: clip(b.phone, 30), line: clip(b.line, 100),
    link: /^https?:\/\//.test(String(b.link || '')) ? clip(b.link, 200) : '',
  };
  if (!q.name && !q.title && !q.points.length) return Response.json({ ok: false, error: M.noname }, { status: 400 });
  const banned = purpose === 'shop' ? bannedFor(q.kind) : [];
  try {
    const d = await ask(prompt(q, banned), key);
    if (!teacher) count(sid);
    const out = {
      insta: keep(d.insta, 1200),
      blog: { title: clip(d.blog?.title, 60), body: keep(d.blog?.body, 3000) },
      daangn: { title: clip(d.daangn?.title, 40), body: keep(d.daangn?.body, 1200) },
      kakao: keep(d.kakao, 400),
    };
    if (purpose !== 'memorial' && out.kakao && !out.kakao.startsWith('(광고)')) out.kakao = ('(광고) ' + out.kakao).slice(0, 400);
    // 금지 표현 검사: 걸린 매체를 알려 주고 사용자가 고치게 함 (글은 지우지 않음)
    const flagged = [];
    for (const [k, t] of [['insta', out.insta], ['blog', out.blog.title + ' ' + out.blog.body], ['daangn', out.daangn.title + ' ' + out.daangn.body], ['kakao', out.kakao]]) {
      const hit = findBanned(t, banned); if (hit.length) flagged.push({ ch: k, words: hit });
    }
    opsLog('use-ai-kit').catch(() => {});
    return Response.json({ ok: true, ...out, flagged });
  } catch {
    await opsLog('ai-fail-channels');
    return Response.json({ ok: false, error: M.fail }, { status: 502 });
  }
}
