'use client';
// 업종 고르기: 대분류 10개 → 세부 업종 (검색 · 직접 입력). 고르면 분위기·목소리·배경음·예시 자막이 함께 맞춰짐 (lib/industries.js)
import { useState } from 'react';
import { GROUPS, CUSTOM, findIndustry, presetPatch, warnFor } from '../../lib/industries';

const MOOD_KO = { calm: '차분하게', lively: '경쾌하게', luxe: '고급스럽게', cute: '귀엽게', trendy: '트렌디하게', warm: '따뜻하게' };
const VOICE_KO = { Callirrhoe: '여성·밝은', Sulafat: '여성·따뜻한', Leda: '여성·부드러운', Kore: '여성·또렷한', Erinome: '여성·상큼한', Achernar: '여성·산뜻한', Gacrux: '여성·성숙한',
  Rasalgethi: '남성·밝은', Achird: '남성·친근한', Orus: '남성·부드러운', Iapetus: '남성·믿음직한', Zubenelgenubi: '남성·활기찬', Algenib: '남성·편안한', Puck: '남성·경쾌한' };

const CSS = `.indPick{display:flex;flex-direction:column;gap:10px}.indSearch{height:44px;border:1px solid var(--line2);border-radius:10px;padding:0 12px;font:inherit;font-size:15px}.indGroups{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.indG{min-height:46px;border:1px solid var(--line2);border-radius:12px;background:#fff;font:inherit;font-size:14.5px;font-weight:700;color:#2B3443;cursor:pointer;display:flex;align-items:center;gap:8px;padding:0 12px;text-align:left}.indG span{font-size:18px}.indG.has{border:2px solid var(--ind);color:var(--ind)}.indG.open{background:var(--navy3,#EAF0FA)}.indNow{color:var(--ind);font-weight:700}.indNow span{font-weight:400;color:var(--sub)}.indSubHead{margin:2px 0 0;font-size:14px;font-weight:700;color:var(--ind)}.indWarnKey{margin:0;font-size:13px;color:#7A4B00}.indNow{background:#F3F7FD;border-radius:10px;padding:9px 12px;margin:0}.indWarn{margin:0;font-size:13px;font-weight:700;color:#7A4B00;background:#FFF6E0;border-radius:8px;padding:7px 10px;line-height:1.5}`;

export default function IndustryPicker({ value, custom, onPick, goal }) {
  const cur = findIndustry(value);
  const [open, setOpen] = useState(cur ? cur.group.id : (value === 'custom' ? 'custom' : null));
  const [q, setQ] = useState('');
  const [text, setText] = useState(custom || '');
  const pick = (id) => { onPick(presetPatch(id)); setQ(''); };
  const query = q.trim();
  const hits = query ? GROUPS.flatMap((g) => g.subs.filter((s) => (g.label + ' ' + s.label).includes(query)).map((s) => ({ g, s }))) : [];
  const p = cur ? presetPatch(cur.sub.id) : (value === 'custom' ? presetPatch('custom', custom) : null);
  const warn = warnFor(value);
  const Sub = ({ s, g }) => (
    <button type="button" className={'pill' + (cur && cur.sub.id === s.id ? ' on' : '')} aria-pressed={!!cur && cur.sub.id === s.id} onClick={() => pick(s.id)}>
      {g ? g.icon + ' ' : ''}{s.label}{s.warn ? ' ⚠' : ''}
    </button>
  );
  return (
    <div className="indPick">
      <style>{CSS}</style>
      {p && (
        <p className="hint indNow">✓ 지금 고른 업종: {cur ? `${cur.group.label} › ${cur.sub.label}` : p.indKo} · 추천: {MOOD_KO[p.mood]} 분위기{goal === 'video' || !goal ? <>, {VOICE_KO[p.voice] || ''} 목소리</> : null} <span>(만들기 화면에서 바꿀 수 있어요)</span></p>
      )}
      <input type="search" className="indSearch" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 업종 검색 (예: 꽃, 고기, 학원)" aria-label="업종 검색" />
      {query ? (
        <div className="row">{hits.length ? hits.map(({ g, s }) => <Sub key={s.id} s={s} g={g} />) : <p className="hint">찾는 업종이 없어요. 아래 ✏️ 직접 입력을 써 주세요.</p>}</div>
      ) : null}
      <div className="indGroups">
        {[...GROUPS, CUSTOM].map((g) => {
          const on = open === g.id;
          const has = g.id === 'custom' ? value === 'custom' : !!cur && cur.group.id === g.id;
          return (
            <button key={g.id} type="button" className={'indG' + (on ? ' open' : '') + (has ? ' has' : '')} aria-expanded={on} onClick={() => { if (on) { setOpen(null); return; } setOpen(g.id); if (g.id !== 'custom' && !has && g.subs && g.subs[0]) pick(g.subs[0].id); }}>
              <span aria-hidden="true">{g.icon}</span>{g.label}
            </button>
          );
        })}
      </div>
      {query ? null : open === 'custom' ? (
        <div className="row" style={{ alignItems: 'center' }}>
          <input type="text" value={text} maxLength={20} onChange={(e) => setText(e.target.value)} placeholder="예: 전통주 양조장" style={{ flex: 1, minWidth: 0 }} aria-label="업종 직접 입력" />
          <button type="button" className="pill" onClick={() => onPick(presetPatch('custom', text))}>정하기</button>
        </div>
      ) : open ? (
        (() => { const og = GROUPS.find((g) => g.id === open); return (<>
          <p className="indSubHead">{og.icon} {og.label} 안에서 더 맞는 것을 골라 주세요</p>
          <div className="row">{og.subs.map((s) => <Sub key={s.id} s={s} />)}</div>
          {og.subs.some((s) => s.warn) && <p className="indWarnKey">⚠ 표시는 광고 문구를 조심할 업종이에요</p>}
        </>); })()
      ) : null}
      {warn && <p className="indWarn">⚠ {warn}</p>}
    </div>
  );
}
