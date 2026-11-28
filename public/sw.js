// KDI SHORTS 서비스워커 — 저장(캐시)은 '인터넷 끊김 안내' 한 장만.
// 화면·영상·AI 요청은 모두 그대로 인터넷으로 보냄 → 사이트를 고치면 앱에도 바로 반영
const OFFLINE = '/offline';
const CACHE = 'kdi-offline-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/kdi-logo.svg'])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// 안드로이드 '공유 → KDI SHORTS': 받은 음악·사진·영상을 이 기기 안(IndexedDB)에만 잠시 두고 만들기 화면으로
const INBOX_MAX = 300 * 1024 * 1024;
function inboxPut(val) {
  return new Promise((res) => {
    try {
      const r = indexedDB.open('kdi-shorts-inbox', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('items');
      r.onsuccess = () => {
        const db = r.result;
        try { const t = db.transaction('items', 'readwrite'); t.objectStore('items').put(val, 'last'); t.oncomplete = () => { db.close(); res(true); }; t.onerror = () => { db.close(); res(false); }; }
        catch (err) { db.close(); res(false); }
      };
      r.onerror = () => res(false);
    } catch (err) { res(false); }
  });
}
async function takeShare(req) {
  let ok = false;
  try {
    const fd = await req.formData();
    const box = { at: Date.now(), bgm: null, media: [], link: '' };
    let size = 0;
    for (const f of fd.getAll('files')) {
      if (!f || typeof f === 'string' || !f.size) continue;
      size += f.size; if (size > INBOX_MAX) break;
      const type = f.type || '';
      const name = f.name || '';
      if (type.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg)$/i.test(name)) { if (!box.bgm) box.bgm = { blob: f, name, type }; }
      else if (type.startsWith('image/')) box.media.push({ kind: 'photo', blob: f });
      else if (type.startsWith('video/')) box.media.push({ kind: 'video', blob: f });
    }
    box.link = String(fd.get('url') || fd.get('text') || '').slice(0, 500);
    ok = await inboxPut(box);
  } catch (err) { ok = false; }
  return Response.redirect(ok ? '/lab.html?inbox=1' : '/lab.html?inbox=fail', 303);
}
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method === 'POST' && new URL(r.url).pathname === '/share-in') { e.respondWith(takeShare(r)); return; }
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).catch(() => caches.match(OFFLINE).then((m) => m || Response.error())));
    return;
  }
  if (new URL(r.url).pathname === '/kdi-logo.svg') {
    e.respondWith(fetch(r).catch(() => caches.match('/kdi-logo.svg').then((m) => m || Response.error())));
  }
});
