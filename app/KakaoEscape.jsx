'use client';
// 카카오톡 안에서 열렸을 때: 설치·영상 저장이 잘 안 되므로 크롬/사파리로 열기 안내
import { useEffect, useState } from 'react';

export function externalUrl(href, ua) {
  if (/Android/i.test(ua)) {
    const u = new URL(href);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
  }
  return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(href);
}

export default function KakaoEscape() {
  const [ua, setUa] = useState('');
  useEffect(() => { if (/KAKAOTALK/i.test(navigator.userAgent)) setUa(navigator.userAgent); }, []);
  if (!ua) return null;
  const android = /Android/i.test(ua);
  return (
    <div className="kakao" role="note">
      <span>카카오톡 안에서는 영상 저장·앱 설치가 잘 안 돼요.</span>
      <a className="btn" href={externalUrl(window.location.href, ua)}>{android ? '크롬으로 열기' : '사파리로 열기'}</a>
    </div>
  );
}
