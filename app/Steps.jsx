// 상단 배너: ▶ + KDI 로고 + SHORTS + 한 줄 소개 + 진행 단계(로그인 → 소스 넣기 → 만들기 → 완성)
import Icon from './Icon';

const NAMES = ['로그인', '소스 넣기', '만들기', '완성'];

export default function Steps({ now }) {
  return (
    <header className="top">
      <a href="/" className="brand" aria-label="KDI SHORTS 처음으로">
        <span className="brandPlay"><Icon name="play" size={14} /></span>
        <img src="/kdi-logo.svg" alt="KDI" width={64} height={28} />
        <b>SHORTS</b>
      </a>
      <span className="tag">홍보 쇼츠 영상 바로 만들기</span>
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
    </header>
  );
}
