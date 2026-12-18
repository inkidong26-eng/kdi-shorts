'use client';
// 첫 화면 회원 영역: [구글로 시작] [카카오로 시작] → 가입 정보 → 입장
// 카카오톡 안에서는 구글이 로그인을 막으므로 크롬·사파리로 열어서 진행
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '../lib/authClient';
import { externalUrl } from './KakaoEscape';
import { startSession, rememberName, save as saveLocal, load as loadLocal } from '../lib/local';
import { PinPad, PinSetup, PIN_KEYS, getLS, setLS } from './PinPad';

// 처음 쓰는 분을 위한 3단계 안내 (한 번 닫으면 이 폰에서는 다시 안 보임)
function FirstGuide() {
  const KEY = 'kdi-guide-seen';
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!localStorage.getItem(KEY)); } catch { setShow(false); } }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* 저장 못 해도 닫기만 */ } setShow(false); };
  return (
    <div className="hcard guide1" role="note">
      <p className="g1t">처음이세요? 이렇게 하면 돼요</p>
      <ol className="g1s">
        <li><b>① 사진 넣기</b> — 아래 <b>📷 사진으로 시작</b>을 눌러 가게 사진을 골라요</li>
        <li><b>② 만들기</b> — 영상·포스터·매체 글 중 원하는 걸 눌러요 (AI가 글을 채워 줘요)</li>
        <li><b>③ 저장·보내기</b> — <b>사진첩에 저장</b> 또는 <b>글 바로 보내기</b>로 카톡에 보내요</li>
      </ol>
      <button type="button" className="aBtn" onClick={close}>알겠어요, 다시 안 보기</button>
    </div>
  );
}
import { presetPatch } from '../lib/industries';

// 빠른 시작: [업종 id, 제목, 설명, 넓게]
const QUICK = [
  ['elderbday', '어머니 칠순 잔치', '행사·초대 · 차분하고 따뜻하게', true],
  ['bakery', '우리 가게 홍보', '빵집·카페·음식점'],
  ['wedding', '청첩장', '결혼식 초대'],
  ['opening', '가게 개업', '오픈 초대', true],
];

// 글자 크기: 보통·크게·아주 크게 (이 폰에 기억, 첫 화면·소스 넣기에 적용)
function FontSize() {
  const [fs, setFs] = useState('0');
  useEffect(() => { setFs(getLS('kdi-fs') || '0'); }, []);
  const pick = (v) => { setFs(v); setLS('kdi-fs', v === '0' ? '' : v); try { document.documentElement.dataset.fs = v; } catch { /* 무시 */ } };
  return (
    <div className="hcard set">
      <p className="qt">⚙️ 글자 크기</p>
      <div className="fs" role="group" aria-label="글자 크기">
        {[['0', '보통'], ['1', '크게'], ['2', '아주 크게']].map(([v, l]) => <button key={v} type="button" aria-pressed={fs === v} onClick={() => pick(v)}>{l}</button>)}
      </div>
    </div>
  );
}

// 추가 요청 (3회를 다 썼을 때): 메모 30자 · 대기 중이면 기다림 표시 · 월 최대면 안내만
function AskMore({ q, onDone }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (q.pending) return <p className="askBox ok" role="status">✓ 추가 요청을 보냈어요. 승인되면 남은 횟수가 바로 늘어나요.</p>;
  if (q.max && q.limit >= q.max) return <p className="askBox">이번 달 최대 {q.max}회를 모두 쓰셨어요. 다음 달 1일에 다시 시작돼요.</p>;
  async function send() {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/usage/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { setOpen(false); onDone && onDone(); } else setMsg(j.error || '요청을 보내지 못했어요.');
    } catch { setMsg('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(false); }
  }
  if (!open) return <div className="askBox"><span>이번 달 횟수를 다 쓰셨어요.</span><button type="button" className="aBtn y" onClick={() => setOpen(true)}>🙋 추가 요청</button></div>;
  return (
    <div className="askBox col">
      <b>강사님께 3회 추가를 요청할까요?</b>
      <label className="hint" style={{ margin: 0 }}>한 줄 메모 (선택, 30자)<input value={note} maxLength={30} onChange={(e) => setNote(e.target.value)} placeholder="예: 칠순 영상 하나 더 만들고 싶어요" /></label>
      {msg && <p className="err" role="alert">{msg}</p>}
      <div className="actBtns"><button type="button" className="aBtn y" onClick={send} disabled={busy}>{busy ? '보내는 중…' : '요청 보내기'}</button><button type="button" className="aBtn line" onClick={() => setOpen(false)}>취소</button></div>
      <span className="hint" style={{ margin: 0 }}>전화번호·링크는 저장되지 않아요. 한 달에 3번까지 요청할 수 있어요.</span>
    </div>
  );
}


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
  async function enter(goal = 'video', quick = null, start = '') {
    setErr(''); setBusy('enter:' + goal);
    try {
      const r = await fetch('/api/session/member', { method: 'POST' });
      const j = await r.json();
      if (!j.ok) { if (j.need === 'join') { router.push('/join'); return; } setErr(j.error || '입장하지 못했어요.'); return; }
      startSession({ code: 'MEMBER', name: j.name, sessionId: j.sessionId, remaining: j.remaining, member: true });
      rememberName(j.name);
      saveLocal(quick ? { goal, ...presetPatch(quick) } : { goal });
      router.push(start ? `/store?start=${start}` : '/store');
    } catch { setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(''); }
  }

  async function logout() {
    setBusy('out');
    try { await authClient.signOut(); } catch { /* 무시 */ }
    setBusy(''); onRefresh();
  }

  if (me.loggedIn && me.profile) {
    const q = me.quota;
    const off = !!busy || me.profile.status === 'suspended';
    const out = q && !me.admin && q.remaining <= 0;
    return (
      <div className="home2">
        {/* ① 인사 카드: 인사 · 제목 · 사용 수 · 흐름 */}
        <div className="hcard hello">
          <p className="kicker">{me.profile.name}님, 오늘도 반가워요</p>
          <h2 className="goalQ">무엇을 만들까요?</h2>
          {me.admin ? <span className="quota">👑 관리자 · 현재 사용 {q ? q.used : 0}회 · 제한 없음</span>
            : q && <span className="quota" aria-label={`이번 달 ${q.limit}회 중 ${q.used}회 사용, ${q.remaining}회 남음`}>현재 사용 <span className="dots" aria-hidden="true">{Array.from({ length: Math.min(q.limit, 12) }, (_, i) => <i key={i} className={i < q.used ? 'on' : ''} />)}</span> <b>{Math.min(q.used, q.limit)} / {q.limit}회</b> · {q.remaining}회 남음</span>}
          {out && <AskMore q={q} onDone={onRefresh} />}
          {me.profile.status === 'suspended' && <p className="err">이용이 잠시 멈춰 있어요. 관리자에게 문의해 주세요.</p>}
        </div>
        <FirstGuide />
        {me.pin && (!me.pin.has || me.pin.locked) && !setupDone && !later && (
          <PinSetup email={me.email} title={me.pin.locked ? '🔢 잠긴 숫자를 새로 정해 주세요' : undefined}
            onSaved={() => { setSetupDone(true); onRefresh(); }}
            onLater={() => { setLS(PIN_KEYS.later, String(Date.now())); setLater(true); }} />
        )}
        {setupDone && <p className="ok" role="status">✓ 숫자를 정했어요. 다음부터는 숫자 6자리만 누르면 로그인돼요.</p>}
        {err && <p className="err" role="alert">{err}</p>}
        {/* ② 주인공: 영상 */}
        <div className="act">
          <span className="actPill">● 가게 홍보 · 잔치 초대 · 행사 안내</span>
          <b className="actT">🎬 홍보·초대 영상</b>
          <span className="actD">사진만 넣으면 자막·목소리·음악까지 넣어 세로 쇼츠로 만들어요. 약 5분</span>
          <div className="actBtns">
            <button type="button" className="aBtn y" onClick={() => enter('video', null, 'photo')} disabled={off}>{busy === 'enter:video' ? '여는 중…' : '📷 사진으로 시작'}</button>
            <button type="button" className="aBtn" onClick={() => enter('video', null, 'text')} disabled={off}>✍️ 글로 시작</button>
          </div>
        </div>
        {/* ③ 포스터 · 초대의 글 */}
        <div className="two2">
          <button type="button" className="sub2 p" onClick={() => enter('poster')} disabled={off}><span className="ic2" aria-hidden="true">📄</span><b>포스터 한 장</b><small>{busy === 'enter:poster' ? '여는 중…' : <>카톡·인쇄용 금색 고급형<br />약 3분</>}</small></button>
          <button type="button" className="sub2 l" onClick={() => enter('letter')} disabled={off}><span className="ic2" aria-hidden="true">💌</span><b>초대의 글만</b><small>{busy === 'enter:letter' ? '여는 중…' : <>AI가 3가지 써 줘요<br />약 1분</>}</small></button>
        </div>
        {/* ④ 빠른 시작: 업종·분위기를 골라 둔 채 시작 */}
        <div className="hcard">
          <p className="qt">⚡ 빠른 시작 <small>누르면 바로 골라 드려요</small></p>
          <div className="qgrid">
            {QUICK.map(([id, title, sub, wide]) => (
              <button key={id} type="button" className={wide ? 'w' : ''} onClick={() => enter('video', id)} disabled={off}><b>{title}</b><small>{sub}</small></button>
            ))}
          </div>
        </div>
        {lastWork && <button type="button" className="goalLast" onClick={() => enter(lastWork.goal || 'video')}>이어서 하기 · <b>{lastWork.label}</b> <span aria-hidden="true">→</span></button>}
        <FontSize />
        <p className="aiNote">ℹ️ 자막·목소리·글은 AI(제미나이)가 만들어요. 이름·날짜·가격은 한 번 더 확인해 주세요.</p>
        <span className="hint">
          <a href="/me" className="linkBtn">내 정보·탈퇴</a> · <button type="button" className="linkBtn" onClick={logout}>로그아웃</button>
          {me.admin && <> · <a href="/admin" className="linkBtn">관리자 화면</a>{me.adminPending > 0 && <span className="redDot">요청 {me.adminPending}</span>}</>}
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
