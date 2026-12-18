'use client';
// 관리자: 📅 날짜별 사용 — 최근 14일 막대 · 달력으로 날짜 고르기 · 그날 자세히 (한국 시간 기준)
import { useEffect, useRef, useState } from 'react';

const ORDER = ['video', 'poster', 'kit', 'ai', 'join', 'fail'];
const dayName = (s) => { const [y, m, d] = String(s).split('-').map(Number); if (!d) return s; return `${m}/${d}(${'일월화수목금토'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`; }; // 폰 시간대와 상관없이 그 날짜 그대로
const total = (x) => (x.video || 0) + (x.poster || 0) + (x.kit || 0) + (x.ai || 0);

export default function Daily() {
  const [list, setList] = useState(null);
  const [pick, setPick] = useState('');
  const [one, setOne] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const bars = useRef(null);
  useEffect(() => { if (bars.current) bars.current.scrollLeft = bars.current.scrollWidth; }, [list]); // 좁은 화면: 오늘(맨 오른쪽)이 보이게

  useEffect(() => {
    fetch('/api/admin/daily?days=14', { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (!j.ok) { setErr(j.error || '불러오지 못했어요.'); return; }
      setList(j); setPick(j.today);
    }).catch(() => setErr('인터넷 연결을 확인해 주세요.'));
  }, []);

  useEffect(() => {
    if (!pick) return;
    setBusy(true); setOne(null);
    fetch('/api/admin/daily?date=' + pick, { cache: 'no-store' }).then((r) => r.json()).then((j) => {
      if (!j.ok) { setErr(j.error || '불러오지 못했어요.'); return; }
      setErr(''); setOne(j);
    }).catch(() => setErr('인터넷 연결을 확인해 주세요.')).finally(() => setBusy(false));
  }, [pick]);

  const max = list ? Math.max(1, ...list.days.map(total)) : 1;
  const K = (list && list.kinds) || {};
  const day = one ? one.day : {};
  const empty = one && ORDER.every((k) => !day[k]);

  return (
    <div className="card daily">
      <h2 style={{ margin: 0 }}>📅 날짜별 사용 <span className="hint">· 한국 시간 0~24시 · 개수만 세요</span></h2>
      {err && <p className="err" role="alert">{err}</p>}
      {list && (
        <div className="dBars" ref={bars} role="list" aria-label="최근 14일 사용">
          {list.days.map((x) => {
            const t = total(x); const on = x.date === pick;
            return (
              <button key={x.date} type="button" role="listitem" className={'dBar' + (on ? ' on' : '')} onClick={() => setPick(x.date)}
                aria-label={`${dayName(x.date)} 사용 ${t}번`} aria-pressed={on}>
                <span className="dN">{t || ''}</span>
                <span className="dCol"><i style={{ height: `${Math.round((t / max) * 100)}%` }} /></span>
                <span className="dD">{dayName(x.date).replace(/\(.\)/, '')}</span>
              </button>
            );
          })}
        </div>
      )}
      <label className="dPick">달력에서 고르기
        <input type="date" value={pick} max={list ? list.today : undefined} onChange={(e) => e.target.value && setPick(e.target.value)} />
      </label>
      {busy && <p className="hint">불러오는 중…</p>}
      {one && (
        <div className="dOne" aria-live="polite">
          <p className="dTitle">{dayName(one.date)}{one.date === one.today ? ' · 오늘' : ''}</p>
          {empty ? <p className="hint">이날은 사용 기록이 없어요.</p> : (
            <>
              <ul className="dList">
                {ORDER.filter((k) => day[k]).map((k) => <li key={k} className={k === 'fail' ? 'bad' : ''}><span>{K[k] || k}</span><b>{day[k]}{k === 'join' ? '명' : '번'}</b></li>)}
              </ul>
              {one.classes && one.classes.length > 0 && (
                <>
                  <p className="dSub">수업 코드별 영상</p>
                  <ul className="dList">{one.classes.map((c) => <li key={c.code}><span>{c.code}</span><b>{c.n}번</b></li>)}</ul>
                </>
              )}
            </>
          )}
          <p className="hint" style={{ fontSize: 13 }}>포스터 저장·매체 그림 저장·AI 글은 12월 18일부터 세기 시작했어요.</p>
        </div>
      )}
    </div>
  );
}
