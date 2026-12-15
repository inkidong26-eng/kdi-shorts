// 인증번호 메일 보내기 (Gmail SMTP · 앱 비밀번호)
// 환경 변수: SMTP_USER (보내는 Gmail 주소), SMTP_PASS (Gmail 앱 비밀번호 16자리)
import nodemailer from 'nodemailer';

const env = (k) => String(process.env[k] || '').trim();
// 폰에서 넣을 때 섞이기 쉬운 것 정리: 띄어쓰기·보이지 않는 글자 제거, 구글 앱 비밀번호는 원래 모두 소문자라 소문자로
const INVIS = /[\s\u00A0\u200B-\u200D\u2060\uFEFF]/g;
const smtpUser = () => env('SMTP_USER').replace(INVIS, '').toLowerCase();
const smtpPass = () => env('SMTP_PASS').replace(INVIS, '').toLowerCase();
// 비밀 없이 모양만 (실패했을 때 원인 찾기용)
function shape() {
  const ru = String(process.env.SMTP_USER || ''), rp = String(process.env.SMTP_PASS || '');
  const p = smtpPass();
  return `메일주소: gmail.com으로 끝남 ${/@gmail\.com$/.test(smtpUser())}, 이상한 글자 섞임 ${new RegExp(INVIS.source).test(ru) || ru !== ru.trim()} / ` +
    `비밀번호: 원래 글자 수 ${rp.length}, 정리 후 ${p.length}(16이어야 함), 영어 소문자만 ${/^[a-z]+$/.test(p)}, 대문자 있었음 ${/[A-Z]/.test(rp)}, 띄어쓰기·숨은 글자 있었음 ${(rp.match(INVIS) || []).length}개`;
}
export const mailReady = () => !!(smtpUser() && smtpPass());

let tx = null;
function transport() {
  if (!tx) {
    tx = nodemailer.createTransport({
      host: env('SMTP_HOST') || 'smtp.gmail.com',
      port: Number(env('SMTP_PORT')) || 465,
      secure: true,
      auth: { user: smtpUser(), pass: smtpPass() },
    });
  }
  return tx;
}

export async function sendOtpMail(to, otp) {
  const from = `KDI SHORTS <${smtpUser()}>`;
  try { await transport().sendMail({
    from,
    to,
    subject: `[KDI SHORTS] 인증번호 ${otp}`,
    text: `KDI SHORTS 로그인 인증번호는 ${otp} 입니다.\n5분 안에 입력해 주세요.\n직접 요청하지 않았다면 이 메일은 무시해 주세요.`,
    html: `<div style="font-family:sans-serif;max-width:420px;margin:0 auto;padding:24px;border:1px solid #E1E6EF;border-radius:14px">
      <p style="margin:0 0 6px;font-weight:700;color:#22357E">KDI SHORTS</p>
      <p style="margin:0 0 16px;font-size:16px">로그인 인증번호예요.</p>
      <p style="margin:0 0 16px;font-size:34px;font-weight:900;letter-spacing:6px;color:#0B2F66">${otp}</p>
      <p style="margin:0;color:#5B6779;font-size:14px">5분 안에 입력해 주세요.<br>직접 요청하지 않았다면 이 메일은 무시해 주세요.</p></div>`,
  });
    console.log('[mail] 인증번호 메일 보냄');
  } catch (e) {
    console.warn('[mail] 메일 보내기 실패:', e && (e.code || e.message), '|', shape());
    tx = null; // 설정을 고쳤을 때 새로 연결하도록
    throw e;
  }
}

// 알림 메일 (추가 요청·승인·거절). 실패해도 요청·승인 자체는 그대로 처리됨
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export async function sendNoticeMail(to, subject, lines) {
  if (!mailReady() || !to) return false;
  try {
    await transport().sendMail({
      from: `KDI SHORTS <${smtpUser()}>`, to, subject: `[KDI SHORTS] ${subject}`,
      text: lines.join('\n') + '\n\nhttps://shorts.kdi.run',
      html: `<div style="font-family:sans-serif;max-width:440px;margin:0 auto;padding:24px;border:1px solid #F0DCCA;border-radius:16px;background:#FFF7EE">
        <p style="margin:0 0 8px;font-weight:900;color:#22357E">KDI SHORTS</p>
        ${lines.map((l) => `<p style="margin:0 0 8px;font-size:16px;color:#3B2A20">${esc(l)}</p>`).join('')}
        <p style="margin:16px 0 0"><a href="https://shorts.kdi.run" style="display:inline-block;background:#22357E;color:#fff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:12px">KDI SHORTS 열기</a></p></div>`,
    });
    console.log('[mail] 알림 메일 보냄:', subject.slice(0, 20));
    return true;
  } catch (e) { console.warn('[mail] 알림 메일 실패:', e && (e.code || e.message)); tx = null; return false; }
}
