'use client';
// Gemini로 AI 이미지 만들기 도우미 (서버 연결 없음 · 비용 0원)
// 장면 고르기 → 한글 프롬프트 자동 작성 → [복사하고 Gemini 열기] → 만든 이미지를 복사해 와서 [붙여넣기]
import { useEffect, useState } from 'react';
import Icon from '../Icon';

const SCENES = [['hero', '제품 돋보이게'], ['place', '가게 분위기'], ['making', '만드는 모습'], ['ingredient', '원료·재료'], ['season', '계절·선물']];

const DEFAULT_P = { food: '우리 가게 대표 메뉴', cosmetics: '우리 공방 대표 제품', farm: '우리 농장 대표 농산물', shop: '우리 가게 대표 상품', service: '우리 가게 대표 서비스', stay: '우리 숙소' };

// 받침에 맞춰 조사 붙이기 (이/가, 을/를)
function josa(word, a, b) {
  const c = word.trim().slice(-1).charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return word + a;
  return word + ((c - 0xac00) % 28 ? a : b);
}

const T = {
  food: {
    hero: (p) => `${josa(p, '이', '가')} 나무 테이블 위에 먹음직스럽게 놓인 모습. 김이 살짝 오르고, 창가의 따뜻한 햇살이 비스듬히 들어와요.`,
    place: () => `아늑한 동네 가게 내부. 따뜻한 조명과 깔끔한 테이블, 들어가 앉고 싶어지는 분위기.`,
    making: (p) => `주방에서 ${josa(p, '을', '를')} 정성껏 만드는 손 클로즈업. 재료가 가지런히 정돈된 생동감 있는 순간.`,
    ingredient: (p) => `${p}에 들어가는 신선한 재료들이 보기 좋게 놓인 모습. 밝고 깨끗한 배경.`,
    season: (p) => `계절감이 느껴지는 창가 자리에 놓인 ${p}. 포근하고 따뜻한 분위기.`,
  },
  cosmetics: {
    hero: (p) => `${p} 용기가 나무 테이블 위에 놓인 고급스러운 제품 사진. 아침 햇살이 비스듬히 비치고, 주변에 초록 잎과 꽃잎이 조금 흩어져 있어요.`,
    place: () => `작은 공방 내부. 선반에 제품이 가지런히 놓여 있고, 따뜻한 조명이 비춰요.`,
    making: (p) => `작업대 위 유리 그릇에서 ${josa(p, '을', '를')} 만드는 손 클로즈업. 오일 병과 원료가 정돈되어 있어요.`,
    ingredient: (p) => `${p}의 원료가 되는 자연 재료(잎, 꽃잎, 오일 방울)가 흰 천 위에 정돈된 모습.`,
    season: (p) => `리본으로 선물 포장한 ${p}. 겨울 창가, 포근한 니트와 따뜻한 햇살.`,
  },
  farm: {
    hero: (p) => `${josa(p, '이', '가')} 깨끗한 나무 상자에 담긴 모습. 싱싱하고 윤기가 흐르며 햇살이 비쳐요.`,
    place: () => `넓은 밭과 파란 하늘이 보이는 시골 풍경. 맑은 아침.`,
    making: (p) => `농부의 손이 ${josa(p, '을', '를')} 수확하는 클로즈업. 흙과 잎이 살아 있는 느낌.`,
    ingredient: (p) => `${josa(p, '을', '를')} 잘라 단면이 보이게 놓은 모습. 신선하고 먹음직스럽게.`,
    season: (p) => `선물 상자에 담긴 ${p}. 리본과 보자기, 명절 선물 느낌.`,
  },
  shop: {
    hero: (p) => `${josa(p, '이', '가')} 깔끔한 진열대 위에 돋보이게 놓인 모습. 밝고 화사한 조명.`,
    place: () => `아기자기한 동네 매장 내부. 상품이 가지런히 진열되어 있고, 들어가 보고 싶어지는 분위기.`,
    making: (p) => `${josa(p, '을', '를')} 정성껏 포장하는 손 클로즈업. 리본과 포장지가 정돈되어 있어요.`,
    ingredient: (p) => `${p}의 소재와 디테일이 잘 보이는 클로즈업. 깨끗한 배경.`,
    season: (p) => `리본으로 선물 포장한 ${p}. 계절감이 느껴지는 따뜻한 분위기.`,
  },
  service: {
    hero: (p) => `${p}의 결과가 돋보이는 깔끔하고 밝은 장면. 전문적이고 믿음직한 느낌.`,
    place: () => `깨끗하고 밝은 가게 내부. 정돈된 도구와 따뜻한 조명.`,
    making: (p) => `전문가의 손이 ${josa(p, '을', '를')} 진행하는 클로즈업. 집중하는 순간, 얼굴은 보이지 않게.`,
    ingredient: (p) => `${p}에 쓰는 도구와 재료가 가지런히 정돈된 모습. 밝고 깨끗한 배경.`,
    season: () => `계절 분위기로 꾸민 가게 공간. 포근하고 따뜻한 조명.`,
  },
  stay: {
    hero: (p) => `${p}의 아늑한 모습. 창밖으로 자연 풍경이 보이고 햇살이 들어와요.`,
    place: () => `숙소 주변의 아름다운 자연 풍경. 맑은 하늘과 초록 나무.`,
    making: (p) => `${josa(p, '을', '를')} 즐기는 사람들의 손과 뒷모습. 즐겁고 여유로운 순간.`,
    ingredient: (p) => `${p}의 세심한 소품과 깨끗한 침구, 정돈된 공간.`,
    season: (p) => `계절이 느껴지는 ${p}. 노을빛이 따뜻하게 비쳐요.`,
  },
};

export function makePrompt({ industry, scene, product, name, aspect, withPhoto, defaultProduct }) {
  const ind = T[industry] ? industry : 'cosmetics';
  const p = (product || '').trim().replace(/[.!?。]+$/, '') || defaultProduct || DEFAULT_P[ind];
  const n = (name || '').trim() || '우리 가게';
  const shape = aspect === '16:9' ? '가로 16:9 비율' : '세로로 긴 9:16 비율';
  const head = withPhoto
    ? '함께 올린 사진 속 제품의 모양·색·라벨을 그대로 살리고, 배경과 분위기만 바꿔서 이미지를 만들어 줘.'
    : '이미지를 만들어 줘.';
  return `${head}\n${T[ind][scene](p, n)}\n${shape}, 사진처럼 사실적으로, 글자·로고 없이, 사람 얼굴은 나오지 않게. 홍보 쇼츠 영상의 한 장면으로 쓸 거예요.`;
}

export default function GeminiHelper({ industry, defaultProduct, product, name, aspect, onPaste }) {
  const [open, setOpen] = useState(false);
  const [scene, setScene] = useState('hero');
  const [withPhoto, setWithPhoto] = useState(false);
  const [text, setText] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => { try { setOpen(localStorage.getItem('kdi-gemini-open') === '1'); } catch (e) { /* 저장소 없음 */ } }, []);
  useEffect(() => { setText(makePrompt({ industry, scene, product, name, aspect, withPhoto, defaultProduct })); setDone(''); }, [industry, scene, product, name, aspect, withPhoto, defaultProduct]);

  const toggle = () => { const v = !open; setOpen(v); try { localStorage.setItem('kdi-gemini-open', v ? '1' : '0'); } catch (e) { /* 저장소 없음 */ } };

  async function copyAndOpen() {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* 복사 막힘 */ }
    window.open('https://gemini.google.com/app', '_blank', 'noopener');
    setDone(ok ? '✓ 복사했어요. Gemini 입력칸에 붙여 넣고 보내세요.' : '복사가 안 됐어요. 위 글을 길게 눌러(또는 드래그해) 복사해 주세요.');
  }

  return (
    <div className="gem">
      <button type="button" className="gemHead" aria-expanded={open} onClick={toggle}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="spark" size={20} style={{ color: '#7A5AF8' }} />Gemini로 AI 이미지 만들기 <small>(무료 · 내 구글 계정)</small></span>
        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="gemBody">
          <span className="gemLabel">① 어떤 장면이 필요하세요?</span>
          <div className="row">
            {SCENES.map(([k, l]) => (
              <button key={k} type="button" className={'pill' + (scene === k ? ' on' : '')} aria-pressed={scene === k} onClick={() => setScene(k)}>{l}</button>
            ))}
          </div>
          <label className="gemCheck"><input type="checkbox" checked={withPhoto} onChange={(e) => setWithPhoto(e.target.checked)} /> 내 제품 사진을 Gemini에 같이 올릴게요 (제품 그대로, 배경만 바꾸기)</label>
          <span className="gemLabel">② 프롬프트 <small className="hint">(상호·업종·자랑 한 줄로 자동 작성 · 고쳐 써도 돼요)</small></span>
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
