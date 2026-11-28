// 장면 계획 — public/engine/engine.js 의 plan()과 같은 규칙 (둘을 함께 고칠 것)
// order: 넣은 순서대로 [{ kind: 'photo' } | { kind: 'video', dur }]
export const END_SEC = 3;
export const MAX_CLIP = 20;

export function plan(len, order) {
  const target = len - END_SEC;
  const vids = order.filter((o) => o.kind === 'video');
  const nPhoto = order.filter((o) => o.kind === 'photo').length;
  const want = vids.map((v) => Math.min(v.dur || 0, MAX_CLIP));
  const sumV = want.reduce((a, b) => a + b, 0);
  let scale = 1;
  if (vids.length && nPhoto) { if (sumV > target * 0.8) scale = (target * 0.8) / sumV; }
  else if (vids.length) { if (sumV > target) scale = target / sumV; }
  const usedV = want.reduce((a, b) => a + b * scale, 0);
  const rem = vids.length && !nPhoto ? 0 : Math.max(0, target - usedV);
  let nP = 0;
  if (rem >= 2.5) {
    nP = Math.max(vids.length ? 1 : 2, Math.round(rem / 5.5));
    if (nPhoto > nP && rem / nPhoto >= 2.5) nP = nPhoto;
  }
  const body = usedV + rem * (nP ? 1 : 0);
  return {
    scenes: vids.length + nP,
    videoScenes: vids.length,
    photoScenes: nP,
    total: body + END_SEC,
    repeats: nPhoto > 0 && nP > nPhoto,
    trimmed: scale < 0.999 || want.some((d, i) => d < (vids[i].dur || 0) - 0.05),
    short: body < target - 0.5,
  };
}

export function fmtSec(sec) {
  const s = Math.round(sec);
  return s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}` : `${s}초`;
}
