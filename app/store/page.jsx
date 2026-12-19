'use client';
// 2단계 · 가게·소스 (F-02 가게 정보, F-03 업종, F-04 길이, F-26 소스 넣기, F-29 화면 비율)
// 사진·글·영상(F-30)·붙여넣기(복사한 이미지) 소스 작동. Gemini 도우미(GeminiHelper)는 프롬프트만 만들어 주고 서버 연결 없음. 넣은 순서 = 장면 순서.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Steps from '../Steps';
import { load, save, clear } from '../../lib/local';
import { MAX_PHOTOS, MAX_VIDEOS, MAX_VIDEO_MB, MAX_VIDEO_TOTAL_MB, shrink, probeVideo, saveMedia, loadMedia, saveLogo, loadLogo, reportMedia } from '../../lib/photos';
import { plan, fmtSec, END_SEC } from '../../lib/plan';
import GeminiHelper from './GeminiHelper';
import LengthSlider from './LengthSlider';
import IndustryPicker from './IndustryPicker';
import { gemFor, voiceGender, purposeOf, findIndustry, EVENT_LABELS as EL } from '../../lib/industries';
import Icon from '../Icon';

const ASPECT_NAME = { '9:16': '세로 9:16', '16:9': '가로 16:9' };
const ASPECTS = [['9:16', '세로 9:16'], ['16:9', '가로 16:9']];
const VOICES = [['female', '여성'], ['male', '남성']];
const MODES = [['fast', '빠르게', 'AI가 끝까지 알아서 → 바로 완성'], ['detail', '자세히', '장면마다 보고 고치기 (추천)']];

export default function Store() {
  const router = useRouter();
  const [s, setS] = useState(null);
  const [media, setMedia] = useState([]); // 넣은 순서대로 [{ kind: 'photo'|'video', blob, url, dur? }]
  const [logo, setLogo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState(''); // 잘 된 알림(초록)
  const [writing, setWriting] = useState(null); // null | { i: -1(새 글) 또는 고칠 번호, v: 글 }
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const logoRef = useRef(null);

  useEffect(() => {
    (async () => {
      const list = await loadMedia();
      setMedia(list.map((m) => ({ ...m, url: URL.createObjectURL(m.blob) })));
      if (list.length) setSaved({ ok: true, saved: list.length, want: list.length });
      const lg = await loadLogo();
      if (lg) setLogo({ blob: lg, url: URL.createObjectURL(lg) });
    })();
  }, []);

  const photos = media.filter((m) => m.kind === 'photo');
  const videos = media.filter((m) => m.kind === 'video');
  // 저장 상태: '' | 'saving' | { ok, saved, want }
  const [saved, setSaved] = useState('');
  const commit = async (next) => {
    setMedia(next); setSaved('saving');
    let r;
    try { r = await saveMedia(next); } catch { r = { ok: false, saved: 0, want: next.length, way: 'fail' }; }
    setSaved(r);
    if (!r.ok) reportMedia('store-save-fail', r);
    return r;
  };

  async function addPhotos(files) {
    const room = MAX_PHOTOS - photos.length;
    const all = [...files];
    const pick = all.filter((f) => f.type.startsWith('image/')).slice(0, Math.max(0, room));
    if (!pick.length) { setMsg(room <= 0 ? `사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요.` : '사진 파일만 넣을 수 있어요.'); return; }
    setBusy(true); setMsg('');
    try {
      const add = [];
      for (const f of pick) { try { const b = await shrink(f); add.push({ kind: 'photo', blob: b, url: URL.createObjectURL(b) }); } catch { /* 못 읽는 사진은 건너뜀 */ } }
      await commit([...media, ...add]);
      if (add.length < pick.length) setMsg('열 수 없는 사진이 있어 빼고 넣었어요. (아이폰 HEIC는 JPG로 바꿔 주세요)');
      else if (all.length > pick.length) setMsg(`사진은 ${MAX_PHOTOS}장까지라 앞의 ${pick.length}장만 넣었어요.`);
    } finally { setBusy(false); }
  }
  async function addVideos(files) {
    const room = MAX_VIDEOS - videos.length;
    const all = [...files].filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name));
    const pick = all.slice(0, Math.max(0, room));
    if (!pick.length) { setMsg(room <= 0 ? `영상은 ${MAX_VIDEOS}개까지 넣을 수 있어요.` : '영상 파일만 넣을 수 있어요.'); return; }
    setBusy(true); setMsg('');
    const add = []; const bad = [];
    let total = videos.reduce((a, v) => a + (v.blob ? v.blob.size : 0), 0);
    try {
      for (const f of pick) {
        if (f.size > MAX_VIDEO_MB * 1048576) { bad.push(`${f.name}: 영상이 너무 커요(1GB 넘음). 더 짧게 잘라서 넣어 주세요`); continue; }
        if (total + f.size > MAX_VIDEO_TOTAL_MB * 1048576) { bad.push(`${f.name}: 영상을 너무 많이 넣었어요(합계 1.5GB 넘음). 안 쓰는 영상을 빼고 다시 넣어 주세요`); continue; }
        total += f.size;
        try { const info = await probeVideo(f); add.push({ kind: 'video', blob: f, dur: info.dur, url: URL.createObjectURL(f) });
          if (f.size > 250 * 1048576) bad.push(`${f.name}: 넣었어요. 다만 파일이 커서(250MB 넘음) 영상 속 원래 소리는 빠지고 그림만 써요. 소리가 필요하면 짧게 잘라서 넣어 주세요`); }
        catch { bad.push(`${f.name}: 이 폰에서 열 수 없는 영상이에요. 카메라로 다시 찍거나, 아이폰은 설정 → 카메라 → 포맷 → '높은 호환성'으로 바꿔 찍어 주세요`); }
      }
      await commit([...media, ...add]);
      if (bad.length) setMsg(bad.join(' / '));
      else if (all.length > pick.length) setMsg(`영상은 ${MAX_VIDEOS}개까지라 앞의 ${pick.length}개만 넣었어요.`);
    } finally { setBusy(false); }
  }
  async function removeMedia(i) { await commit(media.filter((_, k) => k !== i)); }
  async function moveMedia(i, d) {
    const j = i + d; if (j < 0 || j >= media.length) return;
    const next = [...media]; [next[i], next[j]] = [next[j], next[i]]; await commit(next);
  }
  function addDropped(files) {
    const list = [...files];
    const imgs = list.filter((f) => f.type.startsWith('image/'));
    const vids = list.filter((f) => f.type.startsWith('video/'));
    if (imgs.length) addPhotos(imgs).then(() => vids.length && addVideos(vids));
    else if (vids.length) addVideos(vids);
    else setMsg('사진이나 영상 파일만 넣을 수 있어요.');
  }
  // 복사한 이미지 붙여넣기 (Gemini 등에서 '이미지 복사' → 버튼 또는 Ctrl+V)
  async function pasteImages(list) {
    const files = list.map((b, i) => (b instanceof File && b.name ? b : new File([b], `붙여넣기_${Date.now()}_${i}.png`, { type: b.type || 'image/png' })));
    setNote('');
    const before = photos.length;
    await addPhotos(files);
    if (before < MAX_PHOTOS) setNote(`✓ 붙여 넣은 이미지 ${Math.min(files.length, MAX_PHOTOS - before)}장을 재료에 넣었어요.`);
  }
  async function pasteFromButton() {
    setMsg(''); setNote('');
    if (!navigator.clipboard || !navigator.clipboard.read) { setMsg('이 브라우저는 버튼 붙여넣기가 안 돼요. PC는 Ctrl+V, 휴대폰은 사진첩에 저장 후 📷 사진으로 넣어 주세요.'); return; }
    try {
      const items = await navigator.clipboard.read();
      const blobs = [];
      for (const it of items) { const t = it.types.find((x) => x.startsWith('image/')); if (t) blobs.push(await it.getType(t)); }
      if (!blobs.length) { setMsg('복사한 이미지가 없어요. Gemini 이미지에서 먼저 "이미지 복사"를 해 주세요.'); return; }
      await pasteImages(blobs);
    } catch (e) {
      setMsg('붙여넣기를 "허용"해 주세요. 계속 안 되면 PC는 Ctrl+V, 휴대폰은 사진첩에 저장 후 📷 사진으로 넣어 주세요.');
    }
  }
  const pasteRef = useRef(null);
  pasteRef.current = pasteImages;
  useEffect(() => {
    const onPaste = (e) => {
      const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => f.type.startsWith('image/'));
      if (!files.length) return; // 글 붙여넣기는 그대로
      e.preventDefault();
      pasteRef.current && pasteRef.current(files);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  async function setLogoFile(f) {
    if (!f) return;
    const b = await shrink(f, 800);
    setLogo({ blob: b, url: URL.createObjectURL(b) }); await saveLogo(b);
  }

  useEffect(() => {
    const cur = load();
    if (!cur || !cur.sessionId) { router.replace('/'); return; }
    setS({ store: { name: cur.name || '', phone: '', addr: '', line: '' }, industry: 'cosmetics', length: 30, aspect: '9:16', voice: 'female', mode: 'detail', ...cur });
  }, [router]);

  // 첫 화면 [사진으로 시작]·[글로 시작]에서 왔으면 그 칸을 바로 보여 줌
  const [startHint, setStartHint] = useState('');
  useEffect(() => {
    let st = ''; try { st = new URLSearchParams(window.location.search).get('start') || ''; } catch { st = ''; }
    if (st !== 'photo' && st !== 'text') return;
    setStartHint(st);
    if (st === 'text') setWriting({ i: -1, v: '' });
    setTimeout(() => { try { document.querySelector('.srcTiles')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* 무시 */ } }, 500);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return null;
  const texts = s.texts || [];
  const saving = busy || saved === 'saving';
  const saveBad = saved && saved !== 'saving' && !saved.ok && media.length > 0;
  // 만들 것(goal): video 영상 · poster 포스터 한 장 · letter 초대의 글만 — 첫 화면 카드에서 고름
  const goal = ['poster', 'letter'].includes(s.goal) ? s.goal : 'video';
  const has = goal === 'letter' ? !!s.store.name.trim() : goal === 'poster' ? (media.length > 0 || texts.length > 0 || !!s.store.name.trim()) : (media.length > 0 || texts.length > 0);
  const ready = has && !saving && !saveBad;
  const goHref = goal === 'video' ? '/lab.html' : `/lab.html?goal=${goal}`;
  const goText = goal === 'letter' ? '이 정보로 초대의 글 쓰기' : goal === 'poster' ? '이 재료로 포스터 만들기' : '이 재료로 쇼츠 만들기';
  const needMsg = goal === 'letter' ? '주인공·행사 이름을 먼저 적어 주세요.' : goal === 'poster' ? '사진이나 이름을 하나 이상 넣어 주세요.' : '사진 1장이나 글 1줄 이상 넣어 주세요.';
  const p = plan(s.length, media.map((m) => ({ kind: m.kind, dur: m.dur })));
  const set = (patch) => { const n = { ...s, ...patch }; setS(n); save(patch); };
  const setStore = (k, v) => set({ store: { ...s.store, [k]: v } });
  const ev = purposeOf(s.industry) !== 'shop';
  const saveText = () => {
    const v = (writing?.v || '').trim();
    if (!v) { setWriting(null); return; }
    const next = [...texts];
    if (writing.i >= 0) next[writing.i] = v; else next.push(v);
    set({ texts: next }); setWriting(null); setMsg('');
  };
  const removeText = (i) => set({ texts: texts.filter((_, k) => k !== i) });
  const Pills = ({ items, value, k }) => (
    <div className="row">
      {items.map(([v, label]) => (
        <button type="button" key={v} className={'pill' + (value === v ? ' on' : '')} aria-pressed={value === v} onClick={() => set({ [k]: v })}>{label}</button>
      ))}
    </div>
  );

  const caps = texts.join('\n').split(/\n+|(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const tiles = [
    ['camera', '사진', busy ? '넣는 중…' : `${photos.length}/${MAX_PHOTOS}장`, () => fileRef.current.click(), busy || photos.length >= MAX_PHOTOS],
    ['pen', '글', '자랑·메뉴·소개', () => setWriting({ i: -1, v: '' }), false],
    ['video', '영상', busy ? '넣는 중…' : `${videos.length}/${MAX_VIDEOS}개`, () => videoRef.current.click(), busy || videos.length >= MAX_VIDEOS],
    ['paste', '붙여넣기', 'Ctrl+V 이미지', pasteFromButton, busy || photos.length >= MAX_PHOTOS],
  ];

  return (
    <>
      <Steps now={2} back={{ href: '/', label: '← 이전' }} tag={goal === 'letter' ? '초대의 글 쓰기' : goal === 'poster' ? '포스터 한 장 만들기' : undefined} />
      <div className="goalBar" role="group" aria-label="만들 것 바꾸기">
        <span>지금 만드는 것</span>
        {[['video', '🎬 영상'], ['poster', '📄 포스터'], ['letter', '💌 초대의 글']].map(([g, l]) => (
          <button key={g} type="button" className={'pill' + (goal === g ? ' on' : '')} aria-pressed={goal === g} onClick={() => set({ goal: g })}>{l}</button>
        ))}
      </div>
      <div className="wrap fsz">
        <section className="card" style={{ flex: '1 1 380px' }}>
          <div className="cardHead"><h2><span className="num">1</span>{ev ? '행사 정보' : '우리 가게'}</h2><small>엔딩 카드와 자막에 쓰여요</small></div>
          <div className="grid2">
            <label>{ev ? EL.name : '상호'}<input type="text" value={s.store.name} onChange={(e) => setStore('name', e.target.value)} placeholder={ev ? EL.namePh : undefined} /></label>
            <label>{ev ? EL.phone : '전화번호'}<input type="text" value={s.store.phone} onChange={(e) => setStore('phone', e.target.value)} placeholder="010-0000-0000" /></label>
          </div>
          <label>{ev ? EL.addr : '주소 (선택)'}<input type="text" value={s.store.addr} onChange={(e) => setStore('addr', e.target.value)} placeholder={ev ? EL.addrPh : '예: 전북 남원시'} /></label>
          <label>{ev ? EL.line : '우리 가게 자랑 한 줄'}<input type="text" value={s.store.line} onChange={(e) => setStore('line', e.target.value)} placeholder={ev ? EL.linePh : '예: 남원 지리산 허브로 직접 만든 보습크림'} /></label>
          {ev && <p className="hint">🔒 이름·사진·장소가 들어가요. 단체방이나 SNS에 올리기 전에 공개해도 되는지 꼭 확인해 주세요.</p>}
          <span className="lab">업종·용도 <small style={{ fontWeight: 400 }}>(청첩장·잔치 같은 행사는 🎉 행사·초대)</small></span>
          <IndustryPicker value={s.industry} custom={s.industryText || ''} onPick={(patch) => set(patch)} goal={goal} />
          {goal === 'video' && <>
          <LengthSlider value={s.length} order={media.map((m) => ({ kind: m.kind, dur: m.dur }))} onChange={(v) => set({ length: v })} />
          <div className="grid2">
            <div><span className="lab">화면 비율</span><Pills items={ASPECTS} value={s.aspect} k="aspect" /></div>
            <div><span className="lab">목소리</span><Pills items={VOICES} value={voiceGender(s.voice)} k="voice" /></div>
          </div>
          </>}
        </section>
        {goal !== 'letter' && <section className="card" style={{ flex: '1.25 1 460px' }}>
          <div className="cardHead"><h2><span className="num">2</span>{goal === 'poster' ? '포스터 재료 넣기' : '쇼츠 재료 넣기'}</h2><small>가진 것을 아무거나 넣으세요</small></div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
          <input ref={videoRef} type="file" accept="video/*,.mp4,.mov,.m4v,.webm" multiple hidden onChange={(e) => { addVideos(e.target.files); e.target.value = ''; }} />
          <div className="srcTiles" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addDropped(e.dataTransfer.files); }}>
            {tiles.map(([ic, t, sub, fn, off]) => (
              <button key={t} type="button" className={'srcTile' + ((startHint === 'photo' && t === '사진') || (startHint === 'text' && t === '글') ? ' pulse' : '')} disabled={off} onClick={() => { setStartHint(''); fn(); }}>
                <Icon name={ic} size={24} />
                <b>{t}</b>
                <span>{sub}</span>
              </button>
            ))}
          </div>
          {startHint === 'photo' && <p className="ok" role="status" style={{ textAlign: 'center', margin: 0 }}>📷 위의 <b>사진</b> 칸을 눌러 사진을 골라 주세요</p>}
          <p className="hint" style={{ textAlign: 'center' }}>사진·영상은 이 칸으로 끌어다 놓아도 돼요 · 영상은 1개당 앞 {20}초까지 써요</p>
          <GeminiHelper industry={gemFor(s.industry).kind} sub={(findIndustry(s.industry) || {}).sub?.id || s.industry} goal={goal} indName={(() => { const f = findIndustry(s.industry); return f ? (/^\P{L}/u.test(f.sub.label) ? f.sub.label : `${f.group.icon} ${f.sub.label}`) : (s.industryText || ''); })()}
            defaultProduct={gemFor(s.industry).product} aspect={s.aspect} name={s.store.name}
            product={s.store.line || (texts[0] || '').split('\n')[0].slice(0, 40)} onPaste={pasteFromButton} />

          {writing && (
            <div className="srcBox" style={{ border: '1.5px solid var(--ind)' }}>
              <label>{writing.i >= 0 ? '글 고치기' : '글 소스 쓰기'}
                <textarea autoFocus rows={4} value={writing.v} onChange={(e) => setWriting({ ...writing, v: e.target.value })}
                  placeholder={'예: 남원 지리산 허브로 직접 만든 보습크림이에요.\n공방에서 소량씩 만들고, 선물 포장도 해 드려요.'}
                  style={{ border: '1px solid var(--line2)', borderRadius: 10, padding: 10, font: 'inherit', fontSize: 16, lineHeight: 1.5, fontWeight: 400 }} />
              </label>
              <div className="row">
                <button type="button" className="btn" style={{ background: 'var(--ind)', color: '#fff', border: 0 }} onClick={saveText}>넣기</button>
                <button type="button" className="btn" onClick={() => setWriting(null)}>취소</button>
              </div>
            </div>
          )}
          {msg && <p className="err" role="status">{msg}</p>}
          {note && !msg && <p className="gemOk" role="status">{note}</p>}

          <div className="srcBox">
            <div className="cardHead"><b style={{ fontSize: 14 }}>넣은 소스 ({media.length + texts.length + (logo ? 1 : 0)})</b>
              {media.length > 0 && <small>사진 {photos.length}장 · 영상 {videos.length}개 · 이 순서대로 이어 붙여요</small>}</div>
            {!media.length && !texts.length && <p className="hint">아직 넣은 재료가 없어요. 위에서 사진·글·영상을 넣어 보세요.</p>}
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => { setLogoFile(e.target.files[0]); e.target.value = ''; }} />
            <div className="thumbs">
              {media.map((m, i) => (
                <div key={m.url} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div className="thumb" style={m.kind === 'photo' ? { backgroundImage: `url(${m.url})` } : { background: '#1B2433' }}>
                    {m.kind === 'video' && <video src={`${m.url}#t=0.5`} muted playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    <span className="no">{i + 1}</span>
                    {m.kind === 'video' ? <span className="cap">영상 {fmtSec(m.dur || 0)}</span> : caps[i] && <span className="cap">{caps[i]}</span>}
                    <button type="button" className="x" aria-label={`${i + 1}번 ${m.kind === 'photo' ? '사진' : '영상'} 빼기`} onClick={() => removeMedia(i)}>×</button>
                  </div>
                  <div className="mv">
                    <button type="button" aria-label={`${i + 1}번을 앞으로`} disabled={i === 0} onClick={() => moveMedia(i, -1)}>◀</button>
                    <button type="button" aria-label={`${i + 1}번을 뒤로`} disabled={i === media.length - 1} onClick={() => moveMedia(i, 1)}>▶</button>
                  </div>
                </div>
              ))}
              {logo ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div className="thumb" style={{ background: `#fff url(${logo.url}) center/contain no-repeat`, border: '1px solid var(--line2)' }}><span className="cap" style={{ color: 'var(--sub)', textShadow: 'none' }}>로고</span></div>
                  <div className="mv"><button type="button" onClick={() => logoRef.current.click()}>바꾸기</button><button type="button" onClick={async () => { setLogo(null); await saveLogo(null); }}>빼기</button></div>
                </div>
              ) : (
                <button type="button" className="addLogo" onClick={() => logoRef.current.click()}><Icon name="plus" size={18} />로고<br />(선택)</button>
              )}
            </div>
            {texts.map((t, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: '#fff', border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }}>
                <Icon name="pen" size={16} style={{ color: 'var(--ind)', marginTop: 3, flex: 'none' }} />
                <span style={{ flex: 1, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{t.length > 80 ? t.slice(0, 80) + '…' : t}</span>
                <button type="button" className="btn" style={{ minHeight: 34, fontSize: 13, padding: '0 10px' }} onClick={() => setWriting({ i, v: t })}>고치기</button>
                <button type="button" className="btn" aria-label={`${i + 1}번 글 빼기`} style={{ minHeight: 34, fontSize: 13, padding: '0 10px' }} onClick={() => removeText(i)}>×</button>
              </div>
            ))}
          </div>
          <p className="hint">사진·영상은 이 기기 안에서만 쓰이고 서버로 보내지 않아요. 아래 '작업 끝내기'를 누르면 모두 지워져요.</p>
          {goal === 'video' && <>
          <span className="lab">어떻게 만들까요?</span>
          <div className="grid2">
            {MODES.map(([v, t, d]) => (
              <button type="button" key={v} className={'radioCard' + (s.mode === v ? ' on' : '')} aria-pressed={s.mode === v} onClick={() => set({ mode: v })}>
                <span className="dot" /><span><b>{t}</b><span>{d}</span></span>
              </button>
            ))}
          </div>
          <div className="summary" role="status">
            <span className="cardHead" style={{ alignItems: 'center' }}><span><Icon name="video" size={16} style={{ verticalAlign: -3, color: 'var(--ind)' }} /> 만들 영상: <b>{ASPECT_NAME[s.aspect]} · {fmtSec(p.total)}</b></span>
              <small>장면 {p.scenes}개{p.videoScenes ? ` (영상 ${p.videoScenes} + 사진 ${p.photoScenes})` : ''} + 끝 화면 {END_SEC}초</small></span>
            {p.repeats && <p className="warn">사진 {photos.length}장 → 장면 {p.photoScenes}개라 같은 사진이 반복돼요. 사진을 더 넣거나 길이를 줄여 보세요.</p>}
            {photos.length > p.photoScenes && p.photoScenes > 0 && <p className="warn">사진 {photos.length}장 중 {p.photoScenes}장만 영상에 들어가요. 위 길이 막대를 오른쪽으로 밀면 더 많이 들어가요.</p>}
            {p.short && <p className="warn">영상이 짧아서 고른 길이({fmtSec(s.length)})보다 짧은 {fmtSec(p.total)}로 만들어요. 사진을 넣으면 길이를 채워요.</p>}
            {p.trimmed && <p className="warn">길이에 맞추려고 영상 앞부분만 써요.</p>}
          </div>
          </>}
          {(saving || media.length > 0) && (saving
            ? <p className="hint" role="status" style={{ textAlign: 'center', margin: 0 }}>📷 사진·영상을 이 폰에 저장하는 중이에요. 잠깐만 기다려 주세요…</p>
            : saveBad
              ? <p className="err" role="alert">이 브라우저에서는 사진을 다음 화면으로 넘기지 못했어요 ({saved.saved}/{saved.want}). 사파리 일반 창(개인정보 보호 모드 아님)이나 크롬으로 열어서 다시 넣어 주세요.</p>
              : saved && saved.ok && <p className="ok" role="status" style={{ textAlign: 'center', margin: 0 }}>✓ {[photos.length && `사진 ${photos.length}장`, videos.length && `영상 ${videos.length}개`].filter(Boolean).join(' · ')} 저장됐어요. 다음 화면으로 그대로 넘어가요.</p>)}
          <a className="btn main" href={goHref} aria-disabled={!ready} style={ready ? undefined : { opacity: 0.45, cursor: 'default' }} onClick={(e) => { if (!ready) { e.preventDefault(); setMsg(saving ? '사진을 저장하는 중이에요. "저장됐어요"가 나온 뒤 눌러 주세요.' : saveBad ? '사진이 저장되지 않았어요. 위 안내대로 다른 브라우저로 열어 주세요.' : needMsg); } }}>{saving ? '📷 사진 넣는 중… 잠깐만요' : <>{goText} <Icon name="arrow" size={20} /></>}</a>
          <div className="footRow">
            <span><button type="button" className="textLink warnc" onClick={() => { clear(); router.replace('/'); }}>작업 끝내기 · 내 정보 지우기</button></span>
          </div>
        </section>}
        {goal === 'letter' && <section className="card" style={{ flex: '1 1 380px' }}>
          <div className="cardHead"><h2><span className="num">2</span>초대의 글 쓰기</h2><small>사진 없이 글만 만들어요</small></div>
          <p className="hint">주인공·행사 이름과 날짜·장소만 적으면 돼요. 다음 화면에서 느낌·계절을 고르면 AI가 글 3개를 써 줘요.</p>
          {msg && <p className="err" role="alert">{msg}</p>}
          <a className="btn main" href={goHref} aria-disabled={!ready} style={ready ? undefined : { opacity: 0.45, cursor: 'default' }} onClick={(e) => { if (!ready) { e.preventDefault(); setMsg(needMsg); } }}>{goText} <Icon name="arrow" size={20} /></a>
        </section>}
      </div>
    </>
  );
}
