/*
 * KDI SHORTS subject emphasis: find a person in a photo (Google MediaPipe Selfie Segmentation,
 * hosted on our own site under /mp/, runs only in the browser - photos never leave the device)
 * and change only the background so the person stands out. Photos without a person get a soft
 * spotlight (edges darker, center unchanged). Product and logo shapes/colors are not changed.
 * Exposed as window.KDISubject. ASCII only.
 *
 *   KDISubject.analyze(img) -> Promise<{ person: boolean, mask: canvas|null }>
 *   KDISubject.render(img, info, mode) -> canvas   mode: 'blur' | 'color' | 'glow'
 */
(function () {
  'use strict';
  const MAXS = 1400;
  const dims = (el) => [el.naturalWidth || el.width || 1, el.naturalHeight || el.height || 1];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function scaled(img) { const [w, h] = dims(img); const k = Math.min(1, MAXS / Math.max(w, h)); const c = mk(w * k, h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }

  // ---- load the segmenter once (script + wasm + model from /mp/)
  let SEG = null, LOADING = null, QUEUE = Promise.resolve();
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = ok; s.onerror = () => no(new Error('script')); document.head.appendChild(s); }); }
  function load() {
    if (SEG) return Promise.resolve(SEG);
    if (LOADING) return LOADING;
    LOADING = (async () => {
      if (!window.SelfieSegmentation) await loadScript('/mp/selfie_segmentation.js');
      const s = new window.SelfieSegmentation({ locateFile: (f) => '/mp/' + f });
      s.setOptions({ modelSelection: 0, selfieMode: false });
      await s.initialize();
      SEG = s; return s;
    })().catch((e) => { LOADING = null; throw e; });
    return LOADING;
  }
  function segment(cv) {
    const job = QUEUE.then(() => load()).then((s) => new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('timeout')), 15000);
      s.onResults((res) => { clearTimeout(t); const m = mk(cv.width, cv.height); m.getContext('2d').drawImage(res.segmentationMask, 0, 0, m.width, m.height); ok(m); });
      s.send({ image: cv }).catch((e) => { clearTimeout(t); no(e); });
    }));
    QUEUE = job.catch(() => {});
    return job;
  }
  // the model's confidence is in the mask's alpha. coverage = sure person area; clean = sure / any
  function coverage(mask) {
    const s = mk(64, 64), g = s.getContext('2d'); g.drawImage(mask, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data; let sure = 0, any = 0;
    for (let i = 3; i < d.length; i += 4) { if (d[i] > 40) any++; if (d[i] > 180) sure++; }
    return { cov: sure / (64 * 64), clean: any ? sure / any : 0 };
  }
  // turn the model mask into an alpha mask (person opaque), with soft edges
  function alphaMask(mask) {
    const w = mask.width, h = mask.height, a = mk(w, h), g = a.getContext('2d');
    g.drawImage(mask, 0, 0); const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const t = Math.min(255, Math.max(0, (d[i + 3] - 90) * 2.0)); d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = t; }
    g.putImageData(id, 0, 0);
    const s = mk(w / 6, h / 6); const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(a, 0, 0, s.width, s.height);
    const out = mk(w, h), og = out.getContext('2d'); og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
    og.drawImage(s, 0, 0, w, h); og.globalCompositeOperation = 'destination-in'; og.drawImage(a, 0, 0); // keep inside, soft only at the edge
    og.globalCompositeOperation = 'source-over'; og.globalAlpha = 0.6; og.drawImage(a, 0, 0); og.globalAlpha = 1;
    return out;
  }

  const CACHE = new WeakMap();
  async function analyze(img) {
    if (CACHE.has(img)) return CACHE.get(img);
    const p = (async () => {
      const cv = scaled(img);
      try { const m = await segment(cv); const { cov, clean } = coverage(m); const person = cov > 0.08 && cov < 0.85 && clean > 0.6; return { person, cov, clean, mask: person ? alphaMask(m) : null, base: cv }; }
      catch (e) { return { person: false, cov: 0, mask: null, base: cv, failed: true }; }
    })();
    CACHE.set(img, p); return p;
  }

  // smooth blur: halve step by step down to 1/k, then double back up (no blocky look, works on every phone)
  function blurOf(cv, k) {
    let cur = cv; const steps = [];
    while (cur.width / 2 >= cv.width / k && cur.width > 8) { const n = mk(cur.width / 2, cur.height / 2), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); steps.push(cur); cur = n; }
    while (steps.length) { const t = steps.pop(); const n = mk(t.width, t.height), g = n.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
    return cur;
  }
  function spotlight(g, w, h, a) {
    const v = g.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + a + ')'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  function bgFor(mode, base, mask) {
    const w = base.width, h = base.height, c = mk(w, h), g = c.getContext('2d');
    if (mode === 'color') {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#22357E'); gr.addColorStop(1, '#3B2A20'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, Math.max(w, h) * 0.6); r.addColorStop(0, 'rgba(233,166,107,0.45)'); r.addColorStop(1, 'rgba(233,166,107,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    } else if (mode === 'glow') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#FFE9CF'); gr.addColorStop(1, '#F3B57A'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      let x = 7; const rnd = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
      for (let i = 0; i < 22; i++) { const cx = rnd() * w, cy = rnd() * h, r = (0.04 + rnd() * 0.1) * Math.max(w, h); const b = g.createRadialGradient(cx, cy, 0, cx, cy, r); b.addColorStop(0, 'rgba(255,255,255,0.55)'); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); }
    } else { // blur: the photo's own background, softly blurred and a bit darker
      // 사람 자리를 비운 배경만 흐리게 → 머리카락 둘레에 사람 색이 번져 보이지 않게
      g.drawImage(blurOf(base, 64), 0, 0);
      if (mask) { const inv = mk(w, h), ig = inv.getContext('2d'); ig.drawImage(base, 0, 0); ig.globalCompositeOperation = 'destination-out';
        const r = Math.max(2, Math.round(Math.max(w, h) * 0.012)); for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) ig.drawImage(mask, dx, dy);
        g.drawImage(blurOf(inv, 64), 0, 0); g.drawImage(blurOf(inv, 22), 0, 0); }
      else g.drawImage(blurOf(base, 22), 0, 0);
      g.fillStyle = 'rgba(20,16,12,0.18)'; g.fillRect(0, 0, w, h);
    }
    return c;
  }
  const OUT = new WeakMap();
  function render(img, info, mode) {
    if (!info) return img;
    let m = OUT.get(img); if (!m) { m = new Map(); OUT.set(img, m); }
    if (m.has(mode)) return m.get(mode);
    const base = info.base, w = base.width, h = base.height;
    let c;
    if (info.person && info.mask) {
      c = bgFor(mode, base, info.mask); const g = c.getContext('2d');
      const p = mk(w, h), pg = p.getContext('2d'); pg.drawImage(info.mask, 0, 0); pg.globalCompositeOperation = 'source-in'; pg.drawImage(base, 0, 0);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.28)'; g.shadowBlur = Math.max(w, h) * 0.012; g.drawImage(p, 0, 0); g.restore();
    } else { // no person: soft spotlight on the original photo (center unchanged)
      c = mk(w, h); const g = c.getContext('2d'); g.drawImage(base, 0, 0); spotlight(g, w, h, 0.38);
    }
    m.set(mode, c); return c;
  }
  window.KDISubject = { analyze, render, load };
})();
