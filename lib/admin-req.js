// 요청을 보낸 사람이 로그인한 관리자(ADMIN_EMAILS)인지 — 강사 코드 대신 관리자 로그인으로 강사 모드
import { authEnabled, sessionFrom, isAdminEmail } from './auth';
export async function isAdminRequest(req) {
  if (!authEnabled()) return false;
  try { const s = await sessionFrom(req); return !!(s && s.user && isAdminEmail(s.user.email, s.user.emailVerified)); } catch { return false; }
}
