'use client';
// 1단계 · 로그인 — 이메일 인증번호 하나로 시작 (수업 코드 입장은 닫음)
// - 회원 기능이 꺼져 있을 때만(비상시) 예전 코드 입장 화면을 보여 줌
// - 서버 확인 전에는 '불러오는 중'만 보여 줘 옛 화면이 깜빡이지 않게 함 (지난 결과를 폰에 기억)
// - 남은 작업(2시간 이내)이 있으면 "이어서 하기"
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Steps from './Steps';
import InstallButton from './InstallButton';
import Icon from './Icon';
import { SceneField, SceneJar } from './Scenes';
import { startSession, load, rememberName, recallName, forgetName } from '../lib/local';
import MemberBox from './MemberBox';
import { getMe } from '../lib/authClient';

const cleanCode = (v) => v.toUpperCase().replace(/\s+/g, '');

// 오른쪽 "완성 예시 미리보기" (실제 사진 대신 그림). 900px 이하에서는 숨김
function Phone({ cls, scene, cap, sub, badge }) {
  return (
    <div className={'ph ' + cls}>
      <div className="phScr">
        {scene}
        {badge && <span className="phBadge">{badge}</span>}
        <div className="phCap">{cap.map((l) => <span key={l}>{l}</span>)}</div>
        {sub && <div className="phSub">{sub}</div>}
        <div className="phBar"><i /></div>
      </div>
    </div>
  );
}

function Showcase() {
  return (
    <aside className="show" aria-hidden="true">
      <div className="showHead"><span>완성 예시 미리보기</span><span className="showChip"><Icon name="phone" size={13} /> 9:16 세로 쇼츠</span></div>
      <div className="showStage">
        <Phone cls="back" scene={<SceneField />} badge="장면 1" cap={['공방에서 정성', '껏 만들어요']} />
        <Phone cls="front" scene={<SceneJar />} badge="30% 할인" cap={['지리산 자연에서 허브', '로 직접 만든 보습크림']} sub="지리산 허브공방" />
      </div>
      <div className="showFoot"><span className="showUrl"><Icon name="play" size={11} /> shorts.kdi.run</span><span>15초 ~ 1분 20초 지원</span></div>
    </aside>
  );
}

// 이렇게 만들어져요 (처음 온 분께 한눈에)
function HowTo() {
  return (
    <div className="howto" aria-label="만드는 순서">
      <b>이렇게 만들어져요</b>
      <ol><li><span>📷</span>사진 넣기</li><li><span>✨</span>AI가 글쓰기</li><li><span>🎬</span>영상 완성</li></ol>
    </div>
  );
}
const ME_KEY = 'kdi-me-on';

export default function Entry() {
  const router = useRouter();
  const [help, setHelp] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false); // 기억한 상호를 채웠는지
  const [resume, setResume] = useState(null); // 남은 작업
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [bad, setBad] = useState(''); // 'code' | 'name'
  const codeRef = useRef(null);
  const nameRef = useRef(null);
  const [me, setMe] = useState(null); // 회원 기능 상태 (확인 전에는 null)
  const [guess, setGuess] = useState(null); // 지난번 결과 (깜빡임 방지)
  const refreshMe = () => getMe().then((m) => { setMe(m); try { localStorage.setItem(ME_KEY, m && m.enabled ? '1' : '0'); } catch { /* 무시 */ } });

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const qc = q.get('code');
    if (qc) setCode(cleanCode(qc).slice(0, 20));
    if (q.get('need')) setNotice('먼저 입장해 주세요.');
    if (q.get('loginError')) setNotice('로그인하지 못했어요. 다시 눌러 주세요.');
    try { setGuess(localStorage.getItem(ME_KEY)); } catch { /* 무시 */ }
    refreshMe();
    const n = recallName();
    if (n) { setName(n); setSaved(true); }
    const cur = load();
    if (cur && cur.sessionId) setResume(cur);
    // 코드가 이미 있으면 상호 칸, 아니면 코드 칸에 커서 (넓은 화면에서만: 휴대폰은 키보드가 갑자기 뜨지 않게)
    if (window.matchMedia('(min-width: 901px)').matches) (qc && !n ? nameRef : !qc ? codeRef : null)?.current?.focus();
  }, []);

  async function go(e) {
    e.preventDefault();
    setErr(''); setBad('');
    const c = cleanCode(code), n = name.trim();
    if (!c) { setBad('code'); setErr('접속 코드를 적어 주세요.'); codeRef.current?.focus(); return; }
    if (!n) { setBad('name'); setErr('상호(제품명)를 적어 주세요.'); nameRef.current?.focus(); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/session/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: c, name: n }) });
      const j = await r.json();
      if (!j.ok) {
        const msg = j.error || '입장하지 못했어요.';
        setErr(msg);
        if (/코드/.test(msg)) { setBad('code'); codeRef.current?.focus(); codeRef.current?.select(); }
        return;
      }
      startSession({ code: c, name: n, sessionId: j.sessionId, remaining: j.remaining, member: false });
      rememberName(n);
      router.push('/store');
    } catch {
      setErr('인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally { setBusy(false); }
  }

  const loading = me === null;
  const member = !!(me && me.enabled);
  const legacy = !loading && (!member || me.legacyCode === true); // 회원 기능이 꺼진 비상시에만 코드 입장
  const inside = !!(member && me.loggedIn && me.profile); // 로그인 후 첫 화면: 흰 카드들을 크림 바탕에 바로 놓음
  return (
    <>
      <Steps now={1} back={member && me.loggedIn && me.profile ? { href: '/me', label: '내 정보' } : undefined} onHelp={() => setHelp(true)} />
      {help && (
        <div className="ovl" role="dialog" aria-modal="true" aria-label="사용 설명" onClick={(e) => { if (e.target === e.currentTarget) setHelp(false); }}>
          <div className="dlg2"><HowTo /><button type="button" className="btn main" onClick={() => setHelp(false)}>알겠어요</button></div>
        </div>
      )}
      <div className={'entry fsz' + (inside ? ' inside' : '')}>
        <div className={'card cream entryCard' + (inside ? ' plain' : '')}>
          {!(member && me.loggedIn && me.profile) && <div>
            <span className="chip">이제 내 생각이 영상이 돼요</span>
            <h1>홍보 쇼츠 영상<br />바로 만들기</h1>
            <p className="lead">가게 사진과 간단한 소개만 넣으면 자막, 화면 전환, 배경음까지 어우러진 세로 쇼츠 영상을 완성해 드려요.</p>
          </div>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {resume && !(member && me.loggedIn && me.profile) && (
            <div className="resume">
              <span><b>{resume.name}</b> 작업이 남아 있어요.</span>
              <button type="button" className="btn" onClick={() => router.push('/store')}>이어서 하기 →</button>
            </div>
          )}
          {loading && <div className="mbox skel" role="status" aria-label="불러오는 중">{guess !== '0' ? <><i /><i /><i className="btnSkel" /></> : <span className="hint">불러오는 중…</span>}</div>}
          {member && <MemberBox me={me} onRefresh={refreshMe} />}
          {member && legacy && <div className="orline">또는</div>}
          {legacy && (
          <form onSubmit={go} noValidate style={{ display: 'contents' }}>
          {!member && <p className="notice">지금은 회원 로그인을 잠시 쓸 수 없어 수업 코드로 들어가요.</p>}
          <label>수업 코드
            <span className="inIcon"><Icon name="key" size={18} /><input ref={codeRef} className="code" type="text" value={code} onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="예: KD0101" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next"
              aria-invalid={bad === 'code'} aria-describedby="codeHint" /></span>
            <span className="hint" id="codeHint">코드는 강사님이 알려 드려요.</span>
          </label>
          <label>상호(제품명)
            <span className="inIcon"><Icon name="store" size={18} /><input ref={nameRef} type="text" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }}
              placeholder="예: 지리산 허브공방" enterKeyHint="go" aria-invalid={bad === 'name'} /></span>
            {saved && name && (
              <span className="hint">지난번 상호를 채웠어요. <button type="button" className="linkBtn" onClick={() => { forgetName(); setName(''); setSaved(false); nameRef.current?.focus(); }}>지우기</button></span>
            )}
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn main" type="submit" disabled={busy}>{busy ? '확인 중…' : <>시작하기 <Icon name="arrow" size={20} /></>}</button>
          </form>
          )}
          {!(me && me.loggedIn) && <HowTo />}
          <InstallButton />
          <p className="foot"><a href="/terms" className="linkBtn">이용약관</a> · <a href="/privacy" className="linkBtn">개인정보처리방침</a>{me && me.contact ? <> · <a href={`mailto:${me.contact}?subject=${encodeURIComponent('[KDI SHORTS] 문의')}`} className="linkBtn">문의하기</a></> : null}</p>
        </div>
        {!inside && <Showcase />}
      </div>
    </>
  );
}
