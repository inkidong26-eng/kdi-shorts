'use client';
// 머리 띠 (한 줄): ▶ + KDI SHORTS + 작은 소개 / 오른쪽 [?] 사용 설명 · [← 이전]·[내 정보]
// 화면을 내려도 맨 위에 붙어 있음. 진행 단계는 머리 띠 아래 막대로 (n단계 · 이름  n / 4)
import { useEffect, useState } from 'react';
import Icon from './Icon';

const NAMES = ['로그인', '소스 넣기', '만들기', '완성'];

// back: { href, label } 또는 { onClick, label } · onHelp: [?] 버튼 · tag: 작은 소개 글
export default function Steps({ now, back, tag, onHelp }) {
  const [mini, setMini] = useState(false);
  useEffect(() => {
    let on = false;
    const f = () => { const y = window.scrollY || 0; const next = on ? y > 10 : y > 80; if (next !== on) { on = next; setMini(next); } };
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const showBar = now >= 2 && now <= NAMES.length; // 로그인 화면(첫 화면)에는 막대 없음
  return (
    <>
      <header className={'top top2' + (mini ? ' mini' : '')}>
        <a href="/" className="brand" aria-label="KDI SHORTS 처음으로">
          <span className="brandPlay"><Icon name="play" size={14} /></span>
          <span className="brandTxt"><span className="brandRow"><img src="/kdi-logo.svg" alt="KDI" width={64} height={28} /><b>SHORTS</b></span>
            <small className="topTag">{tag || '사진만 있으면 영상이 돼요'}</small></span>
        </a>
        <span className="topRight">
          {onHelp && <button type="button" className="topHelp" aria-label="사용 설명 보기" onClick={onHelp}>?</button>}
          {back && (back.href
            ? <a className="topBack" href={back.href}>{back.label || '← 이전'}</a>
            : <button type="button" className="topBack" onClick={back.onClick}>{back.label || '← 이전'}</button>)}
        </span>
      </header>
      {showBar && (
        <div className="stepBar" role="progressbar" aria-valuemin={1} aria-valuemax={NAMES.length} aria-valuenow={now} aria-label="진행 단계">
          <p><span>{now}단계 · {NAMES[now - 1]}</span><span>{now} / {NAMES.length}</span></p>
          <div><i style={{ width: `${(now / NAMES.length) * 100}%` }} /></div>
        </div>
      )}
    </>
  );
}
