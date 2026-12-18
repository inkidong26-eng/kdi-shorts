'use client';
// 관리자 화면: 추가 요청 승인 · 회원 검색 · 이번 달 사용량 · 정지/해제 (ADMIN_EMAILS 계정만)
import { useCallback, useEffect, useState } from 'react';
import Steps from '../Steps';
import Daily from './Daily';

const fmt = (d) => { try { return new Date(d).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const PROV = { google: '구글', kakao: '카카오', credential: '시험' };

export default function Admin() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async (query = '') => {
    setErr('');
    try {
      const r = await fetch('/api/admin?q=' + encodeURIComponent(query), { cache: 'no-store' });
      const j = await r.json();
      if (!j.ok) { setErr(j.error || '불러오지 못했어요.'); setD(null); return; }
      setD(j);
    } catch { setErr('인터넷 연결을 확인해 주세요.'); }
  }, []);
  useEffect(() => { load(''); }, [load]);

  async function act(body, label) {
    setBusy(label); setMsg('');
    try {
      const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!j.ok) setErr(j.error || '처리하지 못했어요.'); else { setMsg(j.message ? j.message : j.n != null ? `✓ ${j.n}명에게 처리했어요. (월 최대를 넘는 사람은 그만큼만)` : j.given != null ? `✓ ${j.given}회 추가했어요. 회원에게 메일로 알렸어요.` : '✓ 처리했어요.'); await load(q); }
    } catch { setErr('인터넷 연결을 확인해 주세요.'); } finally { setBusy(''); }
  }

  return (
    <>
      <Steps now={1} back={{ href: '/', label: '← 처음으로' }} />
      <div className="page" style={{ maxWidth: 1000 }}>
        <h1>관리자 화면</h1>
        {err && <p className="err" role="alert">{err} {/로그인/.test(err) && <a href="/" className="linkBtn">처음 화면에서 로그인</a>}</p>}
        {msg && <p className="ok" role="status">{msg}</p>}
        {d && (
          <>
            <Daily />
            <div className="card">
              <h2 style={{ margin: 0 }}>추가 요청 <span className={'tag' + (d.requests.length ? ' warn' : '')}>{d.requests.length}건</span></h2>
              {!d.requests.length && <p className="hint">기다리는 요청이 없어요.</p>}
              {d.requests.map((r) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
                  <span style={{ flex: '1 1 240px' }}><b>{r.name || '(이름 없음)'}</b>{r.class_code ? ` · ${r.class_code} 수업` : ''} · {r.email}
                    <br /><span className="hint">이번 달 {r.used} / {r.limit}회 사용 · {fmt(r.created_at)}{r.limit >= d.max ? ` · 이미 월 최대 ${d.max}회` : ''}</span>
                    {r.note && <><br /><span style={{ color: 'var(--brown)', fontWeight: 700 }}>💬 {r.note}</span></>}</span>
                  <button className="btn" style={{ background: 'var(--ind)', color: '#fff', border: 0, minHeight: 44 }} disabled={!!busy || r.limit >= d.max} onClick={() => act({ action: 'grant', userId: r.user_id, n: 3 }, 'g' + r.id)}>+3회 승인</button>
                  <button className="btn" style={{ minHeight: 44 }} disabled={!!busy || r.limit >= d.max} onClick={() => act({ action: 'grant', userId: r.user_id, n: 1 }, 'h' + r.id)}>+1회</button>
                  <button className="btn" style={{ minHeight: 44 }} disabled={!!busy} onClick={() => { if (confirm(`${r.name || '이 회원'}님의 요청을 거절할까요? 회원에게 메일로 알려요.`)) act({ action: 'reject', requestId: r.id }, 'r' + r.id); }}>거절</button>
                </div>
              ))}
              <p className="hint" style={{ margin: 0 }}>승인은 이 화면에서만 돼요(메일로는 안 돼요). 한 사람 한 달 최대 {d.max}회까지 줄 수 있어요.</p>
            </div>
            <div className="card">
              <h2 style={{ margin: 0 }}>수업별 <span className="tag">{(d.classes || []).length}개</span> <span className="hint">· 가입할 때 적은 수업 코드</span></h2>
              {!(d.classes || []).length && <p className="hint">아직 수업 코드를 적고 가입한 사람이 없어요. 수업 때 "가입 화면의 수업 코드 칸에 OOO을 적어 주세요"라고 안내하세요.</p>}
              {(d.classes || []).map((c) => (
                <div key={c.class_code} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderBottom: '1px solid var(--line)', padding: '8px 0' }}>
                  <span style={{ flex: '1 1 200px' }}><b>{c.class_code}</b> · {c.n}명 <span className="hint">· 이번 달 {c.used || 0}회 사용</span></span>
                  <button className="btn" style={{ minHeight: 44 }} onClick={() => { setQ(c.class_code); load(c.class_code); }}>수강생 보기</button>
                  <button className="btn" style={{ background: 'var(--ind)', color: '#fff', border: 0, minHeight: 44 }} disabled={!!busy}
                    onClick={() => { if (confirm(`${c.class_code} 수업 ${c.n}명 모두에게 이번 달 +3회를 줄까요?`)) act({ action: 'grantClass', classCode: c.class_code, n: 3 }, 'c' + c.class_code); }}>모두 +3회</button>
                </div>
              ))}
            </div>
            <div className="card">
              <h2 style={{ margin: 0 }}>회원 <span className="tag">{d.users.length}명</span> <span className="hint">· {d.month} · 기본 월 {d.free}회</span></h2>
              <form onSubmit={(e) => { e.preventDefault(); load(q); }} style={{ display: 'flex', gap: 8 }}>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름·이메일·수업 코드 검색" style={{ flex: 1, height: 46, border: '1px solid var(--line2)', borderRadius: 10, padding: '0 12px', font: 'inherit' }} />
                <button className="btn" type="submit">검색</button>
              </form>
              <div style={{ overflowX: 'auto' }}>
                <table className="atable">
                  <thead><tr><th>이름</th><th>이메일</th><th>가입</th><th>이번 달</th><th>수업</th><th>상태</th><th></th></tr></thead>
                  <tbody>
                    {d.users.map((u) => (
                      <tr key={u.id}>
                        <td><b>{u.name || '(가입 중)'}</b></td>
                        <td style={{ wordBreak: 'break-all' }}>{u.email}</td>
                        <td>{(u.providers || '').split(',').filter(Boolean).map((p) => PROV[p] || p).join('·')}<br /><span className="hint">{fmt(u.joined)}</span></td>
                        <td><b>{u.used}</b> / {u.limit}</td>
                        <td>{u.class_code || ''}</td>
                        <td>{u.status === 'suspended' ? <span className="tag warn">정지</span> : u.name ? <span className="tag">정상</span> : ''}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {u.name && <button className="btn" style={{ minHeight: 36, fontSize: 13 }} disabled={!!busy} onClick={() => act({ action: 'grant', userId: u.id, n: 3 }, 'u' + u.id)}>+3</button>}{' '}
                          {u.name && (u.status === 'suspended'
                            ? <button className="btn" style={{ minHeight: 36, fontSize: 13 }} disabled={!!busy} onClick={() => act({ action: 'status', userId: u.id, status: 'active' }, 's' + u.id)}>해제</button>
                            : <button className="btn" style={{ minHeight: 36, fontSize: 13, color: 'var(--err)' }} disabled={!!busy} onClick={() => { if (confirm(`${u.name}님 이용을 정지할까요? 바로 로그아웃돼요.`)) act({ action: 'status', userId: u.id, status: 'suspended' }, 's' + u.id); }}>정지</button>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">사용 기록은 1년이 지나면 자동으로 지워져요. 탈퇴한 회원은 목록에서 바로 사라져요.</p>
            </div>
            <a className="btn" href="/">← 처음 화면</a>
          </>
        )}
      </div>
    </>
  );
}
