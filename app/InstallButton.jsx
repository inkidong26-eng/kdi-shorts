'use client';
// 앱으로 설치하기 (PWA)
// - 안드로이드·PC 크롬/엣지: 설치 창 버튼
// - 아이폰·아이패드 사파리: "공유 → 홈 화면에 추가" 안내
// - 이미 앱으로 열었거나 카카오톡 안이면 숨김 (카톡은 KakaoEscape가 안내)
import { useEffect, useState } from 'react';

export default function InstallButton() {
  const [mode, setMode] = useState(null); // null | 'prompt' | 'ios' | 'done'
  const [evt, setEvt] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (standalone || /KAKAOTALK/i.test(ua)) return;
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) { setMode('ios'); return; }
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); setMode('prompt'); };
    const onDone = () => { setEvt(null); setMode('done'); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onDone);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onDone); };
  }, []);

  if (mode === 'done') return <p className="toast" role="status">홈 화면에 추가됐어요 ✓ 다음부터는 KDI 아이콘으로 여세요.</p>;
  if (mode === 'prompt') {
    return (
      <button type="button" className="btn install" onClick={async () => {
        if (!evt) return;
        evt.prompt();
        try { const r = await evt.userChoice; if (r.outcome === 'accepted') setMode('done'); } catch (e) { /* 창 닫음 */ }
        setEvt(null);
      }}>📲 앱으로 설치하기</button>
    );
  }
  if (mode === 'ios') {
    return (
      <div className="iosGuide">
        <button type="button" className="btn install" aria-expanded={open} onClick={() => setOpen(!open)}>📲 홈 화면에 앱으로 추가하기</button>
        {open && (
          <ol className="hint">
            <li>사파리 아래쪽 <b>공유 버튼(⬆)</b>을 눌러요.</li>
            <li><b>“홈 화면에 추가”</b>를 골라요.</li>
            <li>오른쪽 위 <b>“추가”</b>를 누르면 KDI 아이콘이 생겨요.</li>
          </ol>
        )}
      </div>
    );
  }
  return null;
}
