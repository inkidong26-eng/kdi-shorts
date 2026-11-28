'use client';
// 브라우저용 로그인 도구 (같은 주소의 /api/auth 사용)
import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';
export const authClient = createAuthClient({ plugins: [emailOTPClient()] });

export async function getMe() {
  try { const r = await fetch('/api/me', { cache: 'no-store' }); return await r.json(); } catch { return { enabled: false, offline: true }; }
}
