'use client';
// 내 정보: 이름 수정 · 이번 달 사용 · 로그아웃 · 회원 탈퇴
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Steps from '../Steps';
import { authClient, getMe } from '../../lib/authClient';
import { clear } from '../../lib/local';

export default function Me() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [bye, setBye] = useState('');

  useEffect(() => {
    getMe().then((m) => {
      if (!m.enabled || !m.loggedIn) { router.replace('/'); return; }
      if (!m.profile) { router.replace('/join'); return; }
      setMe(m); setName(m.profile.name);
    });
  }, [router]);
  if (!me) return null;
  const q = me.quota;

  async function saveName() {
    setMsg(''); setErr('');
    const r = await fetch('/api/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    const j = await r.json().catch(() => ({}));
    if (j.ok) setMsg('✓ 이름을 바꿨어요.'); else setErr(j.error || '저장하지 못했어요.');
  }
  async function logout() { try { await authClient.signOut(); } catch { /* 무시 */ } clear(false); router.replace('/'); }
  async function withdraw() {
    setErr('');
    if (bye !== '탈퇴') { setErr("확인 칸에 '탈퇴'라고 적어 주세요."); return; }
    const r = await fetch('/api/me', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: bye }) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) { setErr(j.error || '탈퇴하지 못했어요.'); return; }
    try { await authClient.signOut(); } catch { /* 이미 지워짐 */ }
    clear(true);
    router.replace('/?bye=1');
  }

  const inp = { height: 48, border: '1px solid var(--line2)', borderRadius: 10, padding: '0 12px', font: 'inherit', fontSize: 16 };
  return (
    <>
      <Steps now={1} />
      <div className="page">
        <div className="card">
          <h1 style={{ fontSize: 22, margin: 0, color: 'var(--navy2)' }}>내 정보</h1>
          <p className="hint">이메일: <b>{me.email || '(없음)'}</b></p>
          <label>이름<input style={inp} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button className="btn" type="button" onClick={saveName}>이름 저장</button>
          {msg && <p className="ok">{msg}</p>}
          {q && <p className="quota">이번 달({q.month}) 사용 {q.used}회 · 남은 횟수 {q.remaining} / {q.limit}회</p>}
          <div className="row" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="btn" href="/">← 처음으로</a>
            <button className="btn" type="button" onClick={logout}>로그아웃</button>
          </div>
        </div>
        <div className="card">
          <h2 style={{ margin: 0 }}>회원 탈퇴</h2>
          <p className="hint">탈퇴하면 이름·이메일·로그인 정보가 <b>바로 삭제</b>되고 되돌릴 수 없어요. 사용 횟수 기록은 누구 것인지 알 수 없게 바꿔 통계로만 남아요(1년 뒤 삭제). 만든 영상은 원래 서버에 저장하지 않아요.</p>
          <label>확인을 위해 &apos;탈퇴&apos;라고 적어 주세요<input style={inp} value={bye} onChange={(e) => setBye(e.target.value)} placeholder="탈퇴" /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn" type="button" onClick={withdraw} style={{ color: 'var(--err)', borderColor: 'var(--err)' }}>회원 탈퇴</button>
        </div>
      </div>
    </>
  );
}
