'use client';
// 처음 가입 (한 번만): 이름 + (카카오 이메일 없을 때) 연락 이메일 + 수업 코드(선택) + 필수 동의 3가지
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Steps from '../Steps';
import { getMe } from '../../lib/authClient';

export default function Join() {
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [f, setF] = useState({ name: '', contactEmail: '', classCode: '', agreeTerms: false, agreePrivacy: false, agreeAge: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    getMe().then((m) => {
      if (!m.enabled || !m.loggedIn) { router.replace('/'); return; }
      if (m.profile) { router.replace('/'); return; }
      setMe(m);
      setF((x) => ({ ...x, name: (m.suggestName || '').slice(0, 30) }));
    });
  }, [router]);

  if (!me) return null;
  const all = f.agreeTerms && f.agreePrivacy && f.agreeAge;
  const setAll = (v) => setF({ ...f, agreeTerms: v, agreePrivacy: v, agreeAge: v });

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) { setErr('이름을 2글자 이상 적어 주세요.'); return; }
    if (me.needEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.contactEmail.trim())) { setErr('연락받을 이메일을 정확히 적어 주세요.'); return; }
    if (!all) { setErr('필수 동의 3가지에 모두 체크해 주세요.'); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!j.ok) { setErr(j.error || '저장하지 못했어요.'); return; }
      router.replace('/?welcome=1');
    } catch { setErr('인터넷 연결을 확인하고 다시 눌러 주세요.'); } finally { setBusy(false); }
  }

  const inp = { height: 52, border: '1px solid var(--line2)', borderRadius: 10, padding: '0 14px', font: 'inherit', fontSize: 17 };
  return (
    <>
      <Steps now={1} back={{ href: '/', label: '← 처음으로' }} />
      <form className="page" onSubmit={submit} noValidate>
        <div className="card" style={{ gap: 16 }}>
          <h1 style={{ fontSize: 22, margin: 0, color: 'var(--navy2)' }}>처음 한 번만 적어 주세요</h1>
          <label>이름
            <input style={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="예: 홍길동" autoComplete="name" />
            <span className="hint">관리자 화면에 보여요. 실명을 권해요.</span>
          </label>
          {me.needEmail && (
            <label>연락받을 이메일
              <input style={inp} type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} placeholder="예: hong@gmail.com" autoComplete="email" />
              <span className="hint">카카오에서 이메일을 받지 못해 직접 적어 주세요. 추가 승인 안내에 써요.</span>
            </label>
          )}
          <label>수업 코드 (선택)
            <input style={inp} value={f.classCode} onChange={(e) => setF({ ...f, classCode: e.target.value.toUpperCase() })} placeholder="예: KD1203 (수업에서 들은 코드)" autoCapitalize="characters" />
            <span className="hint">수업을 듣는 분만 적어요. 강사님이 수업별로 횟수를 한 번에 늘려 드릴 때 써요.</span>
          </label>
          <label className="chk all"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />전체 동의</label>
          <label className="chk"><input type="checkbox" checked={f.agreeTerms} onChange={(e) => setF({ ...f, agreeTerms: e.target.checked })} />[필수] <a href="/terms" target="_blank" className="linkBtn">이용약관</a> 동의</label>
          <label className="chk"><input type="checkbox" checked={f.agreePrivacy} onChange={(e) => setF({ ...f, agreePrivacy: e.target.checked })} />[필수] <a href="/privacy" target="_blank" className="linkBtn">개인정보 수집·이용</a> 동의</label>
          <label className="chk"><input type="checkbox" checked={f.agreeAge} onChange={(e) => setF({ ...f, agreeAge: e.target.checked })} />[필수] 만 14세 이상이에요</label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn main" type="submit" disabled={busy}>{busy ? '저장 중…' : '가입 완료'}</button>
        </div>
      </form>
    </>
  );
}
