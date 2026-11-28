// API 공통: 로그인 확인 + 회원 정보 + 관리자 여부
import { authEnabled, providers, sessionFrom, isAdminEmail, KAKAO_PLACEHOLDER } from './auth';
import { getProfile } from './member';

export const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function who(req) {
  if (!authEnabled()) return { enabled: false };
  const s = await sessionFrom(req);
  if (!s || !s.user) return { enabled: true, user: null };
  const u = s.user;
  let profile = null;
  try { profile = await getProfile(u.id); } catch { profile = null; }
  return {
    enabled: true,
    user: u,
    profile,
    placeholderEmail: KAKAO_PLACEHOLDER.test(u.email || ''),
    admin: isAdminEmail(u.email, u.emailVerified),
  };
}

export { providers };
