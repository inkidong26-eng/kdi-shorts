// 포스터 글 채우기 (고급형 포스터의 배지·제목·강조 단어·안내 카드·신청 문구) — Gemini 글 모델
// 요청: { sessionId, code?, kind, purpose, name, addr, phone, line, caps[] } → { ok, pt:{...} }
// 날짜·장소·전화 같은 사실은 받은 글에서만 옮기고 지어내지 않음
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { geminiKey } from '../../../lib/gemini-tts';
import { bannedFor, findBanned } from '../../../lib/banned';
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
const FIELDS = { badge: 10, title: 14, hl: 6, sub: 16, date: 24, time: 20, place: 30, items: 30, n1: 12, n1s: 22, n2: 26, cta: 40, foot: 30, p1: 14, p2: 14, p3: 14 };

function prompt(q) {
  const ev = q.purpose === 'event', mem = q.purpose === 'memorial';
  return `너는 한국어 ${mem ? '조문 감사 안내문' : ev ? '행사 초대 포스터' : '가게 홍보 포스터'} 문구 작가야. 한 장짜리 포스터 칸을 채워.
종류: ${q.kind || '(없음)'}
이름(가게·행사·주인공): ${q.name}
날짜·장소·주소: ${q.addr || '(없음)'}
전화: ${q.phone || '(없음)'}
한마디: ${q.line || '(없음)'}
영상 자막(참고): ${q.caps.join(' / ') || '(없음)'}

칸 설명과 길이:
- badge: 맨 위 작은 꼬리표 (예: 원데이 특강, 오픈 기념, 초대합니다) 10자 이내
- title: 큰 제목 앞부분 14자 이내 (예: 행복과 성취의)
- hl: 제목 뒤에 아주 크게 쓸 핵심 단어 2~4자 (예: 동행, 잔치, 오픈)
- sub: 제목 아래 부제 16자 이내
- date, time, place: 날짜, 시간, 장소. 위 정보에 있는 것만 그대로 옮기고 없으면 빈 문자열
- items: 준비물이나 메뉴·가격 같은 추가 안내. 위 정보에 있을 때만, 없으면 빈 문자열
- n1: 오른쪽 안내 카드 큰 글 12자 이내, n1s: 그 아래 작은 글 22자 이내
- n2: 오른쪽 두 번째 안내 카드 26자 이내 (환영 인사 같은 따뜻한 말)
- cta: 맨 아래 띠 문구 40자 이내 (${mem ? '감사 인사' : ev ? '와 달라는 정중한 부탁' : '방문·주문 안내'})
- foot: 맨 아래 한 줄 30자 이내
- p1, p2, p3: 자랑거리 세 줄, 각 14자 이내 (예: 1:1 맞춤 수업, 주말반 운영, 첫 상담 무료). 업종·이름·한마디·자막에 맞게, 서로 다른 내용으로. 위 정보에 없는 숫자·가격·할인은 넣지 마. ${mem ? '조문 안내문이니 세 줄 모두 빈 문자열.' : ''}

규칙:
1. 위 정보에 없는 날짜·시간·장소·전화·가격·사람 이름은 절대 지어내지 마.
2. ${mem ? '아주 차분하고 정중하게. 느낌표·밝은 표현·종교 표현 금지.' : ev ? '정중하고 따뜻한 높임말. 판매·할인·광고 표현 금지.' : '쉬운 우리말. 근거 없는 최상급·효능·결과 장담·할인 표현 금지.'}
3. 이모지·해시태그·따옴표 없이.
4. 아래 JSON 형식으로만 답해: {"badge":"","title":"","hl":"","sub":"","date":"","time":"","place":"","items":"","n1":"","n1s":"","n2":"","cta":"","foot":"","p1":"","p2":"","p3":""}`;
}

async function ask(text, key) {
  let last = null;
  for (const model of MODELS) {
    for (let t = 0; t < 2; t++) {
      try {
        const r = await fetch(API + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { temperature: 0.7, responseMimeType: 'application/json' } }),
        });
        if (r.status === 404 || r.status === 400) { last = new Error('model ' + r.status); break; }
        if (!r.ok) { last = new Error('http ' + r.status); continue; }
        const j = await r.json();
        const out = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        const m = out.match(/\{[\s\S]*\}/);
        const data = JSON.parse(m ? m[0] : out);
        if (data && (data.title || data.hl)) return data;
        last = new Error('empty');
      } catch (e) { last = e; }
    }
  }
  throw last || new Error('fail');
}

export async function POST(req) {
  const key = geminiKey();
  if (!key) return Response.json({ ok: false, error: 'AI 글쓰기가 아직 준비되지 않았어요. (강사님이 설정 중)' }, { status: 503 });
  let b; try { b = await req.json(); } catch { return Response.json({ ok: false, error: '요청을 읽지 못했어요.' }, { status: 400 }); }
  const teacher = (!!process.env.INSTRUCTOR_CODE && sameCode(b.code, process.env.INSTRUCTOR_CODE)) || (await isAdminRequest(req));
  const sid = String(b.sessionId || '');
  if (!teacher) {
    const c = checkToken(sid);
    if (!c.ok) return Response.json({ ok: false, error: c.why === 'missing' ? '입장한 뒤에 쓸 수 있어요.' : '입장한 지 오래됐어요. 첫 화면에서 다시 들어와 주세요.' }, { status: 401 });
    if (used(sid) >= DAY_LIMIT) return Response.json({ ok: false, error: `오늘 AI 글쓰기 횟수(${DAY_LIMIT}번)를 다 썼어요. 내일 다시 해 주세요.` }, { status: 429 });
  }
  const q = { kind: clip(b.kind, 30), purpose: ['event', 'memorial'].includes(b.purpose) ? b.purpose : 'shop',
    name: clip(b.name, 60), addr: clip(b.addr, 100), phone: clip(b.phone, 30), line: clip(b.line, 100),
    caps: (Array.isArray(b.caps) ? b.caps : []).slice(0, 6).map((x) => clip(x, 40)).filter(Boolean) };
  if (!q.name) return Response.json({ ok: false, error: '가게(주인공·행사) 이름을 먼저 적어 주세요.' }, { status: 400 });
  try {
    const raw = await ask(prompt(q), key);
    if (!teacher) count(sid);
    const banned = q.purpose === 'shop' ? bannedFor(q.kind) : [];
    const pt = {}; const flagged = [];
    for (const [k, n] of Object.entries(FIELDS)) {
      let v = clip(String(raw[k] || '').replace(/[#"“”]/g, ''), n);
      if (q.purpose === 'memorial') v = v.replace(/!+/g, '');
      if (v && findBanned(v, banned).length) { flagged.push(k); v = ''; }
      pt[k] = v;
    }
    // 사실 칸은 받은 정보에 없는 숫자가 있으면 비움 (지어내기 방지)
    const src = `${q.addr} ${q.phone} ${q.line} ${q.caps.join(' ')}`;
    for (const k of ['date', 'time', 'items']) { const nums = (pt[k].match(/\d+/g) || []); if (nums.some((x) => !src.includes(x))) pt[k] = ''; }
    // 나머지 칸도 시간·날짜·금액·인원 같은 숫자 표현을 지어냈으면 비움 (예: 14시 정각, 3만 원, 20명)
    const FACT = /\d+\s*(시|분|원|만\s*원|%|명|일|월|년|회|개월|주)|\d{1,2}:\d{2}/g;
    for (const k of ['badge', 'title', 'hl', 'sub', 'n1', 'n1s', 'n2', 'cta', 'foot', 'p1', 'p2', 'p3']) {
      const hits = (pt[k].match(FACT) || []).map((x) => (x.match(/\d+/) || [''])[0]);
      if (hits.some((x) => !src.includes(x) && !q.name.includes(x))) pt[k] = '';
    }
    opsLog('use-ai-poster').catch(() => {});
    return Response.json({ ok: true, pt, flagged });
  } catch {
    await opsLog('ai-fail-poster-text');
    return Response.json({ ok: false, error: 'AI가 글을 쓰지 못했어요. 잠시 뒤 다시 눌러 주세요.' }, { status: 502 });
  }
}
