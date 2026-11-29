// AI 사진 → 영상 (강사 전용 시연 기능) · Google Gemini Omni 1.1 Flash
// 환경 변수
//   GEMINI_API_KEY   : Google AI Studio에서 받은 키 (없으면 503 '준비 중')
//   INSTRUCTOR_CODE  : 강사 코드 (없으면 기능 꺼짐)
// 요청: { code, image(base64 JPEG), motion, aspect: '9:16'|'16:9' } → 응답: MP4 바이너리(스트리밍)
//       { code, check: true } → { ok } (강사 코드 확인만)
// 안정성: 사진 크기 제한 · 혼잡(429/5xx) 1회 재시도 · 전체 270초 제한 · 결과는 스트리밍(4.5MB 응답 제한 회피)
import { isAdminRequest } from '../../../lib/admin-req';
export const runtime = 'nodejs';
export const maxDuration = 300;

const MODEL = 'gemini-omni-1.1-flash';
const API_BASE = process.env.I2V_API_BASE || 'https://generativelanguage.googleapis.com';
const MAX_IMAGE_B64 = 3_500_000; // 약 2.6MB JPEG
const TOTAL_MS = Number(process.env.I2V_TOTAL_MS) || 270_000;

const KEEP = ' Keep the product exactly as it is: same shape, same label text, same colors. Do not add any new text, logos or people. Smooth, steady, high quality commercial footage.';
const SCENE_KEEP = ' Keep everything in the photo as it is: same place, same objects, same colors. Do not add any text, logos, new people or faces. Smooth, steady, warm and natural footage.';
const SCENE_KEEP_CALM = ' Keep everything in the photo as it is. Do not add any text, logos, new people or faces. Very calm, slow and respectful, soft light, no bright or festive effects.';
const SCENE_MOTIONS = {
  push: 'Slow gentle camera push-in toward the center of the scene, soft natural light.',
  shine: 'Soft warm light slowly drifts across the scene, the camera stays still.',
  orbit: 'The camera slowly moves a little to the side, gentle parallax.',
  float: 'The camera slowly rises a little, the scene stays calm and still.',
  alive: 'Bring the scene subtly to life: soft light changes, flowers or curtains moving gently, the camera drifts slowly.',
};
const MOTIONS = {
  push: 'Slow cinematic camera push-in toward the main product, soft studio light, shallow depth of field.',
  shine: 'A soft beam of light slowly sweeps across the product, with a few gentle sparkles, the camera stays still.',
  orbit: 'The camera slowly orbits a little around the product, gentle parallax in the background.',
  float: 'The product gently floats up a little and rotates slightly, background stays calm and still.',
  alive: 'Bring the scene subtly to life with natural motion: soft light changes, gentle steam or leaves moving if present, the camera drifts slowly.',
};

const fail = (status, error) => Response.json({ ok: false, error }, { status });

function sameCode(a, b) {
  const x = String(a || '').trim().toUpperCase(), y = String(b || '').trim().toUpperCase();
  if (!x || x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

// 응답 JSON 어디에 있든 video 항목(data 또는 uri)을 찾아냄
function findVideo(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 8) return null;
  if (Array.isArray(node)) { for (const x of node) { const v = findVideo(x, depth + 1); if (v) return v; } return null; }
  const mt = node.mime_type || node.mimeType || '';
  if ((node.type === 'video' || mt.startsWith('video/')) && (node.data || node.uri)) return node;
  for (const k of Object.keys(node)) { const v = findVideo(node[k], depth + 1); if (v) return v; }
  return null;
}

async function callGoogle(key, body, signal) {
  const r = await fetch(`${API_BASE}/v1beta/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
    signal,
  });
  let j = null;
  try { j = await r.json(); } catch { /* 빈 응답 */ }
  return { status: r.status, ok: r.ok, j };
}

function explain(status, j) {
  const msg = String((j && j.error && (j.error.message || j.error.status)) || '').toLowerCase();
  if (status === 429 || msg.includes('quota') || msg.includes('resource_exhausted')) return [429, 'AI 영상 요청이 많아요. 1~2분 뒤에 다시 눌러 주세요.'];
  if (status === 401 || status === 403 || msg.includes('api key')) return [503, 'AI 영상 키 설정을 확인해 주세요. (강사님 Vercel 설정)'];
  if (msg.includes('safety') || msg.includes('block') || msg.includes('policy') || msg.includes('person') || msg.includes('minor')) return [422, '이 사진은 AI가 영상으로 만들지 않았어요. (사람 얼굴·유명 상표 등) 다른 사진으로 해 보세요.'];
  if (status === 400) return [400, '이 사진으로는 만들지 못했어요. 다른 사진으로 해 보세요.'];
  return [502, 'AI 영상 서버가 잠시 불안정해요. 잠시 뒤 다시 눌러 주세요.'];
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return fail(400, '요청을 읽지 못했어요. 사진이 너무 크면 다른 사진으로 해 보세요.'); }

  const code = process.env.INSTRUCTOR_CODE;
  const admin = await isAdminRequest(req); // 관리자로 로그인했으면 강사 코드 없이도 강사 모드
  if (!code && !admin) return fail(503, '강사용 AI 영상 기능이 아직 켜지지 않았어요.');
  if (!admin && !sameCode(body.code, code)) return fail(401, '강사 코드가 맞지 않아요.');
  if (body.check) return Response.json({ ok: true, ready: !!process.env.GEMINI_API_KEY });

  const key = String(process.env.GEMINI_API_KEY || '').trim().split(/\s+/)[0]; // 줄바꿈·공백이 섞여 저장돼도 첫 값만 사용
  if (!key) return fail(503, 'AI 영상 키가 아직 준비되지 않았어요. (강사님 Vercel 설정)');
  const image = String(body.image || '');
  if (!image || image.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) return fail(400, '사진을 읽지 못했어요. 다른 사진으로 해 보세요.');
  // 행사·조문 사진(장소·꽃·상차림)은 '제품' 말 없이 장면 전체를 살리기
  const scene = body.purpose === 'event' || body.purpose === 'memorial';
  const prompt = scene ? (SCENE_MOTIONS[body.motion] || SCENE_MOTIONS.push) + (body.purpose === 'memorial' ? SCENE_KEEP_CALM : SCENE_KEEP) : (MOTIONS[body.motion] || MOTIONS.push) + KEEP;
  const aspect = body.aspect === '16:9' ? '16:9' : '9:16';

  const req1 = {
    model: MODEL,
    input: [
      { type: 'image', data: image, mime_type: 'image/jpeg' },
      { type: 'text', text: prompt },
    ],
    response_format: { type: 'video', aspect_ratio: aspect, resolution: '720p' },
  };

  const started = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TOTAL_MS);
  let res;
  try {
    res = await callGoogle(key, req1, ctl.signal);
    // 혼잡·일시 오류는 한 번만 다시 시도 (시간이 충분할 때만)
    if (!res.ok && [429, 500, 502, 503].includes(res.status) && Date.now() - started < 90_000) {
      await new Promise((r) => setTimeout(r, 4000));
      res = await callGoogle(key, req1, ctl.signal);
    }
  } catch (e) {
    clearTimeout(timer);
    if (e && e.name === 'AbortError') return fail(504, 'AI 영상이 너무 오래 걸려서 멈췄어요. 잠시 뒤 다시 눌러 주세요.');
    return fail(502, 'AI 영상 서버에 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
  }
  clearTimeout(timer);

  if (!res.ok) { const [s, m] = explain(res.status, res.j); return fail(s, m); }
  const v = findVideo(res.j && (res.j.steps || res.j.outputs || res.j));
  if (!v) {
    const st = String((res.j && res.j.status) || '');
    if (st && st !== 'completed') return fail(502, 'AI가 영상을 끝까지 만들지 못했어요. 다시 눌러 주세요.');
    return fail(422, '이 사진은 AI가 영상으로 만들지 않았어요. 다른 사진으로 해 보세요.');
  }

  let buf;
  try {
    if (v.data) buf = Buffer.from(v.data, 'base64');
    else {
      const d = await fetch(v.uri, { headers: { 'x-goog-api-key': key } });
      if (!d.ok) throw new Error('download');
      buf = Buffer.from(await d.arrayBuffer());
    }
  } catch { return fail(502, '만든 영상을 받아오지 못했어요. 다시 눌러 주세요.'); }
  if (!buf || buf.length < 1000) return fail(502, '만든 영상이 비어 있어요. 다시 눌러 주세요.');

  // 스트리밍으로 보내 4.5MB 응답 제한을 피함
  const CH = 512 * 1024;
  let off = 0;
  const stream = new ReadableStream({
    pull(c) {
      if (off >= buf.length) { c.close(); return; }
      c.enqueue(new Uint8Array(buf.buffer, buf.byteOffset + off, Math.min(CH, buf.length - off)));
      off += CH;
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store', 'X-Video-Bytes': String(buf.length) } });
}
