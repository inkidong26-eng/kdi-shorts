'use client';
// 서비스워커 등록 (설치 조건 + 인터넷 끊김 안내). 저장(캐시)은 하지 않음
import { useEffect } from 'react';
export default function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* 등록 실패해도 사이트는 그대로 작동 */ });
    }
  }, []);
  return null;
}
