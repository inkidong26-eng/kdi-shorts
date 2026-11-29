'use client';
// 첫 화면 회원 영역: [구글로 시작] [카카오로 시작] → 가입 정보 → 입장
// 카카오톡 안에서는 구글이 로그인을 막으므로 크롬·사파리로 열어서 진행
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '../lib/authClient';
import { externalUrl } from './KakaoEscape';
import { startSession, rememberName, save as saveLocal, load as loadLocal } from '../lib/local';
import { PinPad, PinSetup, PIN_KEYS, getLS, setLS } from './PinPad';

const GOALS = [
  ['video', '홍보·초대 영상', '사진만 넣으면 자막·목소리·음악까지 · 약 5분', 'artVideo'],
  ['poster', '포스터 한 장', '카톡·인쇄용 금색 고급형 · 약 3분', 'artPoster'],
  ['letter', '초대의 글만', 'AI가 3가지 써 줘요 · 약 1분', 'artLetter'],
];

export default function MemberBox({ me, onRefresh }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [inKakao, setInKakao] = useState(false);
  const [em, setEm] = useState({ email: '', code: '', sent: false });
  // 숫자 6자리 로그인: 이 폰에서 숫자를 정해 둔 적이 있으면 숫자 화면부터
  const [last, setLast] = useState('');
  const [pinMode, setPinMode] = useState(false);
  const [pin, setPin] = useState('');
  const [setupDone, setSetupDone] = useState(false);
  const [later, setLater] = useState(false);
  const [standalone, setStandalone] = useState(true);
  const [lastWork, setLastWork] = useState(null); // 하던 작업 (이 폰에 남은 것)
  useEffect(() => { try { const c = loadLocal(); const n = c && c.store && c.store.name; if (n) setLastWork({ label: n, goal: c.goal }); } catch { /* 없음 */ } }, []);
  useEffect(() => {
    const e = getLS(PIN_KEYS.email); setLast(e);
    if (e) setEm((x) => ({ ...x, email: e }));
    setPinMode(!!(e && getLS(PIN_KEYS.on)));
    try { setStandalone(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true); } catch { setStandalone(false); }
    const l = Number(getLS(PIN_KEYS.later) || 0); setLater(l && Date.now() - l < 7 * 864e5); // 7일 동안은 다시 묻지 않음
  }, []);
  // 로그인 상태에서 숫자가 이미 있으면 이 폰에 기억
  useEffect(() => { if (me.loggedIn && me.email && me.pin) { setLS(PIN_KEYS.email, me.email); setLS(PIN_KEYS.on, me.pin.has && !me.pin.locked ? '1' : ''); } }, [me]);

  async function pinLogin(v) {
    setErr(''); setBusy('pin');
    try {
      const r = await fetch('/api/auth/pin/sign-in', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: last, pin: v }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { onRefresh(); return; }
      setPin('');
      if (r.status === 429) { setErr('잠시 뒤(1분) 다시 눌러 주세요.'); return; }
      if (j.code === 'NO_PIN') { setLS(PIN_KEYS.on, ''); setPinMode(false); setErr(j.message); return; }
      if (j.code === 'LOCKED') { setLS(PIN_KEYS.on, ''); setErr(j.message); return; }
      setErr(j.message || '숫자가 맞지 않아요.');
    } catch { setPin(''); setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(''); }
  }
  function forgot() { setPinMode(false); setPin(''); setErr(''); setEm({ email: last, code: '', sent: false }); }
  function otherEmail() { setLS(PIN_KEYS.email, ''); setLS(PIN_KEYS.on, ''); setLast(''); setPinMode(false); setPin(''); setErr(''); setEm({ email: '', code: '', sent: false }); }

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

  // 이메일 인증번호: ① 메일 주소 → 인증번호 받기 ② 6자리 입력 → 로그인 (처음이면 자동 가입)
  async function sendCode(e) {
    e && e.preventDefault(); setErr('');
    const email = em.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setErr('메일 주소를 정확히 적어 주세요.'); return; }
    setBusy('send');
    try {
      const r = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
      if (r && r.error) { setErr(r.error.status === 429 ? '잠시 뒤(1분) 다시 눌러 주세요.' : '인증번호를 보내지 못했어요. 메일 주소를 확인하고 다시 눌러 주세요.'); return; }
      setEm({ ...em, email, sent: true, code: '' });
    } catch { setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(''); }
  }
  async function verify(e) {
    e.preventDefault(); setErr('');
    const otp = em.code.replace(/\D/g, '');
    if (otp.length !== 6) { setErr('메일로 받은 6자리 숫자를 넣어 주세요.'); return; }
    setBusy('verify');
    try {
      const r = await authClient.signIn.emailOtp({ email: em.email, otp });
      if (r && r.error) { setErr('인증번호가 맞지 않거나 시간이 지났어요. 다시 확인하거나 "다시 받기"를 눌러 주세요.'); return; }
      setLS(PIN_KEYS.email, em.email); setLast(em.email);
      onRefresh();
    } catch { setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(''); }
  }

  // goal: video(영상) · poster(포스터 한 장) · letter(초대의 글만) — 재료는 셋이 같이 씀
  async function enter(goal = 'video') {
    setErr(''); setBusy('enter:' + goal);
    try {
      const r = await fetch('/api/session/member', { method: 'POST' });
      const j = await r.json();
      if (!j.ok) { if (j.need === 'join') { router.push('/join'); return; } setErr(j.error || '입장하지 못했어요.'); return; }
      startSession({ code: 'MEMBER', name: j.name, sessionId: j.sessionId, remaining: j.remaining, member: true });
      rememberName(j.name);
      saveLocal({ goal });
      router.push(goal === 'letter' ? '/store?goal=letter' : '/store');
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
        <b className="big">{me.profile.name}님, 오늘도 반가워요</b>
        {me.admin ? <span className="quota">👑 관리자 · 횟수 제한 없음 · 강사 모드</span>
          : q && <span className="quota" aria-label={`이번 달 ${q.limit}회 중 ${q.remaining}회 남음`}>이번 달 남은 횟수 <span className="dots" aria-hidden="true">{Array.from({ length: Math.min(q.limit, 10) }, (_, i) => <i key={i} className={i < q.remaining ? 'on' : ''} />)}</span> <b>{q.remaining}</b> / {q.limit}회</span>}
        {me.profile.status === 'suspended' && <p className="err">이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.</p>}
        {me.pin && (!me.pin.has || me.pin.locked) && !setupDone && !later && (
          <PinSetup email={me.email} title={me.pin.locked ? '🔢 잠긴 숫자를 새로 정해 주세요' : undefined}
            onSaved={() => { setSetupDone(true); onRefresh(); }}
            onLater={() => { setLS(PIN_KEYS.later, String(Date.now())); setLater(true); }} />
        )}
        {setupDone && <p className="ok" role="status">✓ 숫자를 정했어요. 다음부터는 숫자 6자리만 누르면 로그인돼요.</p>}
        {err && <p className="err" role="alert">{err}</p>}
        <h2 className="goalQ">오늘은 무엇을<br />함께 만들어 볼까요?</h2>
        <div className="goals">
          {GOALS.map(([g, title, desc, art]) => (
            <button key={g} type="button" className={'goalCard' + (g === 'video' ? ' main' : '')} onClick={() => enter(g)} disabled={!!busy || me.profile.status === 'suspended'}>
              <span className={'goalArt ' + art} aria-hidden="true">{art === 'artPoster' ? <><small>어머니 칠순</small><b>잔치</b></> : art === 'artVideo' ? <small>자막이 나와요</small> : <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C2415E" strokeWidth="2"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 7l9 6 9-6" /></svg>}</span>
              <span className="goalTxt"><b>{title}</b><span>{busy === 'enter:' + g ? '여는 중…' : desc}</span></span>
              <span className="goalGo" aria-hidden="true">→</span>
            </button>
          ))}
        </div>
        <p className="goalNote">사진·이름·날짜는 한 번만 넣으면 영상·포스터·글에 같이 쓰여요.</p>
        {!standalone && <p className="hint" style={{ margin: 0 }}>📱 <b>홈 화면에 추가</b>해 두면 앱처럼 열리고 로그인이 오래 유지돼요. (아이폰: 사파리 아래 공유 버튼 → 홈 화면에 추가 · 안드로이드: 크롬 ⋮ → 홈 화면에 추가)</p>}
        {lastWork && <button type="button" className="goalLast" onClick={() => enter(lastWork.goal || 'video')}>이어서 하기 · <b>{lastWork.label}</b> <span aria-hidden="true">→</span></button>}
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
  const social2 = p.kakao || p.google;
  if (pinMode && last) {
    return (
      <div className="mbox">
        <div className="mbox testBox">
          <b className="testTitle">🔢 숫자로 로그인</b>
          <span className="hint"><b>{last}</b></span>
          <PinPad label="숫자 6자리를 눌러 주세요" value={pin} onChange={setPin} autoFocus disabled={busy === 'pin'} onDone={pinLogin} />
          {busy === 'pin' && <span className="hint">확인 중…</span>}
          {err && <p className="err" role="alert">{err}</p>}
          <span className="hint pinLinks"><button type="button" className="linkBtn" onClick={forgot}>숫자를 잊었어요</button> · <button type="button" className="linkBtn" onClick={otherEmail}>다른 메일로 로그인</button></span>
        </div>
      </div>
    );
  }
  return (
    <div className="mbox">
      {p.email && (!em.sent ? (
        <form onSubmit={sendCode} className="mbox testBox">
          <b className="testTitle">✉️ 이메일로 시작하기</b>
          <label>메일 주소<input className="bigIn" type="email" inputMode="email" autoComplete="email" placeholder="예: hong@gmail.com" value={em.email} onChange={(e) => setEm({ ...em, email: e.target.value.trim() })} /></label>
          <button className="btn main" type="submit" disabled={!!busy || !em.email}>{busy === 'send' ? '보내는 중…' : '인증번호 받기 →'}</button>
          <span className="hint">메일로 6자리 숫자를 보내 드려요. 비밀번호는 필요 없어요.</span>
        </form>
      ) : (
        <form onSubmit={verify} className="mbox testBox">
          <b className="testTitle">✉️ 인증번호 넣기</b>
          <span className="hint"><b>{em.email}</b>로 보낸 6자리 숫자를 넣어 주세요. 메일이 안 보이면 스팸함도 확인해 주세요. (5분 동안 유효)</span>
          {p.test && !p.mail && <span className="notice">시험용 주소: 인증번호는 <b>123456</b>이에요.</span>}
          <input className="bigIn" style={{ fontSize: 26, letterSpacing: 8, textAlign: 'center' }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="______" value={em.code} onChange={(e) => setEm({ ...em, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} aria-label="인증번호 6자리" />
          <button className="btn main" type="submit" disabled={!!busy || em.code.length !== 6}>{busy === 'verify' ? '확인 중…' : '로그인 →'}</button>
          <span className="hint"><button type="button" className="linkBtn" onClick={() => sendCode()} disabled={!!busy}>다시 받기</button> · <button type="button" className="linkBtn" onClick={() => { setEm({ email: em.email, code: '', sent: false }); setErr(''); }}>메일 주소 바꾸기</button></span>
        </form>
      ))}
      {p.email && social2 && <div className="orline">또는</div>}
      {p.kakao && <button type="button" className="sbtn kakao" onClick={() => social('kakao')} disabled={!!busy}><span className="kmark">K</span>{busy === 'kakao' ? '카카오로 이동 중…' : '카카오로 시작하기'}</button>}
      {p.google && googleBtn}
      {inKakao && p.google && <span className="hint">카카오톡 안에서는 구글 로그인이 막혀 있어요. 위 버튼을 누르면 크롬·사파리로 열려요.</span>}
      {!p.email && !social2 && <p className="notice">회원 로그인을 준비하고 있어요.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <span className="hint">처음이면 자동으로 가입돼요. 가입하면 <a href="/terms" className="linkBtn">이용약관</a>·<a href="/privacy" className="linkBtn">개인정보처리방침</a>에 따라 이름·이메일만 보관해요.</span>
    </div>
  );
}
