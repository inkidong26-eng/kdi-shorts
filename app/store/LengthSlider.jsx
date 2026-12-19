'use client';
// 영상 길이 막대: 15초~2분을 1초 단위로. 넣은 재료로 권장 길이를 계산해 막대 위에 표시하고 버튼으로 바로 맞춤
import { plan, fmtSec } from '../../lib/plan';

export const LEN_MIN = 15;
export const LEN_MAX = 120;
const clampLen = (v) => Math.max(LEN_MIN, Math.min(LEN_MAX, Math.round(v)));

// 권장 길이: 사진 1장 3초 + 영상 실제 길이(끝까지) + 끝 화면 3초. 재료가 없으면 30초
export function recommendLen(order) {
  if (!order.length) return 30;
  const nP = order.filter((o) => o.kind === 'photo').length;
  const v = order.filter((o) => o.kind === 'video').reduce((a, o) => a + Math.min(o.dur || 0, LEN_MAX), 0);
  let rec = clampLen(nP * 3 + v + 3);
  const need = minAllPhotos(order);
  if (need && rec < need) rec = need;
  return rec;
}
// 사진을 모두 쓰려면 필요한 가장 짧은 길이 (없으면 null)
export function minAllPhotos(order) {
  const nP = order.filter((o) => o.kind === 'photo').length;
  if (!nP) return null;
  for (let len = LEN_MIN; len <= LEN_MAX; len++) if (plan(len, order).photoScenes >= nP) return len;
  return null;
}

export default function LengthSlider({ value, order, onChange }) {
  const v = clampLen(value || 30);
  const rec = recommendLen(order);
  const need = minAllPhotos(order);
  const p = plan(v, order);
  const nP = order.filter((o) => o.kind === 'photo').length;
  const nV = order.length - nP;
  const pos = (x) => `${((x - LEN_MIN) / (LEN_MAX - LEN_MIN)) * 100}%`;
  let fit = null;
  if (nP && p.photoScenes < nP) fit = { bad: true, t: `사진 ${nP}장 중 ${p.photoScenes}장만 들어가요 → ${need ? fmtSec(need) + ' 이상으로' : '오른쪽으로'} 밀어 주세요` };
  else if (p.repeats) fit = { bad: true, t: `사진이 모자라 같은 사진이 반복돼요 → 왼쪽으로 줄이거나 사진을 더 넣어 주세요` };
  else if (order.length) fit = { bad: false, t: `✓ 사진 ${nP}장${nV ? ` · 영상 ${nV}개` : ''} 모두 들어가요` };
  const btn = { minHeight: 36, height: 36, fontSize: 13.5, padding: '0 12px' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span className="lab" style={{ margin: 0 }}>영상 길이</span>
        <span style={{ fontSize: 15 }}><b style={{ fontSize: 18, color: 'var(--ind)' }}>{fmtSec(v)}</b> <small className="hint">(장면 {p.scenes}개 · 끝 화면 3초 포함)</small></span>
      </div>
      <div style={{ position: 'relative', padding: '18px 0 2px' }}>
        <span aria-hidden="true" style={{ position: 'absolute', top: 0, left: pos(rec), transform: 'translateX(-50%)', fontSize: 11.5, fontWeight: 900, color: '#B07A00', whiteSpace: 'nowrap' }}>▼ 권장 {fmtSec(rec)}</span>
        <input type="range" min={LEN_MIN} max={LEN_MAX} step={1} value={v} aria-label="영상 길이(초)"
          onChange={(e) => onChange(clampLen(+e.target.value))}
          style={{ width: '100%', accentColor: 'var(--ind)', height: 28, margin: 0 }} />
        <div style={{ position: 'relative', height: 16, fontSize: 12, color: 'var(--sub)' }}><span style={{ position: 'absolute', left: 0 }}>15초</span><span style={{ position: 'absolute', left: pos(60), transform: 'translateX(-50%)' }}>1분</span><span style={{ position: 'absolute', right: 0 }}>2분</span></div>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn" style={{ ...btn, background: '#FFF4CC', borderColor: '#E9C45A', fontWeight: 900 }} onClick={() => onChange(rec)}>⭐ 권장 길이로 ({fmtSec(rec)})</button>
        <button type="button" className="btn" style={btn} onClick={() => onChange(clampLen(v - 5))} aria-label="5초 줄이기">−5초</button>
        <button type="button" className="btn" style={btn} onClick={() => onChange(clampLen(v + 5))} aria-label="5초 늘리기">+5초</button>
      </div>
      {fit && <p className={fit.bad ? 'warn' : 'gemOk'} style={{ margin: 0 }}>{fit.t}</p>}
      {v > 60 && <p className="hint" style={{ margin: 0 }}>1분이 넘으면 끝까지 안 보는 사람이 많아요. 홍보 쇼츠는 30~60초를 권해요.</p>}
    </div>
  );
}
