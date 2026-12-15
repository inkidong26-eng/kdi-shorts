// 내 정보: GET 상태·남은 횟수 / POST 가입·이름 수정 / DELETE 회원 탈퇴
import { who, json, providers } from '../../../lib/guard';
import { quota, saveProfile, withdraw, pendingCount } from '../../../lib/member';
import { pinStatus } from '../../../lib/pin-plugin';
export const runtime = 'nodejs';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET(req) {
  const w = await who(req);
  if (!w.enabled) return json(200, { enabled: false });
  // 회원 기능이 켜지면 수업 코드 입장은 닫음 (비상시 LEGACY_CODE_ENTRY=1 로 다시 열 수 있음)
  const contact = String(process.env.ADMIN_EMAILS || '').split(/[,\s]+/).filter(Boolean)[0] || '';
  const base = { enabled: true, providers: providers(), legacyCode: process.env.LEGACY_CODE_ENTRY === '1', contact };
  if (!w.user) return json(200, { ...base, loggedIn: false });
  let q = null, pin = null;
  try { if (w.profile) q = await quota(w.user.id); } catch { q = null; }
  try { pin = await pinStatus(w.user.id); } catch { pin = null; }
  let adminPending = null;
  if (w.admin) { try { adminPending = await pendingCount(); } catch { adminPending = null; } }
  return json(200, {
    ...base,
    loggedIn: true,
    email: w.placeholderEmail ? (w.profile && w.profile.contact_email) || '' : w.user.email,
    needEmail: w.placeholderEmail,
    suggestName: w.user.name || '',
    profile: w.profile ? { name: w.profile.name, classCode: w.profile.class_code, status: w.profile.status } : null,
    quota: q,
    admin: w.admin,
    adminPending,
    pin,
  });
}

export async function POST(req) {
  const w = await who(req);
  if (!w.enabled || !w.user) return json(401, { ok: false, error: '먼저 로그인해 주세요.' });
  let b;
  try { b = await req.json(); } catch { return json(400, { ok: false, error: '요청을 읽지 못했어요.' }); }
  const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  if (name.length < 2) return json(400, { ok: false, error: '이름을 2글자 이상 적어 주세요.' });
  if (!w.profile && !(b.agreeTerms && b.agreePrivacy && b.agreeAge)) return json(400, { ok: false, error: '필수 동의 3가지에 모두 체크해 주세요.' });
  let contactEmail = null;
  if (w.placeholderEmail) {
    contactEmail = String(b.contactEmail || '').trim().toLowerCase().slice(0, 120);
    if (!EMAIL.test(contactEmail)) return json(400, { ok: false, error: '연락받을 이메일을 정확히 적어 주세요.' });
  }
  const classCode = String(b.classCode || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 20) || null;
  try { await saveProfile(w.user.id, { name, contactEmail, classCode }); }
  catch { return json(503, { ok: false, error: '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.' }); }
  return json(200, { ok: true });
}

export async function DELETE(req) {
  const w = await who(req);
  if (!w.enabled || !w.user) return json(401, { ok: false, error: '먼저 로그인해 주세요.' });
  let b = {};
  try { b = await req.json(); } catch { /* 빈 요청 */ }
  if (b.confirm !== '탈퇴') return json(400, { ok: false, error: "확인 칸에 '탈퇴'라고 적어 주세요." });
  try { await withdraw(w.user.id); }
  catch { return json(503, { ok: false, error: '탈퇴 처리를 하지 못했어요. 잠시 뒤 다시 해 주세요.' }); }
  return json(200, { ok: true });
}
