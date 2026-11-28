'use client';
// 첫 화면 회원 영역: [구글로 시작] [카카오로 시작] → 가입 정보 → 입장
// 카카오톡 안에서는 구글이 로그인을 막으므로 크롬·사파리로 열어서 진행
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '../lib/authClient';
import { externalUrl } from './KakaoEscape';
import { startSession, rememberName } from '../lib/local';

export default function MemberBox({ me, onRefresh }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [inKakao, setInKakao] = useState(false);
  const [test, setTest] = useState({ email: '', pw: '', open: false });

  useEffect(() => {
    setInKakao(/KAKAOTALK/i.test(navigator.userAgent));
    const q = new URLSearchParams(window.location.search);
    // 카카오톡에서 크롬·사파리로 넘어온 경우: 구글 로그인 바로 이어서 진행
    if (q.get('login') === 'google' && me.providers?.google && !/KAKAOTALK/i.test(navigator.userAgent) && !me.loggedIn) social('google');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me.loggedIn && !me.profile) router.replace('/join'); }, [me, router]);

  async function social(provider) {
    setErr(''); setBusy(provider);
    try {
      const r = await authClient.signIn.social({ provider, callbackURL: '/?welcome=1', errorCallbackURL: '/?loginError=1' });
      if (r && r.error) { setErr('로그인하지 못했어요. 다시 눌러 주세요.'); setBusy(''); }
    } catch { setErr('로그인하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'); setBusy(''); }
  }

  async function testLogin(e) {
    e.preventDefault(); setErr(''); setBusy('test');
    const name = test.email.split('@')[0];
    let r = await authClient.signIn.email({ email: test.email, password: test.pw });
    if (r.error) r = await authClient.signUp.email({ email: test.email, password: test.pw, name });
    setBusy('');
    if (r.error) { setErr('시험 로그인 실패: ' + (r.error.message || '')); return; }
    onRefresh();
  }

  async function enter() {
    setErr(''); setBusy('enter');
    try {
      const r = await fetch('/api/session/member', { method: 'POST' });
      const j = await r.json();
      if (!j.ok) { if (j.need === 'join') { router.push('/join'); return; } setErr(j.error || '입장하지 못했어요.'); return; }
      startSession({ code: 'MEMBER', name: j.name, sessionId: j.sessionId, remaining: j.remaining, member: true });
      rememberName(j.name);
      router.push('/store');
    } catch { setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(''); }
  }

  async function logout() {
    setBusy('out');
    try { await authClient.signOut(); } catch { /* 무시 */ }
    setBusy(''); onRefresh();
  }

  if (me.loggedIn && me.profile) {
    const q = me.quota;
    return (
      <div className="mwelcome">
        <b className="big">{me.profile.name}님, 반가워요</b>
        {q && <span className="quota">이번 달 남은 횟수 {q.remaining} / {q.limit}회</span>}
        {me.profile.status === 'suspended' && <p className="err">이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.</p>}
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="btn main" onClick={enter} disabled={!!busy || me.profile.status === 'suspended'}>{busy === 'enter' ? '확인 중…' : '시작하기 →'}</button>
        <span className="hint">
          <a href="/me" className="linkBtn">내 정보·탈퇴</a> · <button type="button" className="linkBtn" onClick={logout}>로그아웃</button>
          {me.admin && <> · <a href="/admin" className="linkBtn">관리자 화면</a></>}
        </span>
      </div>
    );
  }

  const p = me.providers || {};
  const googleBtn = inKakao ? (
    <a className="sbtn" href={externalUrl(window.location.origin + '/?login=google', navigator.userAgent)}><span className="gmark">G</span>구글로 시작 (크롬·사파리에서 열려요)</a>
  ) : (
    <button type="button" className="sbtn" onClick={() => social('google')} disabled={!!busy}><span className="gmark">G</span>{busy === 'google' ? '구글로 이동 중…' : '구글로 시작하기'}</button>
  );
  return (
    <div className="mbox">
      {p.kakao && <button type="button" className="sbtn kakao" onClick={() => social('kakao')} disabled={!!busy}><span className="kmark">K</span>{busy === 'kakao' ? '카카오로 이동 중…' : '카카오로 시작하기'}</button>}
      {p.google && googleBtn}
      {inKakao && p.google && <span className="hint">카카오톡 안에서는 구글 로그인이 막혀 있어요. 위 버튼을 누르면 크롬·사파리로 열려요.</span>}
      {!p.kakao && !p.google && !p.test && <p className="hint">회원 로그인을 준비하고 있어요.</p>}
      {p.test && (
        <details open={test.open} onToggle={(e) => setTest({ ...test, open: e.target.open })}>
          <summary className="hint" style={{ cursor: 'pointer' }}>시험 로그인 (시험용 주소에서만 보여요)</summary>
          <form onSubmit={testLogin} className="mbox" style={{ marginTop: 8 }}>
            <input type="email" placeholder="시험 이메일" value={test.email} onChange={(e) => setTest({ ...test, email: e.target.value })} style={{ height: 44, border: '1px solid var(--line2)', borderRadius: 10, padding: '0 12px', font: 'inherit' }} />
            <input type="password" placeholder="비밀번호 8자 이상" value={test.pw} onChange={(e) => setTest({ ...test, pw: e.target.value })} style={{ height: 44, border: '1px solid var(--line2)', borderRadius: 10, padding: '0 12px', font: 'inherit' }} />
            <button className="btn" type="submit" disabled={!!busy}>시험 로그인</button>
          </form>
        </details>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <span className="hint">처음이면 자동으로 가입돼요. 가입하면 <a href="/terms" className="linkBtn">이용약관</a>·<a href="/privacy" className="linkBtn">개인정보처리방침</a>에 따라 이름·이메일만 보관해요.</span>
    </div>
  );
}
