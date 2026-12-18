// 링크로 정보 채우기 — 예식장·장례식장·모바일 청첩장·블로그 링크에서 이름·날짜·장소·전화를 찾아 줌
// 사진·영상은 가져오지 않음(저작권). 유튜브는 제목만 확인(영상 내려받기 금지 — 유튜브 약관).
// 요청: { sessionId, code?, url } → { ok, url, kind:'page'|'youtube', title, fields:{name,date,place,address,phone,line}, text }
import { checkToken, sameCode } from '../../../lib/session-token';
import { isAdminRequest } from '../../../lib/admin-req';
import { geminiKey } from '../../../lib/gemini-tts';
import { safeFetch, checkUrl } from '../../../lib/safe-fetch';
import { ent, meta, bodyText, naverMobile, isYoutube, regexFields } from '../../../lib/link-parse';
export const runtime = 'nodejs';
export const maxDuration = 30;

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com') + '/v1beta/models/';
const MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
const DAY_LIMIT = process.env.VERCEL_ENV === 'preview' ? 5 : 30; // 시험용 주소는 아주 적게
const USED = new Map();
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const used = (k) => { const u = USED.get(k); return u && u.day === today() ? u.n : 0; };
const count = (k) => { if (USED.size > 5000) USED.clear(); USED.set(k, { day: today(), n: used(k) + 1 }); };
const M = {
  bad: '요청을 읽지 못했어요.', nosession: '입장한 뒤에 쓸 수 있어요.', expired: '입장한 지 오래됐어요. 첫 화면에서 다시 들어와 주세요.',
  limit: '오늘 링크 읽기 횟수(30번)를 다 썼어요. 내일 다시 해 주세요.', badurl: '주소 모양이 이상해요. https:// 로 시작하는 주소를 넣어 주세요.',
  fail: '이 링크는 읽지 못했어요. (막혀 있거나 화면을 프로그램으로 그리는 사이트예요) 직접 적어 주세요.',
};
async function aiFields(text, key) {
  const prompt = `아래 웹 페이지 글에서 행사·가게 정보를 찾아 JSON으로만 답해. 글에 없는 것은 빈 문자열로 둬. 절대 지어내지 마.
{"name":"주인공·가게·행사 이름","date":"날짜(요일 포함, 글에 쓰인 그대로)","time":"시간","place":"장소 이름(홀·호실 포함)","address":"주소","phone":"전화번호","line":"초대·안내 한마디(20자 이내, 글에 있는 표현으로)"}
---
${text.slice(0, 5000)}`;
  for (const model of MODELS) {
    try {
      const r = await fetch(API + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } }) });
      if (!r.ok) continue;
      const j = await r.json(); const out = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      const m = out.match(/\{[\s\S]*\}/); const d = JSON.parse(m ? m[0] : out);
      // 글에 실제로 있는 값만 남김 (지어낸 값 걸러내기)
      const flat = text.replace(/\s+/g, '');
      for (const k of Object.keys(d)) { const v = String(d[k] || '').trim(); if (!v || (k !== 'line' && !flat.includes(v.replace(/\s+/g, '').slice(0, 6)))) delete d[k]; else d[k] = v.slice(0, 80); }
      return d;
    } catch { /* 다음 모델 */ }
  }
  return null;
}

export async function POST(req) {
  let b; try { b = await req.json(); } catch { return Response.json({ ok: false, error: M.bad }, { status: 400 }); }
  const teacher = (!!process.env.INSTRUCTOR_CODE && sameCode(b.code, process.env.INSTRUCTOR_CODE)) || (await isAdminRequest(req));
  const sid = String(b.sessionId || '');
  if (!teacher) {
    const c = checkToken(sid);
    if (!c.ok) return Response.json({ ok: false, error: c.why === 'missing' ? M.nosession : M.expired }, { status: 401 });
    if (used(sid) >= DAY_LIMIT) return Response.json({ ok: false, error: M.limit }, { status: 429 });
  }
  const u = checkUrl(b.url); if (!u || String(b.url).length > 2000) return Response.json({ ok: false, error: M.badurl }, { status: 400 });
  if (!teacher) count(sid);
  try {
    if (isYoutube(u)) {
      // 유튜브: 제목만 (oEmbed). 영상·소리는 내려받지 않음
      const r = await safeFetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(u.toString()));
      let title = ''; try { title = JSON.parse(r.text).title || ''; } catch { /* 없음 */ }
      return Response.json({ ok: true, url: u.toString(), kind: 'youtube', title: title.slice(0, 120), fields: {}, text: '' });
    }
    const r = await safeFetch(naverMobile(u));
    if (r.status >= 400 || !/html|text/i.test(r.type)) return Response.json({ ok: false, error: M.fail }, { status: 422 });
    const html = r.text; const title = meta(html, 'og:title') || ent((/<title[^>]*>([^<]*)/i.exec(html) || [])[1] || '').trim();
    const desc = meta(html, 'og:description') || meta(html, 'description');
    const text = [title, desc, bodyText(html)].filter(Boolean).join('\n');
    if (text.replace(/\s/g, '').length < 15) return Response.json({ ok: false, error: M.fail }, { status: 422 });
    const key = geminiKey();
    const fields = { ...regexFields(text), ...((key && (await aiFields(text, key))) || {}) };
    return Response.json({ ok: true, url: u.toString(), kind: 'page', title: title.slice(0, 120), fields, text: text.slice(0, 1500) });
  } catch {
    return Response.json({ ok: false, error: M.fail }, { status: 422 });
  }
}
