// 사진 넘김 결과 기록 (사진·이름·글·IP·회원 정보는 받지도 저장하지도 않음)
// 받는 것: 무슨 일(정해진 이름만) · 넣은 개수 · 넘어온 개수 · 저장 방식 · 브라우저 종류(서버가 대략 분류)
// 보관: 서버 기록(1시간) + kdi_diag 표(30일 뒤 자동 삭제)
import { db } from '../../../lib/db';
export const runtime = 'nodejs';

const EVENTS = new Set(['store-save-fail', 'lab-load-ok', 'lab-load-missing', 'lab-save-fail']);
const WAYS = new Set(['', 'blob', 'buf', 'fail']);
const hits = new Map(); // 같은 곳에서 1분 20번까지만 (서버 한 대 기준, 남용 방지)

function browserOf(ua) {
  const dev = /iPhone|iPad|iPod/.test(ua) ? '아이폰' : /Android/.test(ua) ? '안드로이드' : /Macintosh|Windows|Linux|CrOS/.test(ua) ? '컴퓨터' : '기타';
  const app = /KAKAOTALK/i.test(ua) ? '카카오톡' : /NAVER/i.test(ua) ? '네이버앱' : /SamsungBrowser/.test(ua) ? '삼성인터넷'
    : /CriOS|Chrome\//.test(ua) ? '크롬' : /FxiOS|Firefox/.test(ua) ? '파이어폭스' : /EdgiOS|Edg\//.test(ua) ? '엣지'
    : /Safari\//.test(ua) && /Version\//.test(ua) ? '사파리' : /AppleWebKit/.test(ua) ? '앱 안 브라우저' : '기타';
  return `${dev} ${app}`;
}

export async function POST(req) {
  try {
    const key = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'x';
    const now = Date.now(); const h = hits.get(key) || [];
    const recent = h.filter((t) => now - t < 60000); recent.push(now); hits.set(key, recent);
    if (hits.size > 5000) hits.clear();
    if (recent.length > 20) return new Response(null, { status: 204 });
    const text = await req.text();
    if (text.length > 300) return new Response(null, { status: 204 });
    const b = JSON.parse(text || '{}');
    if (!EVENTS.has(b.ev)) return new Response(null, { status: 204 });
    const n = (v) => Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));
    const want = n(b.want), got = n(b.got), way = WAYS.has(b.way) ? b.way : '';
    const br = browserOf(req.headers.get('user-agent') || '');
    console.log(`[diag] ${b.ev} 넣은 ${want} · 넘어온 ${got}${way ? ' · ' + way : ''} · ${br}`);
    const d = db();
    if (d) {
      await d.query('insert into kdi_diag (ev, want, got, way, browser) values ($1, $2, $3, $4, $5)', [b.ev, want, got, way, br]);
      if (Math.random() < 0.05) await d.query("delete from kdi_diag where created_at < now() - interval '30 days'");
    }
  } catch { /* 기록 실패는 무시 */ }
  return new Response(null, { status: 204 });
}
