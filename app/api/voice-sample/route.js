// Voice preview: GET /api/voice-sample?v=Callirrhoe -> short fixed Korean sentence as WAV.
// Fixed text + voice whitelist + long CDN cache keep the cost tiny.
import { speak, geminiKey, VOICE_IDS } from '../../../lib/gemini-tts';
export const runtime = 'nodejs';
export const maxDuration = 60;
const TEXT = "안녕하세요! 정성을 담아 만든 우리 가게를 소개할게요.";
const memo = new Map();
export async function GET(req) {
  const v = new URL(req.url).searchParams.get('v');
  if (!VOICE_IDS.includes(v)) return new Response('Not found', { status: 404 });
  const key = geminiKey(); if (!key) return new Response('Not ready', { status: 503 });
  try {
    let w = memo.get(v); if (!w) { w = await speak(TEXT, v, key); memo.set(v, w); }
    return new Response(w, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } });
  } catch { return new Response('Failed', { status: 502 }); }
}
