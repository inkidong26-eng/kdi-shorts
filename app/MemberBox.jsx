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
  const [test, setTest] = useState({ email: '', pw: '' });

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
    if (r.error) { setErr(/exist/i.test(r.error.code || r.error.message || '') ? '이미 가입된 이메일이에요. 처음 정한 비밀번호를 넣어 주세요.' : '시험 로그인을 하지 못했어요. 이메일과 비밀번호(8자 이상)를 확인해 주세요.'); return; }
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
      {!p.kakao && !p.google && <p className="notice">구글·카카오 로그인은 준비 중이에요.{p.test ? ' 지금은 아래 시험 로그인으로 확인해 주세요.' : ''}</p>}
      {p.test && (
        <form onSubmit={testLogin} className="mbox testBox">
          <b className="testTitle">🧪 시험 로그인 <small>(시험용 주소에만 보여요)</small></b>
          <label>이메일<input className="bigIn" type="email" inputMode="email" autoComplete="username" placeholder="예: inkidong26@gmail.com" value={test.email} onChange={(e) => setTest({ ...test, email: e.target.value.trim() })} /></label>
          <label>비밀번호 (8자 이상)<input className="bigIn" type="password" autoComplete="current-password" placeholder="처음이면 새로 정해요" value={test.pw} onChange={(e) => setTest({ ...test, pw: e.target.value })} /></label>
          <button className="btn main" type="submit" disabled={!!busy || !test.email || test.pw.length < 8}>{busy === 'test' ? '확인 중…' : '시험 로그인 →'}</button>
          <span className="hint">처음 넣는 이메일이면 자동으로 가입돼요. 다음에는 같은 비밀번호를 넣어 주세요.</span>
        </form>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <span className="hint">처음이면 자동으로 가입돼요. 가입하면 <a href="/terms" className="linkBtn">이용약관</a>·<a href="/privacy" className="linkBtn">개인정보처리방침</a>에 따라 이름·이메일만 보관해요.</span>
    </div>
  );
}
