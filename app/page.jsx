'use client';
// 1단계 · 입장 (F-01 접속 코드) — 코드와 상호만. 재료는 다음 화면 '소스 넣기'(F-26)에서
// - QR 바로 입장: shorts.kdi.run/?code=KD0101 → 코드 칸 자동 채움
// - 상호 기억: 다음 입장 때 자동으로 채움 ("지우기"로 삭제)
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

// 회원 기능이 켜지면 수업 코드 입장은 접어서 보여 줌 (전환 기간)
function Wrap({ on, children }) {
  if (!on) return children;
  return <details className="legacy"><summary>수업 코드로 입장 (기존 방식)</summary><div>{children}</div></details>;
}

export default function Entry() {
  const router = useRouter();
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
  const [me, setMe] = useState(null); // 회원 기능 상태 (꺼져 있으면 예전 화면 그대로)
  const refreshMe = () => getMe().then(setMe);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const qc = q.get('code');
    if (qc) setCode(cleanCode(qc).slice(0, 20));
    if (q.get('need')) setNotice('먼저 입장해 주세요.');
    if (q.get('loginError')) setNotice('로그인하지 못했어요. 다시 눌러 주세요.');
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

  const member = !!(me && me.enabled);
  const legacy = !member || me.legacyCode !== false;
  return (
    <>
      <Steps now={1} />
      <div className="entry">
        <div className="card cream entryCard">
          <div>
            <span className="chip">이제 내 생각이 영상이 돼요</span>
            <h1>홍보 쇼츠 영상<br />바로 만들기</h1>
            <p className="lead">가게 사진과 간단한 소개만 넣으면 자막, 화면 전환, 배경음까지 어우러진 세로 쇼츠 영상을 완성해 드려요.</p>
          </div>
          {notice && <p className="notice" role="status">{notice}</p>}
          {resume && (
            <div className="resume">
              <span><b>{resume.name}</b> 작업이 남아 있어요.</span>
              <button type="button" className="btn" onClick={() => router.push('/store')}>이어서 하기 →</button>
            </div>
          )}
          {member && <MemberBox me={me} onRefresh={refreshMe} />}
          {member && legacy && <div className="orline">또는</div>}
          {(!member || legacy) && (
          <form onSubmit={go} noValidate style={{ display: 'contents' }}>
          <Wrap on={member}>
          <label>접속 코드
            <span className="inIcon"><Icon name="key" size={18} /><input ref={codeRef} className="code" type="text" value={code} onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="예: KD0101" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="next"
              aria-invalid={bad === 'code'} aria-describedby="codeHint" /></span>
            <span className="hint" id="codeHint">코드는 별도로 안내해 드려요.</span>
          </label>
          <label>상호(제품명)
            <span className="inIcon"><Icon name="store" size={18} /><input ref={nameRef} type="text" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }}
              placeholder="예: 지리산 허브공방" enterKeyHint="go" aria-invalid={bad === 'name'} /></span>
            {saved && name && (
              <span className="hint">지난번 상호를 채웠어요. <button type="button" className="linkBtn" onClick={() => { forgetName(); setName(''); setSaved(false); nameRef.current?.focus(); }}>지우기</button></span>
            )}
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className={member ? 'btn' : 'btn main'} type="submit" disabled={busy} style={member ? { minHeight: 50, fontSize: 16 } : undefined}>{busy ? '확인 중…' : <>{member ? '수업 코드로 입장' : '시작하기'} <Icon name="arrow" size={20} /></>}</button>
          </Wrap>
          </form>
          )}
          <InstallButton />
        </div>
        <Showcase />
      </div>
    </>
  );
}
