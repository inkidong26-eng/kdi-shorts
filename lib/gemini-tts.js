// Gemini text-to-speech helper (server only). Voices were chosen by a blind listening test
// of all 30 Gemini prebuilt voices with a Korean shop promo sentence (2026-11-28).
export const VOICE_IDS = ['Callirrhoe','Gacrux','Kore','Sulafat','Leda','Erinome','Achernar',
  'Rasalgethi','Zubenelgenubi','Iapetus','Achird','Algenib','Puck','Orus'];
const LEGACY = { female: 'Callirrhoe', male: 'Rasalgethi' };
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
// Send ONLY the text to read. An English style instruction in the same text was sometimes read aloud
// (tested 2026-11-28: Kore read the whole instruction). Text-only: 0 mixes in 56 tests across 14 voices.
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

export function geminiKey() { return String(process.env.GEMINI_API_KEY || '').trim().split(/\s+/)[0]; }
export function pickVoice(v) { if (VOICE_IDS.includes(v)) return v; return LEGACY[v] || VOICE_IDS[0]; }

function toPcm(b64, mime) {
  const buf = Buffer.from(b64, 'base64');
  let rate = 24000; const m = /rate=(\d+)/.exec(mime || ''); if (m) rate = +m[1];
  if (buf.length > 44 && buf.slice(0, 4).toString('ascii') === 'RIFF') {
    rate = buf.readUInt32LE(24); let p = 12;
    while (p + 8 <= buf.length) { const id = buf.slice(p, p + 4).toString('ascii'); const sz = buf.readUInt32LE(p + 4);
      if (id === 'data') return { pcm: buf.slice(p + 8, Math.min(buf.length, p + 8 + sz)), rate }; p += 8 + sz + (sz & 1); }
  }
  return { pcm: buf, rate };
}
export function wav(pcm, rate) {
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]);
}
// Returns a WAV Buffer, or throws Error with .status
// Guard: if the audio is far longer than the text needs (model said something extra), try again once.
export async function speak(text, voice, key) {
  let last = null; let backup = null;
  const maxSec = text.length * 0.45 + 4;
  const tries = [MODELS[0], ...MODELS];
  for (let t = 0; t < tries.length; t++) {
    const model = tries[t];
    try {
      const r = await fetch(API + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts: [{ text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: pickVoice(voice) } } } } }) });
      const j = await r.json().catch(() => ({}));
      const part = j && j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).find((p) => p.inlineData);
      if (r.ok && part) {
        const { pcm, rate } = toPcm(part.inlineData.data, part.inlineData.mimeType);
        if (pcm.length > 2000) { const w = wav(pcm, rate); if (pcm.length / 2 / rate <= maxSec || t === tries.length - 1) return w; backup = w; continue; }
      }
      last = Object.assign(new Error('tts ' + r.status), { status: r.status });
      if (r.status === 400 || r.status === 401 || r.status === 403) break;
    } catch (e) { last = e; }
  }
  if (backup) return backup;
  throw last || new Error('tts failed');
}
