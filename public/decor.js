/*
 * KDI SHORTS photo looks: make one photo look different in each scene
 * (color grades + layouts), drawn in the browser on a canvas. The engine is not changed:
 * the lab hands these canvases to the engine as extra "photos".
 * Exposed as window.KDIDecor. ASCII only.
 *
 *   KDIDecor.make(img, look, W, H) -> canvas (cached)
 *   looks: 'lite' (gently brightened original, same shape as the photo)
 *          full-frame W x H: 'warm' 'cool' 'vivid' 'soft' 'duo' 'card' 'split' 'grid' 'frame'
 */
(function () {
  'use strict';
  const NAVY = [34, 53, 126], CREAM = [255, 226, 184], INK = [59, 42, 32];
  const dims = (el) => [el.naturalWidth || el.videoWidth || el.width || 1, el.naturalHeight || el.videoHeight || el.height || 1];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  // draw img to cover box (x,y,w,h), centered on focus fx,fy, extra zoom z
  function cover(g, img, x, y, w, h, fx, fy, z) {
    const [iw, ih] = dims(img); const k = Math.max(w / iw, h / ih) * (z || 1);
    const dw = iw * k, dh = ih * k;
    let dx = x + w / 2 - dw * (fx == null ? 0.5 : fx), dy = y + h / 2 - dh * (fy == null ? 0.5 : fy);
    dx = Math.min(x, Math.max(x + w - dw, dx)); dy = Math.min(y, Math.max(y + h - dh, dy));
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(img, dx, dy, dw, dh); g.restore();
  }
  function contain(g, img, x, y, w, h) {
    const [iw, ih] = dims(img); const k = Math.min(w / iw, h / ih); const dw = iw * k, dh = ih * k;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); return [x + (w - dw) / 2, y + (h - dh) / 2, dw, dh];
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

  // color grade a region of a canvas in place
  const GRADES = {
    lite: { c: 1.06, s: 1.12, r: [1, 0], g: [1, 0], b: [1, 0], lift: 0 },
    warm: { c: 1.08, s: 1.15, r: [1.09, 12], g: [1.02, 5], b: [0.85, 0], lift: 0 },
    cool: { c: 1.08, s: 0.9, r: [0.86, 0], g: [1.0, 6], b: [1.14, 18], lift: 0 },
    vivid: { c: 1.16, s: 1.32, r: [1, 0], g: [1, 0], b: [1, 0], lift: 0 },
    soft: { c: 0.86, s: 0.78, r: [1.05, 10], g: [1.0, 6], b: [0.92, 0], lift: 34 },
  };
  function grade(cv, name, x, y, w, h) {
    const g = cv.getContext('2d'); x = x || 0; y = y || 0; w = w || cv.width; h = h || cv.height;
    const id = g.getImageData(x, y, w, h), d = id.data;
    if (name === 'duo' || name === 'mono') {
      const a = name === 'duo' ? [52, 30, 22] : [20, 20, 20], b = name === 'duo' ? [255, 222, 170] : [245, 245, 245];
      const L = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) { let t = i / 255; t = t * t * (3 - 2 * t); for (let c = 0; c < 3; c++) L[i * 3 + c] = a[c] + (b[c] - a[c]) * t; }
      for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = L[l * 3]; d[i + 1] = L[l * 3 + 1]; d[i + 2] = L[l * 3 + 2]; }
    } else {
      const p = GRADES[name] || GRADES.lite;
      const lut = [p.r, p.g, p.b].map(([m, add]) => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { let v = (i - 128) * p.c + 128; v = v * m + add; v = p.lift + v * (255 - p.lift) / 255; t[i] = clamp(v); } return t; });
      const s = p.s;
      for (let i = 0; i < d.length; i += 4) {
        let r = lut[0][d[i]], gg = lut[1][d[i + 1]], b = lut[2][d[i + 2]];
        const l = (r * 77 + gg * 150 + b * 29) >> 8;
        d[i] = clamp(l + (r - l) * s); d[i + 1] = clamp(l + (gg - l) * s); d[i + 2] = clamp(l + (b - l) * s);
      }
    }
    g.putImageData(id, x, y);
  }
  function vignette(g, W, H, a) {
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + (a || 0.35) + ')'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  // smooth blur on every phone: shrink step by step, then grow back step by step (no blocky squares)
  function blurBg(g, img, W, H, look) {
    const base = mk(W / 2, H / 2); cover(base.getContext('2d'), img, 0, 0, base.width, base.height); if (look) grade(base, look);
    let cur = base; const steps = [];
    while (cur.width > W / 32 && cur.width > 8) { const n = mk(cur.width / 2, cur.height / 2), ng = n.getContext('2d'); ng.imageSmoothingQuality = 'high'; ng.drawImage(cur, 0, 0, n.width, n.height); steps.push(cur); cur = n; }
    while (steps.length) { const t = steps.pop(), n = mk(t.width, t.height), ng = n.getContext('2d'); ng.imageSmoothingEnabled = true; ng.imageSmoothingQuality = 'high'; ng.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, W, H);
  }

  function build(img, look, W, H) {
    const [iw, ih] = dims(img);
    if (look.indexOf('g-') === 0) { // same shape as the photo with a color grade (posters): g-warm g-cool g-vivid g-duo g-soft
      const k = Math.min(1, 2000 / Math.max(iw, ih)); const c = mk(iw * k, ih * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); grade(c, look.slice(2)); return c;
    }
    if (look === 'lite') { // same shape as the photo, gently brightened (max 1600 px)
      const k = Math.min(1, 1600 / Math.max(iw, ih)); const c = mk(iw * k, ih * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); grade(c, 'lite'); return c;
    }
    const c = mk(W, H), g = c.getContext('2d'); const port = H >= W;
    if (look === 'whole' || look === 'whole-lite') { // whole photo on a smooth blurred copy of itself (instead of the engine's bars)
      blurBg(g, img, W, H, look === 'whole-lite' ? 'lite' : null); g.fillStyle = 'rgba(15,12,10,0.22)'; g.fillRect(0, 0, W, H);
      const k = Math.min(W / iw, (H * 0.9) / ih), dw = iw * k, dh = ih * k, x = (W - dw) / 2, y = (H - dh) / 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = Math.min(W, H) * 0.03; g.drawImage(img, x, y, dw, dh); g.restore();
      if (look === 'whole-lite') grade(c, 'lite', Math.round(x), Math.round(y), Math.round(dw), Math.round(dh));
      return c;
    }
    if (look === 'warm' || look === 'cool' || look === 'vivid' || look === 'soft' || look === 'duo') {
      cover(g, img, 0, 0, W, H); grade(c, look); vignette(g, W, H, look === 'soft' ? 0.18 : 0.32); return c;
    }
    if (look === 'card') { // polaroid card on a soft blurred background
      blurBg(g, img, W, H, 'soft'); g.fillStyle = 'rgba(34,53,126,0.28)'; g.fillRect(0, 0, W, H);
      const bw = W * (port ? 0.8 : 0.5), bh = H * (port ? 0.6 : 0.76), pad = Math.round(Math.min(W, H) * 0.025);
      g.save(); g.translate(W / 2, H * (port ? 0.56 : 0.5)); g.rotate(-0.04);
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 40; g.shadowOffsetY = 16;
      g.fillStyle = '#fff'; rrect(g, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 3.2, 10); g.fill(); g.shadowColor = 'transparent';
      const t = mk(bw, bh); cover(t.getContext('2d'), img, 0, 0, bw, bh); grade(t, 'warm'); g.drawImage(t, -bw / 2, -bh / 2); g.restore(); return c;
    }
    if (look === 'split') { // two close-ups of the same photo
      const gap = Math.round(Math.min(W, H) * 0.014); g.fillStyle = '#FFF7EE'; g.fillRect(0, 0, W, H);
      const boxes = port ? [[0, 0, W, H / 2 - gap / 2, 0.5, 0.3], [0, H / 2 + gap / 2, W, H / 2 - gap / 2, 0.5, 0.72]]
                         : [[0, 0, W / 2 - gap / 2, H, 0.3, 0.5], [W / 2 + gap / 2, 0, W / 2 - gap / 2, H, 0.72, 0.5]];
      boxes.forEach(([x, y, w, h, fx, fy], i) => { cover(g, img, x, y, w, h, fx, fy, 1.25); grade(c, i ? 'cool' : 'warm', Math.round(x), Math.round(y), Math.round(w), Math.round(h)); });
      return c;
    }
    if (look === 'grid') { // four looks of one photo
      const gap = Math.round(Math.min(W, H) * 0.016); g.fillStyle = '#FFF7EE'; g.fillRect(0, 0, W, H);
      const cw = (W - gap * 3) / 2, ch = (H - gap * 3) / 2; const L = ['vivid', 'warm', 'duo', 'cool'], F = [[0.4, 0.4], [0.6, 0.4], [0.4, 0.6], [0.6, 0.6]];
      for (let k = 0; k < 4; k++) { const x = Math.round(gap + (k % 2) * (cw + gap)), y = Math.round(gap + Math.floor(k / 2) * (ch + gap)); cover(g, img, x, y, cw, ch, F[k][0], F[k][1], 1.15); grade(c, L[k], x, y, Math.round(cw), Math.round(ch)); }
      return c;
    }
    if (look === 'frame') { // round window on a brand background
      const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, 'rgb(' + NAVY + ')'); bg.addColorStop(1, 'rgb(' + INK + ')'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const r = Math.min(W, H) * (port ? 0.42 : 0.38), cx = W / 2, cy = H * (port ? 0.55 : 0.5);
      g.strokeStyle = '#E9A66B'; g.lineWidth = Math.max(6, r * 0.04); g.beginPath(); g.arc(cx, cy, r + g.lineWidth * 1.6, 0, Math.PI * 2); g.stroke();
      const t = mk(r * 2, r * 2), tg = t.getContext('2d'); cover(tg, img, 0, 0, r * 2, r * 2); grade(t, 'vivid');
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip(); g.drawImage(t, cx - r, cy - r); g.restore();
      return c;
    }
    cover(g, img, 0, 0, W, H); return c;
  }

  const CACHE = new WeakMap();
  function make(img, look, W, H) {
    if (!img) return null;
    let m = CACHE.get(img); if (!m) { m = new Map(); CACHE.set(img, m); }
    const key = look + '|' + W + 'x' + H;
    if (!m.has(key)) { try { m.set(key, build(img, look, W, H)); } catch (e) { return img; } }
    return m.get(key);
  }
  // order of looks for repeated scenes
  const SEQ = ['card', 'warm', 'split', 'frame', 'duo', 'grid', 'vivid', 'cool', 'soft'];
  window.KDIDecor = { make, SEQ, full: (look) => look !== 'lite' };
})();
