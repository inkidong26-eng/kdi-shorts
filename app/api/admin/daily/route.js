// 관리자: 날짜별 사용 (한국 시간 0~24시 기준)
// GET ?days=14 → 최근 N일 하루 합계 · GET ?date=YYYY-MM-DD → 그날 자세히 (수업 코드별 포함)
// 개수만 셈: 누가 무엇을 만들었는지(사진·글 내용)는 기록하지 않음
import { who, json } from '../../../../lib/guard';
import { db } from '../../../../lib/db';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KST = "(created_at at time zone 'Asia/Seoul')::date";
const KINDS = { video: '영상', poster: '포스터 저장', kit: '매체 그림 저장', ai: 'AI 글', join: '새 가입', fail: 'AI 실패' };

async function perDay(d, from, to) {
  const out = {};
  const add = (rows, k) => rows.forEach((r) => { const day = r.day.toISOString ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10); (out[day] = out[day] || {})[k] = Number(r.n); });
  const q = (sql) => d.query(sql, [from, to]).then((r) => r.rows).catch(() => []);
  add(await q(`select ${KST} as day, count(*) n from kdi_usage where ${KST} between $1 and $2 group by 1`), 'video');
  add(await q(`select ${KST} as day, count(*) n from kdi_profile where ${KST} between $1 and $2 group by 1`), 'join');
  add(await q(`select ${KST} as day, count(*) n from kdi_ops where ev = 'use-poster' and ${KST} between $1 and $2 group by 1`), 'poster');
  add(await q(`select ${KST} as day, count(*) n from kdi_ops where ev = 'use-kit' and ${KST} between $1 and $2 group by 1`), 'kit');
  add(await q(`select ${KST} as day, count(*) n from kdi_ops where ev like 'use-ai-%' and ${KST} between $1 and $2 group by 1`), 'ai');
  add(await q(`select ${KST} as day, count(*) n from kdi_ops where ev like 'ai-fail%' and ${KST} between $1 and $2 group by 1`), 'fail');
  return out;
}

export async function GET(req) {
  const w = await who(req);
  if (!w.enabled) return json(404, { ok: false, error: '회원 기능이 꺼져 있어요.' });
  if (!w.user) return json(401, { ok: false, error: '관리자 계정으로 로그인해 주세요.' });
  if (!w.admin) return json(403, { ok: false, error: '관리자만 볼 수 있어요.' });
  const d = db(); if (!d) return json(503, { ok: false, error: '기록을 불러오지 못했어요.' });
  const sp = new URL(req.url).searchParams;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
  const date = sp.get('date');
  try {
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return json(400, { ok: false, error: '날짜를 다시 골라 주세요.' });
      const day = (await perDay(d, date, date))[date] || {};
      const cls = await d.query(`select coalesce(nullif(p.class_code, ''), '(수업 코드 없음)') as code, count(*) n from kdi_usage u left join kdi_profile p on p.user_id = u.user_id
        where (u.created_at at time zone 'Asia/Seoul')::date = $1 group by 1 order by 2 desc limit 20`, [date]).then((r) => r.rows.map((x) => ({ code: x.code, n: Number(x.n) }))).catch(() => []);
      return json(200, { ok: true, today, date, day, classes: cls, kinds: KINDS });
    }
    const n = Math.min(60, Math.max(7, Number(sp.get('days')) || 14));
    const from = new Date(Date.parse(today) - (n - 1) * 864e5).toISOString().slice(0, 10);
    const by = await perDay(d, from, today);
    const days = []; for (let i = n - 1; i >= 0; i--) { const k = new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10); days.push({ date: k, ...(by[k] || {}) }); }
    return json(200, { ok: true, today, days, kinds: KINDS });
  } catch { return json(503, { ok: false, error: '기록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' }); }
}
