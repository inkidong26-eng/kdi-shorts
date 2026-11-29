'use client';
// 숫자 6자리 입력칸 (폰 숫자 키패드가 뜸) + 숫자 정하기 상자
import { useEffect, useRef, useState } from 'react';
import { weakPin } from '../lib/pin-rules';

export const PIN_KEYS = { email: 'kdi-last-email', on: 'kdi-pin-on', later: 'kdi-pin-later' };
export const getLS = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
export const setLS = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* 무시 */ } };

// 6칸 동그라미. 실제 입력은 투명한 칸 하나(type=password, 숫자 키패드)
export function PinPad({ value, onChange, onDone, label, autoFocus, disabled }) {
  const ref = useRef(null);
  useEffect(() => { if (autoFocus) setTimeout(() => ref.current?.focus(), 150); }, [autoFocus]);
  return (
    <label className="pinPad" onClick={() => ref.current?.focus()}>
      <span className="pinLabel">{label}</span>
      <span className="pinDots" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className={i < value.length ? 'on' : ''} />)}</span>
      <input ref={ref} className="pinIn" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" maxLength={6} disabled={disabled}
        aria-label={label} value={value}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); onChange(v); if (v.length === 6 && onDone) onDone(v); }} />
    </label>
  );
}

// 숫자 정하기 (두 번 입력) — 로그인한 상태에서
export function PinSetup({ email, onSaved, onLater, title }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [step, setStep] = useState(1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(second) {
    if (second !== a) { setMsg('두 번 누른 숫자가 달라요. 처음부터 다시 눌러 주세요.'); setA(''); setB(''); setStep(1); return; }
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/auth/pin/set', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: a }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(j.message || '저장하지 못했어요. 다시 해 주세요.'); setA(''); setB(''); setStep(1); return; }
      setLS(PIN_KEYS.on, '1'); if (email) setLS(PIN_KEYS.email, email); setLS(PIN_KEYS.later, '');
      onSaved && onSaved();
    } catch { setMsg('인터넷 연결을 확인하고 다시 해 주세요.'); } finally { setBusy(false); }
  }
  return (
    <div className="pinSetup">
      <b>{title || '🔢 다음부터 쓸 숫자 6자리를 정해 주세요'}</b>
      <span className="hint">다음부터는 메일 대신 이 숫자만 누르면 로그인돼요. 아이폰·안드로이드·컴퓨터 모두 같아요.</span>
      {step === 1 ? (
        <PinPad key="a" label="숫자 6자리" value={a} onChange={setA} autoFocus onDone={(v) => { const w = weakPin(v); if (w) { setMsg(w); setA(''); return; } setStep(2); setMsg(''); }} />
      ) : (
        <PinPad key="b" label="한 번 더 눌러 주세요" value={b} onChange={setB} autoFocus disabled={busy} onDone={(v) => save(v)} />
      )}
      {msg && <p className="err" role="alert">{msg}</p>}
      {busy && <span className="hint">저장하는 중…</span>}
      <span className="hint">111111·123456처럼 쉬운 숫자는 안 돼요. 5번 틀리면 잠기고, 메일로 풀 수 있어요.</span>
      {onLater && <button type="button" className="linkBtn" onClick={onLater} style={{ alignSelf: 'flex-start', minHeight: 44 }}>나중에 할게요</button>}
    </div>
  );
}
