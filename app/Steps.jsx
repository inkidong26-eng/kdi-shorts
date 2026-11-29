'use client';
// 상단 배너: ▶ + KDI 로고 + SHORTS + 한 줄 소개 + 진행 단계 + 오른쪽 위 [← 이전]
// 화면을 내려도 맨 위에 붙어 있고(sticky), 많이 내리면 한 줄로 얇아짐 (다시 맨 위로 오면 원래대로)
import { useEffect, useState } from 'react';
import Icon from './Icon';

const NAMES = ['로그인', '소스 넣기', '만들기', '완성'];

// back: { href, label } 또는 { onClick, label } — 없으면 버튼 없음
export default function Steps({ now, back, tag }) {
  const [mini, setMini] = useState(false);
  useEffect(() => {
    let on = false;
    const f = () => { const y = window.scrollY || 0; const next = on ? y > 10 : y > 80; if (next !== on) { on = next; setMini(next); } };
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const cur = now >= 1 && now <= NAMES.length ? `${now}/${NAMES.length} ${NAMES[now - 1]}` : '';
  return (
    <header className={'top' + (mini ? ' mini' : '')}>
      <a href="/" className="brand" aria-label="KDI SHORTS 처음으로">
        <span className="brandPlay"><Icon name="play" size={14} /></span>
        <img src="/kdi-logo.svg" alt="KDI" width={64} height={28} />
        <b>SHORTS</b>
      </a>
      <span className="tag">{tag || '홍보 쇼츠 영상 바로 만들기'}</span>
      {cur && <span className="miniStep" aria-hidden={!mini}>{cur}</span>}
      {back && (back.href
        ? <a className="topBack" href={back.href}>{back.label || '← 이전'}</a>
        : <button type="button" className="topBack" onClick={back.onClick}>{back.label || '← 이전'}</button>)}
      {now > 0 && (
        <nav className="steps" aria-label="진행 단계">
          {NAMES.map((n, i) => (
            <span key={n} className="stepWrap">
              {i > 0 && <span className="arrow" aria-hidden="true">→</span>}
              <span className={'step' + (i + 1 === now ? ' on' : '') + (i + 1 < now ? ' done' : '')} aria-current={i + 1 === now ? 'step' : undefined}>
                {i + 1 < now ? '✓' : i + 1} {n}
              </span>
            </span>
          ))}
        </nav>
      )}
    </header>
  );
}
