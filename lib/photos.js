// 사진·영상 소스 임시 보관 (PRD F-02, F-21 공용 PC 보호, F-26 소스 넣기, F-30 영상 소스)
// - 이 브라우저(IndexedDB)에만 잠시 두고 서버로 보내지 않음
// - 사진은 긴 변 1920px JPEG로 줄여서, 영상은 원본 그대로 보관
// - 넣은 순서가 곧 영상 속 장면 순서: media = [{ kind: 'photo'|'video', blob, dur? }]
// - '작업 끝내기', 2시간 미사용, 다른 이름 입장 시 local.js clear()와 함께 모두 지움
const DB = 'kdi-shorts-photos';
const STORE = 'photos';
export const MAX_PHOTOS = 20;
export const MAX_VIDEOS = 10;
export const MAX_VIDEO_MB = 1000; // 긴·고화질 영상도 받음 (250MB 넘으면 원래 소리는 빠짐, 합계 한도는 아래)
export const MAX_VIDEO_TOTAL_MB = 1500; // 휴대폰 저장 공간 보호: 영상 합계 한도

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    let t, out;
    try { t = db.transaction(STORE, mode); out = fn(t.objectStore(STORE)); } catch (e) { db.close(); rej(e); return; }
    t.oncomplete = () => { db.close(); res(out instanceof IDBRequest ? out.result : out); };
    t.onerror = () => { db.close(); rej(t.error); };
    t.onabort = () => { db.close(); rej(t.error || new Error('abort')); };
  });
}

export async function shrink(file, max = 1920) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
}

// 영상 길이 재기 + 이 컴퓨터에서 재생되는지 확인 (아이폰 HEVC 등은 실패)
export function probeVideo(blob) {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(blob);
    const done = (fn, x) => { clearTimeout(to); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); fn(x); };
    const to = setTimeout(() => done(rej, new Error('timeout')), 20000);
    // 아이폰은 재생 전에는 내용을 안 불러올 때가 많아서, 길이·크기(메타데이터)만 확인되면 바로 통과
    const ok = () => v.videoWidth && isFinite(v.duration) && v.duration > 0;
    const check = () => { if (ok()) done(res, { dur: v.duration, w: v.videoWidth, h: v.videoHeight }); };
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'metadata';
    v.onloadedmetadata = check; v.onloadeddata = check; v.oncanplay = check;
    v.onerror = () => done(rej, new Error('decode'));
    v.src = url;
    // 2초 안에 소식이 없으면 소리 끈 채로 잠깐 재생해 불러오기를 깨움 (아이폰 대비)
    setTimeout(() => { if (!ok()) { try { const p = v.play(); if (p) p.then(() => v.pause()).catch(() => {}); } catch {} } }, 2000);
  });
}


// 저장: ① 보통(Blob) → 실패하면 ② 원본 데이터(ArrayBuffer)로 다시 → 저장 뒤 다시 꺼내 장수 확인
// (사파리 개인정보 보호 모드 등 일부 브라우저는 Blob 저장이 안 됨)
export const MEDIA_COUNT_KEY = 'kdi-media-count';
const toBuf = async (list) => Promise.all(list.map(async ({ kind, blob, dur }) => ({ kind, dur, type: blob.type || (kind === 'photo' ? 'image/jpeg' : 'video/mp4'), buf: await blob.arrayBuffer() })));
const fromStored = (m) => (m && m.buf && !m.blob ? { kind: m.kind, dur: m.dur, blob: new Blob([m.buf], { type: m.type }) } : m);
export async function saveMedia(list) {
  const plain = list.map(({ kind, blob, dur }) => ({ kind, blob, dur }));
  let way = 'blob';
  try { await tx('readwrite', (s) => s.put(plain, 'media')); } catch {
    way = 'buf';
    try { await tx('readwrite', (s) => s.put(null, 'media')); } catch { /* 무시 */ }
    try { const b = await toBuf(plain); await tx('readwrite', (s) => s.put(b, 'media')); } catch { way = 'fail'; }
  }
  const back = await loadMedia();
  const ok = back.length === plain.length && back.every((m) => m.blob instanceof Blob && m.blob.size > 0);
  try { localStorage.setItem(MEDIA_COUNT_KEY, String(plain.length)); } catch { /* 무시 */ }
  return { ok, saved: back.length, want: plain.length, way: ok ? way : 'fail' };
}
export async function loadMedia() {
  try {
    const v = await tx('readonly', (s) => s.get('media'));
    if (Array.isArray(v)) return v.map(fromStored).filter((m) => m && m.blob instanceof Blob);
    const old = await tx('readonly', (s) => s.get('list')); // 예전 방식(사진만) 호환
    return Array.isArray(old) ? old.map((blob) => ({ kind: 'photo', blob })) : [];
  } catch { return []; }
}
// 사진 넘김 결과만 기록 (사진·이름·글은 보내지 않음: 장수·성공 여부·브라우저 종류만)
export function reportMedia(ev, info) {
  try {
    const body = JSON.stringify({ ev, want: info.want | 0, got: info.saved ?? info.got ?? 0, way: info.way || '' });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/diag', new Blob([body], { type: 'application/json' }));
    else fetch('/api/diag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* 기록 실패는 무시 */ }
}
export async function saveLogo(blob) { return tx('readwrite', (s) => (blob ? s.put(blob, 'logo') : s.delete('logo'))); }
export async function loadLogo() { try { const v = await tx('readonly', (s) => s.get('logo')); return v instanceof Blob ? v : null; } catch { return null; } }
export function clearPhotos() { try { indexedDB.deleteDatabase(DB); } catch { /* 지원 안 하는 환경 */ } try { localStorage.removeItem(MEDIA_COUNT_KEY); } catch { /* 무시 */ } }
