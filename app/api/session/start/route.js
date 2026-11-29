// F-01 접속 코드 입장
// 1주차: 코드 목록을 환경 변수 ACCESS_CODES 로 받음. 예) "NW1203:3:2026-12-31,KD0101:3"
//   형식: 코드:1인하루횟수[:만료일 YYYY-MM-DD]
// 4주차: Neon access_codes 테이블로 옮김 (PRD 16-1).
import { issueToken } from '../../../../lib/session-token';
import { authEnabled } from '../../../../lib/auth';
export const runtime = 'nodejs';

function parseCodes() {
  const raw = process.env.ACCESS_CODES || 'KD0101:3';
  const map = new Map();
  for (const part of raw.split(/[,\s]+/)) { // 쉼표·줄바꿈·공백 어느 것으로 나눠도 됨
    const [code, limit, until] = part.trim().split(':');
    if (code) map.set(code.toUpperCase(), { limit: Number(limit) || 3, until: until || null });
  }
  return map;
}

export async function POST(req) {
  // 회원 기능이 켜져 있으면 코드 입장은 닫음 (모두 이메일 로그인). 비상시 LEGACY_CODE_ENTRY=1
  if (authEnabled() && process.env.LEGACY_CODE_ENTRY !== '1') return Response.json({ ok: false, error: '이제 이메일로 로그인해서 시작해요. 첫 화면을 새로 열어 주세요.' }, { status: 403 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: false, error: '요청을 읽지 못했어요.' }, { status: 400 }); }
  const code = String(body.code || '').trim().toUpperCase();
  const name = String(body.name || '').trim().slice(0, 40);
  if (!code || !name) return Response.json({ ok: false, error: '접속 코드와 상호(제품명)를 모두 적어 주세요.' }, { status: 400 });

  const info = parseCodes().get(code);
  if (!info) return Response.json({ ok: false, error: '없는 코드예요. 강사님께 코드를 다시 확인해 주세요.' }, { status: 404 });
  if (info.until && new Date(info.until + 'T23:59:59+09:00') < new Date()) {
    return Response.json({ ok: false, error: '이 코드는 기간이 끝났어요. 강사님께 새 코드를 받아 주세요.' }, { status: 410 });
  }
  // 1주차: 남은 횟수는 코드의 하루 한도를 그대로 돌려줌. 사용량 차감은 4주차(DB)에서.
  const sessionId = issueToken(); // 서명된 입장 표 (AI 목소리 사용 확인용)
  return Response.json({ ok: true, sessionId, remaining: info.limit });
}
