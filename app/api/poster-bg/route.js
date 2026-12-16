// 포스터 AI 배경 "그림 부탁 글" 만들기 (무료 방식)
// 우리 서버는 그림을 그리지 않아요: 장면 글만 만들어 주고, 사용자가 자기 구글 계정의 Flow(나노바나나)·제미나이 앱에서 그려서 붙여 넣어요.
// GET ?industry=업종&size=story|a4|square&scene=장면&custom=직접 쓴 장면 → { ok, scenes:[[키,이름]], scene, prompt }
import { gemFor, findIndustry } from '../../../lib/industries';
import { bgPrompt, sceneList } from '../../../lib/scene-prompts';
export const runtime = 'nodejs';

const clip = (s, n) => String(s || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const sub = (findIndustry(q.get('industry') || '') || {}).sub?.id || '';
  const kind = gemFor(sub).kind;
  const scenes = sceneList(kind, sub);
  const scene = scenes.some((x) => x[0] === q.get('scene')) ? q.get('scene') : scenes[0][0];
  const size = ['story', 'a4', 'square'].includes(q.get('size')) ? q.get('size') : 'story';
  const prompt = bgPrompt({ kind, sub, scene, custom: clip(q.get('custom'), 120), size });
  return Response.json({ ok: true, scenes, scene, prompt }, { headers: { 'Cache-Control': 'no-store' } });
}
