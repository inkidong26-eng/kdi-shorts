// 포스터 AI 배경 그리기 (Gemini 이미지) — 회원은 한 달 BG_PER_MONTH(기본 5)장, 관리자는 제한 없음
// GET ?industry=업종 → 장면 버튼·남은 장수 / POST { industry, scene, custom?, size } → { ok, image(base64), mime, remaining }
// 사진·이름은 보내지 않음: 장면 글만 보냄. 만든 그림은 서버에 저장하지 않고 바로 돌려줌. 성공했을 때만 1장 셈.
import { who, json } from '../../../lib/guard';
import { geminiKey } from '../../../lib/gemini-tts';
import { db } from '../../../lib/db';
import { monthKST } from '../../../lib/member';
import { gemFor } from '../../../lib/industries';
import { bgPrompt, sceneList } from '../../../lib/scene-prompts';
export const runtime = 'nodejs';
export const maxDuration = 60;

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com') + '/v1beta/models/';
// 싼 모델부터 (없거나 못 쓰면 다음)
const MODELS = (process.env.GEMINI_IMAGE_MODELS || 'gemini-3.1-flash-lite-image,gemini-2.5-flash-image,gemini-3.1-flash-image-preview').split(',').map((x) => x.trim()).filter(Boolean);
const LIMIT = Number(process.env.BG_PER_MONTH) || 5;
const BUSY = new Set(); // 한 사람이 동시에 여러 장 누르는 것 막기
const RATIO = { story: '9:16', a4: '3:4', square: '1:1' };
const clip = (s, n) => String(s || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

async function usedThisMonth(userId) {
  const r = await db().query('select count(*)::int n from kdi_bg_usage where user_id = $1 and month = $2', [userId, monthKST()]);
  return r.rows[0].n;
}
async function gate(req) {
  const w = await who(req);
  if (!w.enabled || !db()) return { err: json(503, { ok: false, error: '회원 기능이 꺼져 있어 AI 배경을 쓸 수 없어요.' }) };
  if (!w.user) return { err: json(401, { ok: false, error: '로그인한 뒤에 쓸 수 있어요.' }) };
  if (!w.profile) return { err: json(403, { ok: false, error: '가입을 마친 뒤에 쓸 수 있어요.' }) };
  if (w.profile.status === 'suspended') return { err: json(403, { ok: false, error: '이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.' }) };
  const used = w.admin ? 0 : await usedThisMonth(w.user.id);
  return { w, used, remaining: w.admin ? null : Math.max(0, LIMIT - used) };
}

export async function GET(req) {
  const g = await gate(req); if (g.err) return g.err;
  const kind = gemFor(new URL(req.url).searchParams.get('industry') || '').kind;
  return json(200, { ok: true, scenes: sceneList(kind), remaining: g.remaining, limit: LIMIT, unlimited: !!g.w.admin, ready: !!geminiKey() });
}

export async function POST(req) {
  const key = geminiKey();
  if (!key) return json(503, { ok: false, error: 'AI 그림 키가 아직 준비되지 않았어요. (강사님 설정)' });
  const g = await gate(req); if (g.err) return g.err;
  if (!g.w.admin && g.remaining <= 0) return json(429, { ok: false, error: `이번 달 AI 배경 ${LIMIT}장을 다 썼어요. 다음 달에 다시 쓸 수 있어요. (내 사진 배경은 계속 쓸 수 있어요)`, remaining: 0 });
  let b; try { b = await req.json(); } catch { return json(400, { ok: false, error: '요청을 읽지 못했어요.' }); }
  const kind = gemFor(String(b.industry || '')).kind;
  const scenes = sceneList(kind).map((x) => x[0]);
  const scene = scenes.includes(b.scene) ? b.scene : scenes[0];
  const custom = clip(b.custom, 120);
  const size = RATIO[b.size] ? b.size : 'story';
  const uid = g.w.user.id;
  if (BUSY.has(uid)) return json(429, { ok: false, error: '그림을 그리는 중이에요. 끝난 뒤에 다시 눌러 주세요.' });
  BUSY.add(uid);
  try {
    const text = bgPrompt({ kind, scene, custom, size });
    let last = '';
    for (const model of MODELS) {
      let r;
      try {
        r = await fetch(API + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }],
            generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: RATIO[size] } } }),
        });
      } catch { last = 'net'; continue; }
      if (r.status === 404 || r.status === 400 || r.status === 403) { last = model + ' ' + r.status; continue; } // 다음 모델
      if (r.status === 429) { last = '429'; break; }
      if (!r.ok) { last = 'http ' + r.status; continue; }
      const j = await r.json().catch(() => ({}));
      const part = (j.candidates?.[0]?.content?.parts || []).find((x) => x.inlineData || x.inline_data);
      const d = part && (part.inlineData || part.inline_data);
      if (!d || !d.data) { last = 'noimage ' + (j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || ''); if (/SAFETY|BLOCK|PROHIBITED/i.test(last)) break; continue; }
      if (!g.w.admin) await db().query('insert into kdi_bg_usage (user_id, month) values ($1, $2)', [uid, monthKST()]);
      console.log(`[poster-bg] ok ${model} ${kind}/${custom ? 'custom' : scene} ${size}`);
      return json(200, { ok: true, image: d.data, mime: d.mimeType || d.mime_type || 'image/png', remaining: g.w.admin ? null : Math.max(0, g.remaining - 1) });
    }
    console.warn('[poster-bg] fail', last);
    const msg = /SAFETY|BLOCK|PROHIBITED/i.test(last) ? '이 장면은 AI가 그리지 않았어요. 다른 장면을 골라 주세요. (횟수는 빠지지 않았어요)'
      : last === '429' ? 'AI가 지금 바빠요. 1분 뒤 다시 눌러 주세요. (횟수는 빠지지 않았어요)'
        : 'AI가 그림을 그리지 못했어요. 잠시 뒤 다시 눌러 주세요. (횟수는 빠지지 않았어요)';
    return json(502, { ok: false, error: msg, remaining: g.remaining });
  } finally { BUSY.delete(uid); }
}
