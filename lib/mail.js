// 인증번호 메일 보내기 (Gmail SMTP · 앱 비밀번호)
// 환경 변수: SMTP_USER (보내는 Gmail 주소), SMTP_PASS (Gmail 앱 비밀번호 16자리)
import nodemailer from 'nodemailer';

const env = (k) => String(process.env[k] || '').trim();
export const mailReady = () => !!(env('SMTP_USER') && env('SMTP_PASS'));

let tx = null;
function transport() {
  if (!tx) {
    tx = nodemailer.createTransport({
      host: env('SMTP_HOST') || 'smtp.gmail.com',
      port: Number(env('SMTP_PORT')) || 465,
      secure: true,
      auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS').replace(/\s+/g, '') },
    });
  }
  return tx;
}

export async function sendOtpMail(to, otp) {
  const from = `KDI SHORTS <${env('SMTP_USER')}>`;
  await transport().sendMail({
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
}
