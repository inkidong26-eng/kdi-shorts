'use client';
// Gemini로 AI 이미지 만들기 도우미 (서버 연결 없음 · 비용 0원)
// 장면 고르기 → 한글 프롬프트 자동 작성 → [복사하고 Gemini 열기] → 만든 이미지를 복사해 와서 [붙여넣기]
import { useEffect, useRef, useState } from 'react';
import Icon from '../Icon';
import { makePrompt, sceneList, isEventKind } from '../../lib/scene-prompts';

// 장면 글은 lib/scene-prompts.js 한 곳에서 관리 (업종·행사별 장면 5개)
export { makePrompt };
// '자랑 한 줄'이 문장이면(…해요, …다) 제품 이름 자리에 넣지 않고 업종 기본 이름을 씀
export function productName(line, fallback) {
  const t = (line || '').trim().replace(/[.!?。~]+$/, '');
  if (t && t.length <= 15 && !/(요|다|죠|까|네|세요|해|함)$/.test(t) && !/[,!?]/.test(t)) return t;
  return fallback || '';
}

// 제품 모양이 그대로여야 하는 업종: 내 사진 같이 올리기를 처음부터 켜 둠
const PRODUCT_KINDS = ['food', 'cosmetics', 'farm', 'shop'];

export default function GeminiHelper({ industry, sub, goal, indName, defaultProduct, product, name, aspect, onPaste }) {
  const scenes = sceneList(industry, sub);
  const ev = isEventKind(industry);
  const productKind = !ev && PRODUCT_KINDS.includes(industry);
  const [open, setOpen] = useState(false);
  const [scene, setScene] = useState(scenes[0][0]);
  const [flash, setFlash] = useState('');
  const first = useRef(true);
  useEffect(() => { setScene(scenes[0][0]);
    if (first.current) { first.current = false; return undefined; }
    setFlash(indName ? `✓ ${indName.replace(/^\P{L}+\s*/u, '')}에 맞게 장면·프롬프트를 바꿨어요` : '✓ 업종에 맞게 바꿨어요');
    const tm = setTimeout(() => setFlash(''), 3500); return () => clearTimeout(tm); }, [industry, sub]); // eslint-disable-line react-hooks/exhaustive-deps

  const [withPhoto, setWithPhoto] = useState(productKind);
  useEffect(() => { setWithPhoto(productKind); }, [industry]); // eslint-disable-line react-hooks/exhaustive-deps
  const [text, setText] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => { try { setOpen(localStorage.getItem('kdi-gemini-open') === '1'); } catch (e) { /* 저장소 없음 */ } }, []);
  useEffect(() => { setText(makePrompt({ industry, sub, scene, goal, product: productName(product, defaultProduct), aspect, withPhoto, defaultProduct })); setDone(''); }, [industry, sub, scene, goal, product, name, aspect, withPhoto, defaultProduct]);
  const cur = scenes.find(([k]) => k === scene) || scenes[0];

  const toggle = () => { const v = !open; setOpen(v); try { localStorage.setItem('kdi-gemini-open', v ? '1' : '0'); } catch (e) { /* 저장소 없음 */ } };

  async function copyAndOpen() {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* 복사 막힘 */ }
    window.open('https://gemini.google.com/app', '_blank', 'noopener');
    setDone(ok ? '✓ 복사했어요. Gemini 입력칸에 붙여 넣고 보내세요.' : '복사가 안 됐어요. 위 글을 길게 눌러(또는 드래그해) 복사해 주세요.');
  }

  return (
    <div className={'gem' + (flash ? ' gemFlash' : '')}>
      {flash && <p className="gemFlashMsg" role="status">{flash}</p>}
      <button type="button" className="gemHead" aria-expanded={open} onClick={toggle}>
        <span className="gemTitle"><Icon name="spark" size={20} style={{ color: '#7A5AF8', flex: 'none' }} /><span>Gemini로 AI 이미지 만들기<small>무료 · 내 구글 계정 · {goal === 'poster' ? '포스터용 사진' : '영상용 장면'}</small></span></span>
        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="gemBody">
          <span className="gemLabel">① {indName ? `${indName}에 어울리는 장면` : '어떤 장면이 필요하세요?'}</span>
          <div className="row">
            {scenes.map(([k, l]) => (
              <button key={k} type="button" className={'pill' + (scene === k ? ' on' : '')} aria-pressed={scene === k} onClick={() => setScene(k)}>{l}</button>
            ))}
          </div>
          {cur && cur[2] && <p className="gemDesc">👉 {cur[1]}: {cur[2]}</p>}
          <label className="gemCheck"><input type="checkbox" checked={withPhoto} onChange={(e) => setWithPhoto(e.target.checked)} /> {ev ? '내 사진을 Gemini에 같이 올릴게요 (장소·분위기 살리기)' : '내 사진을 Gemini에 같이 올릴게요 (제품·공간 그대로, 배경만 바꾸기)'}</label>
          {withPhoto && !ev && <p className="gemDesc">📎 Gemini 입력칸의 <b>＋</b>를 눌러 내 {productKind ? '제품' : '가게'} 사진을 함께 올려 주세요. 제품 모양은 그대로, 배경만 바뀌어요. 사진이 없으면 체크를 끄세요.</p>}
          <span className="gemLabel">② 프롬프트 <small className="hint">(고른 업종·장면으로 자동 작성 · 고쳐 써도 돼요)</small></span>
          <textarea className="gemText" rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="Gemini에 보낼 프롬프트" />
          <button type="button" className="btn gemGo" onClick={copyAndOpen}><Icon name="copy" size={18} />복사하고 Gemini 열기<Icon name="external" size={16} /></button>
          {done && <p className="gemOk" role="status">{done}</p>}
          <span className="gemLabel">③ 만든 이미지 가져오기</span>
          <ol className="hint gemSteps">
            <li>Gemini 이미지에서 <b>PC는 오른쪽 클릭 → 이미지 복사</b>, <b>휴대폰은 길게 눌러 복사</b></li>
            <li>여기로 돌아와 아래 버튼을 누르세요 (PC는 <b>Ctrl+V</b>도 돼요)</li>
          </ol>
          <button type="button" className="btn gemPaste" onClick={onPaste}><Icon name="paste" size={18} />복사한 이미지 붙여넣기</button>
          <p className="hint">복사가 안 되는 앱이면 사진첩에 저장한 뒤 위 <b>사진</b> 칸으로 넣어 주세요.</p>
        </div>
      )}
    </div>
  );
}
