// 로그인 (Better Auth · 앱 안에서 실행). 구글·카카오 키가 Vercel 설정에 있을 때만 그 버튼이 켜짐
// 환경 변수: DATABASE_URL, BETTER_AUTH_SECRET (필수) · BETTER_AUTH_URL (실제 주소)
//   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET · KAKAO_CLIENT_ID / KAKAO_CLIENT_SECRET · KAKAO_EMAIL=1(카카오 이메일 동의 승인 후)
//   SMTP_USER / SMTP_PASS (인증번호 메일 보내는 Gmail + 앱 비밀번호)
//   ENABLE_TEST_LOGIN=1 (시험용 주소에서만: 메일 설정이 없으면 인증번호가 항상 123456)
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { pinPlugin } from './pin-plugin';
import { db } from './db';
import { mailReady, sendOtpMail } from './mail';

const env = (k) => String(process.env[k] || '').trim();

export function authEnabled() {
  return !!(db() && env('BETTER_AUTH_SECRET'));
}

export function providers() {
  return {
    google: !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET')),
    kakao: !!env('KAKAO_CLIENT_ID'),
    test: env('ENABLE_TEST_LOGIN') === '1',
    email: mailReady() || env('ENABLE_TEST_LOGIN') === '1',
    mail: mailReady(),
  };
}

// 카카오에서 이메일을 못 받은 경우 쓰는 자리표시 주소 (가입 화면에서 진짜 이메일을 따로 받음)
export const KAKAO_PLACEHOLDER = /@users\.kakao\.local$/;

function baseURL() {
  if (env('BETTER_AUTH_URL')) return env('BETTER_AUTH_URL');
  if (env('VERCEL_BRANCH_URL')) return 'https://' + env('VERCEL_BRANCH_URL');
  if (env('VERCEL_URL')) return 'https://' + env('VERCEL_URL');
  return 'http://localhost:3100';
}

export function authOptions() {
  const social = {};
  if (providers().google) {
    social.google = { clientId: env('GOOGLE_CLIENT_ID'), clientSecret: env('GOOGLE_CLIENT_SECRET'), prompt: 'select_account' };
  }
  if (providers().kakao) {
    const withEmail = env('KAKAO_EMAIL') === '1';
    social.kakao = {
      clientId: env('KAKAO_CLIENT_ID'),
      clientSecret: env('KAKAO_CLIENT_SECRET') || undefined,
      disableDefaultScope: true,
      scope: withEmail ? ['profile_nickname', 'account_email'] : ['profile_nickname'],
      mapProfileToUser: (p) => {
        const a = (p && p.kakao_account) || {};
        const ok = a.email && a.is_email_valid && a.is_email_verified;
        return ok ? {} : { email: `kakao-${p.id}@users.kakao.local`, emailVerified: false };
      },
    };
  }
  const origins = [baseURL(), 'https://shorts.kdi.run'];
  if (env('VERCEL_URL')) origins.push('https://' + env('VERCEL_URL'));
  if (env('VERCEL_BRANCH_URL')) origins.push('https://' + env('VERCEL_BRANCH_URL'));
  return {
    appName: 'KDI SHORTS',
    database: db(),
    secret: env('BETTER_AUTH_SECRET'),
    baseURL: baseURL(),
    trustedOrigins: origins,
    emailAndPassword: { enabled: false },
    plugins: [emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      rateLimit: { window: 60, max: 3 },
      // 시험용 주소에서 메일 설정이 없을 때만: 인증번호를 123456으로 고정 (실제 사이트에는 ENABLE_TEST_LOGIN이 없음)
      generateOTP: () => (!mailReady() && providers().test ? '123456' : undefined),
      async sendVerificationOTP({ email, otp }) {
        if (!mailReady()) { if (providers().test) return; throw new Error('mail-not-configured'); }
        await sendOtpMail(email, otp);
      },
    }), pinPlugin()],
    socialProviders: social,
    account: { accountLinking: { enabled: true, trustedProviders: ['google'] } },
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 }, // 90일 유지, 하루 한 번 쓰면 다시 90일로 연장
    rateLimit: { enabled: true, window: 60, max: 60 },
  };
}

export function getAuth() {
  if (!authEnabled()) return null;
  if (!globalThis.__kdiAuth) globalThis.__kdiAuth = betterAuth(authOptions());
  return globalThis.__kdiAuth;
}

// 요청에서 로그인한 사람 찾기 (없으면 null)
export async function sessionFrom(req) {
  const a = getAuth();
  if (!a) return null;
  try { return (await a.api.getSession({ headers: req.headers })) || null; } catch { return null; }
}

export function isAdminEmail(email, verified) {
  const list = env('ADMIN_EMAILS').toLowerCase().split(/[,\s]+/).filter(Boolean);
  const e = String(email || '').toLowerCase();
  if (!e || !list.includes(e)) return false;
  return !!verified || providers().test; // 시험 로그인(시험용 주소에서만)은 이메일 확인 없이 허용
}
