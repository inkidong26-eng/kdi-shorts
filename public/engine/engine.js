/*
 * KDI SHORTS 렌더링 엔진 (1주차 시제품)
 * 모션 스튜디오 엔진 방식을 옮겨 옴:
 *   H.264 코덱 4종 × (하드웨어 → 소프트웨어) 차례로 시도 → 실패 시 화면 녹화(MediaRecorder)로 전환
 *   영상: VideoEncoder + Mp4Muxer(fastStart) / 소리: OfflineAudioContext로 섞은 뒤 AudioEncoder
 *   영상 소스: <video> 요소를 장면 원본으로 쓰고, 프레임마다 정확한 위치로 이동(seek)해서 그림 → 사진 장면과 이어 붙임
 * 브라우저 전용. window.KDIEngine 으로 노출.
 */
(function () {
  'use strict';

  const SIZES = { '9:16': { w: 1080, h: 1920 }, '16:9': { w: 1920, h: 1080 } };
  const FPS = 30;
  const XFADE = 0.45;      // 장면 사이 겹침(초)
  const END_SEC = 3;       // 엔딩 카드 길이(초)

  /* ---------- 안전 영역(PRD 5-1장) ---------- */
  function safeZones(aspect, W, H) {
    if (aspect === '9:16') {
      return [
        { x: 0, y: 0, w: W, h: H * 0.12, label: '앱 상단 가림' },
        { x: W * 0.82, y: H * 0.30, w: W * 0.18, h: H * 0.45, label: '버튼' },
        { x: 0, y: H * 0.75, w: W, h: H * 0.25, label: '제목·설명 가림' }
      ];
    }
    return [{ x: 0, y: H * 0.90, w: W, h: H * 0.10, label: '재생 막대' }];
  }

  /* ---------- 장면 시간표 ---------- */
  function timeline(project) {
    const out = [];
    let t = 0;
    project.scenes.forEach((s, i) => {
      out.push({ i, start: t, end: t + s.dur, scene: s });
      t += s.dur;
    });
    out.push({ i: project.scenes.length, start: t, end: t + END_SEC, end_card: true });
    return { list: out, total: t + END_SEC };
  }

  const MAX_CLIP = 20;
  function plan(len, order) {
    const target = len - END_SEC;
    const vids = order.filter((o) => o.kind === 'v');
    const nPhoto = order.filter((o) => o.kind === 'p').length;
    const want = vids.map((v) => Math.min(v.dur || 0, MAX_CLIP));
    const sumV = want.reduce((a, b) => a + b, 0);
    let scale = 1;
    if (vids.length && nPhoto) { if (sumV > target * 0.8) scale = (target * 0.8) / sumV; }
    else if (vids.length) { if (sumV > target) scale = target / sumV; }
    const vUse = want.map((d) => d * scale);
    const usedV = vUse.reduce((a, b) => a + b, 0);
    let rem = vids.length && !nPhoto ? 0 : Math.max(0, target - usedV);
    let nP = 0;
    if (rem >= 2.5) {
      nP = Math.max(vids.length ? 1 : 2, Math.round(rem / 5.5));
      if (nPhoto > nP && rem / nPhoto >= 2.5) nP = nPhoto;
    }
    const pDur = nP ? rem / nP : 0;
    const scenes = []; let vi = 0, pUsed = 0, pi = 0;
    for (const o of order) {
      if (o.kind === 'v') { scenes.push({ kind: 'v', vi, src: o.src, dur: vUse[vi] }); vi++; }
      else if (pUsed < nP) { scenes.push({ kind: 'p', photo: pi++, dur: pDur }); pUsed++; }
    }
    while (pUsed < nP) { scenes.push({ kind: 'p', photo: nPhoto ? pi++ % nPhoto : pi++, dur: pDur }); pUsed++; }
    const body = scenes.reduce((a, b) => a + b.dur, 0);
    return { scenes, total: body + END_SEC, photoScenes: nP, repeats: nPhoto > 0 && nP > nPhoto, short: body < target - 0.5 };
  }

  const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const easeBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  /* 움직임 효과 (PRD F-32 장면 전환 15종, F-33 자막 움직임 7종, 분위기 6종) */
  const TRANSITIONS = ['fade', 'slide', 'up', 'zoom', 'flash', 'blur', 'spin', 'wipe', 'iris', 'whip', 'swirl', 'checker', 'roll', 'blinds', 'suck'];
  const CAPTIONS = ['fade', 'pop', 'type', 'word', 'slideup', 'bounce', 'highlight'];
  const MAX_TRANS = 5;
  const MAX_CAPS = 3;
  function capPlan(n, caption, seed) {
    const list = (Array.isArray(caption) ? caption : [caption || 'fade']).filter((x) => CAPTIONS.includes(x)).slice(0, MAX_CAPS);
    if (!list.length) list.push('fade');
    let s = (seed >>> 0) || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const out = [];
    for (let i = 0; i < n; i++) {
      let pick = list[Math.floor(rnd() * list.length)];
      if (list.length > 1 && i > 0 && pick === out[i - 1]) pick = list[(list.indexOf(pick) + 1 + Math.floor(rnd() * (list.length - 1))) % list.length];
      out.push(pick);
    }
    return out;
  }
  const MOODS = {
    calm: { trans: ['fade', 'blur'], caption: 'fade' },
    lively: { trans: ['slide', 'zoom', 'flash', 'spin'], caption: 'pop' },
    luxe: { trans: ['blur', 'zoom', 'fade'], caption: 'type' },
    cute: { trans: ['up', 'iris', 'zoom'], caption: 'bounce' },
    trendy: { trans: ['whip', 'flash', 'wipe', 'spin'], caption: 'word' },
    warm: { trans: ['fade', 'iris', 'wipe'], caption: 'slideup' },
  };
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeBounce = (x) => {
    const n1 = 7.5625, d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  };
  function transFor(i, mood, fixed) {
    if (Array.isArray(fixed)) { const ok = fixed.filter((x) => TRANSITIONS.includes(x)).slice(0, MAX_TRANS); if (ok.length) return ok[i % ok.length]; }
    else if (fixed && fixed !== 'auto') return fixed;
    const list = (MOODS[mood] || MOODS.calm).trans;
    return list[i % list.length];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const isVideo = (s) => typeof HTMLVideoElement !== 'undefined' && s instanceof HTMLVideoElement;
  const dims = (s) => (isVideo(s) ? [s.videoWidth || 16, s.videoHeight || 9] : [s.width, s.height]);
  const blurCache = new WeakMap();
  function blurred(img) {
    const video = isVideo(img);
    let c = blurCache.get(img);
    if (c && !video) return c;
    const [iw, ih] = dims(img);
    if (!c) {
      c = document.createElement('canvas');
      const s = 64 / Math.max(iw, ih);
      c.width = Math.max(8, Math.round(iw * s));
      c.height = Math.max(8, Math.round(ih * s));
      blurCache.set(img, c);
    }
    const g = c.getContext('2d');
    g.filter = 'blur(3px)';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function drawPhoto(g, img, W, H, crop, p) {
    const zoom = crop.zoomFrom + (crop.zoomTo - crop.zoomFrom) * ease(p);
    const [iw, ih] = dims(img);
    const ir = iw / ih, fr = W / H;
    let fit = crop.fit;
    if (fit !== 'fill' && fit !== 'whole') {
      if (fr < 1 && ir >= 1) fit = 'fill';
      else if (fr > 1 && ir < 1) fit = 'whole';
      else fit = Math.max(ir / fr, fr / ir) > 1.35 ? 'whole' : 'fill';
    }
    if (fit === 'whole') {
      const b = blurred(img);
      const sc = Math.max(W / b.width, H / b.height) * 1.1;
      g.save();
      g.globalAlpha = 0.9;
      g.drawImage(b, (W - b.width * sc) / 2, (H - b.height * sc) / 2, b.width * sc, b.height * sc);
      g.restore();
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, 0, W, H);
      const s0 = Math.min(W / iw, H / ih) * 0.92 * zoom;
      const dw = iw * s0, dh = ih * s0;
      const dx = (W - dw) / 2 + (crop.panX || 0) * W * p;
      const dy = (H - dh) / 2;
      g.drawImage(img, dx, dy, dw, dh);
    } else {
      const s0 = Math.max(W / iw, H / ih) * zoom;
      const dw = iw * s0, dh = ih * s0;
      const fx = clamp(crop.x, 0, 1), fy = clamp(crop.y, 0, 1);
      let dx = W / 2 - fx * dw + (crop.panX || 0) * W * p;
      let dy = H / 2 - fy * dh;
      dx = clamp(dx, W - dw, 0); dy = clamp(dy, H - dh, 0);
      g.drawImage(img, dx, dy, dw, dh);
    }
  }

  function wrapLines(g, text, maxW, maxChars) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if ((g.measureText(t).width > maxW || t.length > maxChars) && cur) { lines.push(cur); cur = w; }
      else cur = t;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }

  function drawCaption(g, text, aspect, W, H, alpha, font, mode, lt) {
    if (!text || alpha <= 0) return;
    const size = Math.round(aspect === '9:16' ? H * 0.042 : H * 0.065);
    g.save();
    g.globalAlpha *= alpha;
    g.font = `900 ${size}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let lines = wrapLines(g, text, W * 0.84, aspect === '9:16' ? 15 : 24);
    const lh = size * 1.28;
    const y0 = aspect === '9:16' ? H * 0.12 + size * 1.1 : H * 0.86 - (lines.length - 1) * lh;
    if (mode === 'pop') {
      const k = clamp((lt || 0) / 0.35, 0, 1);
      const sc = 0.55 + 0.45 * easeBack(k);
      const cy = y0 + (lines.length - 1) * lh / 2;
      g.globalAlpha *= Math.min(1, k * 2.5);
      g.translate(W / 2, cy); g.scale(sc, sc); g.translate(-W / 2, -cy);
    } else if (mode === 'type') {
      let left = Math.floor((lt || 0) * 16) + 1;
      lines = lines.map((ln) => { const part = ln.slice(0, Math.max(0, left)); left -= ln.length; return part; });
    } else if (mode === 'word') {
      let left = Math.floor((lt || 0) / 0.22) + 1;
      lines = lines.map((ln) => { const ws = ln.split(' '); const part = ws.slice(0, Math.max(0, left)).join(' '); left -= ws.length; return part; });
    } else if (mode === 'slideup') {
      const k = clamp((lt || 0) / 0.45, 0, 1);
      g.globalAlpha *= k; g.translate(0, (1 - easeOut(k)) * size * 1.6);
    } else if (mode === 'bounce') {
      const k = clamp((lt || 0) / 0.7, 0, 1);
      g.globalAlpha *= Math.min(1, k * 4); g.translate(0, -(1 - easeBounce(k)) * size * 3);
    }
    const hl = mode === 'highlight';
    if (hl) {
      const k = easeOut(clamp((lt || 0) / 0.5, 0, 1));
      lines.forEach((ln, i) => {
        const w = g.measureText(ln).width + size * 0.6;
        g.fillStyle = 'rgba(255,216,77,0.95)';
        g.fillRect(W / 2 - w / 2, y0 + i * lh - size * 0.62, w * k, size * 1.24);
      });
    }
    lines.forEach((ln, k) => {
      if (!ln) return;
      const y = y0 + k * lh;
      if (hl) { g.fillStyle = '#0B2F66'; g.fillText(ln, W / 2, y); return; }
      g.lineJoin = 'round';
      g.lineWidth = size * 0.22;
      g.strokeStyle = 'rgba(11,47,102,0.95)';
      g.strokeText(ln, W / 2, y);
      g.fillStyle = '#FFFFFF';
      g.fillText(ln, W / 2, y);
    });
    g.restore();
  }

  const STICKER_AT = 0.4;
  function drawSticker(g, text, aspect, W, H, lt, font) {
    if (!text || lt < STICKER_AT) return;
    const k = clamp((lt - STICKER_AT) / 0.25, 0, 1);
    const portrait = aspect === '9:16';
    const cx = portrait ? W * 0.5 : W * 0.8, cy = portrait ? H * 0.64 : H * 0.3;
    const r = portrait ? W * 0.17 : H * 0.17;
    const sc = 1 + (1 - easeBack(k)) * 1.2;
    g.save();
    g.globalAlpha *= Math.min(1, k * 3);
    const rk = clamp((lt - STICKER_AT - 0.2) / 0.45, 0, 1);
    if (rk > 0 && rk < 1) {
      g.save(); g.globalAlpha *= 1 - rk; g.strokeStyle = '#FFD84D'; g.lineWidth = r * 0.08;
      g.beginPath(); g.arc(cx, cy, r * (1 + rk * 0.8), 0, Math.PI * 2); g.stroke(); g.restore();
    }
    g.translate(cx, cy); g.rotate(-0.14); g.scale(sc, sc);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = r * 0.15; g.shadowOffsetY = r * 0.06;
    g.fillStyle = '#E0322B';
    g.beginPath();
    const n = 16;
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2; const rr = i % 2 ? r * 0.9 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#FFFFFF'; g.lineWidth = r * 0.04; g.beginPath(); g.arc(0, 0, r * 0.76, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = String(text).split(/\s+/).filter(Boolean);
    const rows = words.length > 1 && String(text).length > 6 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [String(text)];
    let fs = r * (rows.length > 1 ? 0.42 : 0.5);
    g.font = `900 ${fs}px ${font}`;
    const maxW = Math.max(...rows.map((x) => g.measureText(x).width));
    if (maxW > r * 1.35) { fs *= (r * 1.35) / maxW; g.font = `900 ${fs}px ${font}`; }
    rows.forEach((x, i) => g.fillText(x, 0, (i - (rows.length - 1) / 2) * fs * 1.1));
    g.restore();
  }

  function drawEndCard(g, project, aspect, W, H, p, font, logo) {
    const st = project.store || {};
    g.fillStyle = project.brandColor || '#08408C';
    g.fillRect(0, 0, W, H);
    const a = ease(clamp(p * 2.5, 0, 1));
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFFFFF';
    const portrait = aspect === '9:16';
    const cx = W / 2;
    let y = portrait ? H * 0.34 : H * 0.30;
    if (logo) {
      const ls = (portrait ? W * 0.28 : H * 0.22) / Math.max(logo.width, logo.height);
      g.drawImage(logo, cx - logo.width * ls / 2, y - logo.height * ls / 2, logo.width * ls, logo.height * ls);
      y += (portrait ? W * 0.20 : H * 0.17);
    }
    const big = Math.round(portrait ? W * 0.085 : H * 0.10);
    g.font = `900 ${big}px ${font}`;
    g.fillText(st.name || '우리 가게', cx, y);
    y += big * 1.25;
    const mid = Math.round(big * 0.55);
    g.font = `500 ${mid}px ${font}`;
    if (st.line) { g.fillText(st.line, cx, y); y += mid * 1.6; }
    if (st.phone) { g.font = `700 ${mid}px ${font}`; g.fillText('☎ ' + st.phone, cx, y); y += mid * 1.4; }
    if (st.addr) { g.font = `500 ${Math.round(mid * 0.85)}px ${font}`; g.fillText(st.addr, cx, y); }
    g.restore();
  }

  function makeDrawer(project, images, opts) {
    const aspect = project.aspect;
    const { w: W, h: H } = SIZES[aspect];
    const tl = timeline(project);
    const font = (opts && opts.font) || '"Noto Sans KR", "Malgun Gothic", sans-serif';
    function draw(g, t) {
      g.fillStyle = '#0B2F66'; g.fillRect(0, 0, W, H);
      t = clamp(t, 0, tl.total - 1e-3);
      const segs = tl.list;
      const fx = project.motion || {};
      const capModes = capPlan(segs.length, fx.caption, fx.capSeed);
      const layer = (seg) => {
        g.save();
        if (seg.end_card) drawEndCard(g, project, aspect, W, H, (t - seg.start) / END_SEC, font, images.logo);
        else {
          const s = seg.scene;
          const img = s.video || images.photos[s.photo % images.photos.length];
          const p = clamp((t - seg.start) / (seg.end - seg.start + XFADE), 0, 1);
          if (img) drawPhoto(g, img, W, H, s.crop, p);
          const lt = Math.max(0, t - seg.start);
          const capMode = capModes[seg.i] || 'fade';
          const ca = capMode !== 'fade' || seg.i === 0 ? 1 : clamp(lt / 0.25, 0, 1);
          drawCaption(g, s.caption, aspect, W, H, ca, font, capMode, seg.i === 0 && capMode === 'type' ? lt + 0.3 : lt);
          if (fx.sticker && fx.sticker.text && fx.sticker.scene === seg.i) drawSticker(g, fx.sticker.text, aspect, W, H, lt, font);
        }
        g.restore();
      };
      const withT = (seg, o) => {
        g.save();
        g.globalAlpha *= o.a == null ? 1 : o.a;
        if (o.blur) g.filter = `blur(${o.blur.toFixed(1)}px)`;
        g.translate(W / 2 + (o.x || 0), H / 2 + (o.y || 0)); g.rotate(o.r || 0); g.scale(o.s || 1, o.s || 1); g.translate(-W / 2, -H / 2);
        layer(seg);
        g.restore();
      };
      function transition(kind, A, B, q) {
        const e = ease(q);
        const bl = Math.round(Math.min(W, H) * 0.022);
        switch (kind) {
          case 'slide': withT(A, { x: -e * W }); withT(B, { x: (1 - e) * W }); break;
          case 'zoom': withT(A, { s: 1 + e * 0.3 }); withT(B, { a: e, s: 1.15 - 0.15 * e }); break;
          case 'flash':
            withT(q < 0.5 ? A : B, {});
            g.save(); g.globalAlpha = (1 - Math.abs(2 * q - 1)) * 0.92; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); g.restore();
            break;
          case 'blur': withT(A, { blur: e * bl }); withT(B, { a: e, blur: (1 - e) * bl }); break;
          case 'spin': withT(A, { s: 1 - 0.12 * e }); withT(B, { a: e, r: (1 - e) * -0.35, s: 0.75 + 0.25 * e }); break;
          case 'up': withT(A, { y: -e * H }); withT(B, { y: (1 - e) * H }); break;
          case 'wipe':
            withT(A, {});
            g.save(); g.beginPath(); g.rect(0, 0, W * e, H); g.clip(); withT(B, {}); g.restore();
            g.save(); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(W * e - W * 0.006, 0, W * 0.012, H); g.restore();
            break;
          case 'iris':
            withT(A, {});
            g.save(); g.beginPath(); g.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * e, 0, Math.PI * 2); g.clip(); withT(B, {}); g.restore();
            break;
          case 'whip': {
            const w = q * q * (3 - 2 * q);
            withT(A, { x: -w * W * 1.1, blur: Math.sin(Math.PI * q) * bl * 2 });
            withT(B, { x: (1 - w) * W * 1.1, blur: Math.sin(Math.PI * q) * bl * 2 });
            break;
          }
          case 'swirl':
            withT(A, { r: e * Math.PI * 1.5, s: Math.max(0.02, 1 - e * 0.95), a: 1 - e * 0.6, blur: Math.sin(Math.PI * q) * bl });
            withT(B, { a: e, r: -(1 - e) * Math.PI * 1.5, s: 0.1 + 0.9 * e });
            break;
          case 'checker': {
            withT(A, {});
            const cols = W < H ? 6 : 10, cw = W / cols, rows = Math.ceil(H / cw);
            g.save(); g.beginPath();
            for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
              const d = ((cx + cy) / (cols + rows - 2)) * 0.6;
              const k = ease(clamp((q - d) / 0.4, 0, 1));
              if (k > 0) g.rect(cx * cw + cw * (1 - k) / 2, cy * cw, cw * k + 0.5, cw + 0.5);
            }
            g.clip(); withT(B, {}); g.restore();
            break;
          }
          case 'roll': {
            withT(B, {});
            const x0 = W * (1 - e), rw = Math.min(W * 0.09, x0);
            g.save(); g.beginPath(); g.rect(0, 0, x0, H); g.clip(); withT(A, {}); g.restore();
            if (rw > 1 && e < 1) {
              g.save();
              g.beginPath(); g.rect(x0 - rw, 0, rw, H); g.clip();
              g.translate(x0, 0); g.scale(-rw / (W * 0.35), 1); g.translate(-x0, 0); layer(A);
              g.restore();
              g.save(); const gr = g.createLinearGradient(x0 - rw, 0, x0, 0);
              gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
              g.fillStyle = gr; g.fillRect(x0 - rw, 0, rw, H);
              const sh = g.createLinearGradient(x0, 0, x0 + rw * 0.8, 0); sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
              g.fillStyle = sh; g.fillRect(x0, 0, rw * 0.8, H); g.restore();
            }
            break;
          }
          case 'blinds': {
            withT(A, {});
            const n = 9, h = H / n;
            g.save(); g.beginPath();
            for (let i = 0; i < n; i++) { const k = ease(clamp((q - i * 0.035) / 0.7, 0, 1)); if (k > 0) g.rect(0, i * h, W, h * k + 0.5); }
            g.clip(); withT(B, {}); g.restore();
            break;
          }
          case 'suck':
            if (q < 0.5) { const k = ease(q * 2); withT(A, { s: Math.max(0.01, 1 - k), r: k * 0.6, a: 1 - k * 0.3 }); }
            else { const k = (q - 0.5) * 2; withT(B, { s: Math.max(0.01, easeBack(k)), a: Math.min(1, k * 3) }); }
            break;
          default: withT(A, {}); withT(B, { a: e });
        }
      }
      for (let k = 0; k < segs.length; k++) {
        const seg = segs[k];
        if (t >= seg.start && t < seg.end + XFADE) {
          const next = segs[k + 1];
          if (next && t > seg.end - XFADE && t < seg.end + XFADE) {
            const q = clamp((t - (seg.end - XFADE)) / (2 * XFADE), 0, 1);
            const kind = next.end_card ? 'fade' : transFor(seg.i, fx.mood, fx.trans);
            transition(kind, seg, next, q);
          } else layer(seg);
          break;
        }
      }
    }
    function active(t) {
      return tl.list.filter((seg) => !seg.end_card && t >= seg.start - XFADE && t < seg.end + XFADE);
    }
    const clipTime = (seg, t) => (seg.scene.vin || 0) + clamp(t - seg.start, 0, Math.max(0, seg.scene.dur - 0.04));
    async function prepare(t) {
      for (const seg of active(t)) if (seg.scene.video) await seekTo(seg.scene.video, clipTime(seg, t));
    }
    function live(t, playing) {
      const on = new Set();
      for (const seg of active(t)) {
        const v = seg.scene.video; if (!v) continue;
        on.add(v);
        const want = clipTime(seg, t);
        if (playing) {
          if (Math.abs(v.currentTime - want) > 0.3) v.currentTime = want;
          if (v.paused) v.play().catch(() => {});
        } else if (Math.abs(v.currentTime - want) > 0.05) { v.currentTime = want; }
      }
      for (const s of project.scenes) if (s.video && !on.has(s.video) && !s.video.paused) s.video.pause();
    }
    function stopAll() { for (const s of project.scenes) if (s.video && !s.video.paused) s.video.pause(); }
    return { draw, prepare, live, stopAll, W, H, total: tl.total, timeline: tl };
  }

  function seekTo(v, t) {
    if (Math.abs(v.currentTime - t) < 0.5 / FPS && v.readyState >= 2) return Promise.resolve();
    return new Promise((res) => {
      const done = () => { v.removeEventListener('seeked', done); clearTimeout(to); res(); };
      const to = setTimeout(done, 3000);
      v.addEventListener('seeked', done);
      v.currentTime = t;
    });
  }

  async function decodeFile(file) {
    if (!file) return null;
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    try { return await ac.decodeAudioData(await file.arrayBuffer()); } finally { ac.close && ac.close(); }
  }

  function synthBgm(oc, total, gainNode) {
    const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 55, 59, 64]];
    const beat = 0.5;
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    for (let t = 0, k = 0; t < total; t += beat, k++) {
      const ch = chords[Math.floor(k / 8) % chords.length];
      const note = ch[k % 4] + (k % 8 >= 4 ? 12 : 0);
      const o = oc.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(note);
      const e = oc.createGain();
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.16, t + 0.02); e.gain.exponentialRampToValueAtTime(0.001, t + beat * 2.2);
      o.connect(e).connect(gainNode); o.start(t); o.stop(t + beat * 2.4);
      if (k % 8 === 0) {
        const b = oc.createOscillator(); b.type = 'sine'; b.frequency.value = hz(ch[0] - 12);
        const be = oc.createGain();
        be.gain.setValueAtTime(0, t); be.gain.linearRampToValueAtTime(0.22, t + 0.05); be.gain.exponentialRampToValueAtTime(0.001, t + beat * 8);
        b.connect(be).connect(gainNode); b.start(t); b.stop(t + beat * 8.2);
      }
    }
  }

  function normalize(buf, target) {
    let peak = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
    }
    if (peak < 1e-4) return;
    const g = Math.min(8, target / peak);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= g;
    }
  }

  const NARR_LEAD = 0.2;
  async function buildAudio(project, total, files) {
    const sr = 48000;
    const oc = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
    const bgmGain = oc.createGain();
    bgmGain.connect(oc.destination);
    const tl = timeline(project).list;
    const bgmVol = 0.8;
    bgmGain.gain.setValueAtTime(bgmVol, 0);
    const narr = files && files.narration ? await decodeFile(files.narration) : null;
    tl.forEach((seg) => {
      if (seg.end_card) return;
      const clipSound = seg.scene.video && seg.scene.sound && seg.scene.audioBuf;
      const sceneNarr = seg.scene.narrBuf;
      if (!narr && !clipSound && !sceneNarr) return;
      bgmGain.gain.setTargetAtTime(bgmVol * 0.35, Math.max(0, seg.start + 0.05), 0.08);
      bgmGain.gain.setTargetAtTime(bgmVol, Math.max(0, seg.end - 0.2), 0.08);
      if (clipSound) {
        const c = oc.createBufferSource(); c.buffer = seg.scene.audioBuf;
        const cg = oc.createGain();
        const a = seg.start, b = seg.end;
        cg.gain.setValueAtTime(0, a); cg.gain.linearRampToValueAtTime(1, a + 0.15);
        cg.gain.setValueAtTime(1, Math.max(a + 0.15, b - 0.2)); cg.gain.linearRampToValueAtTime(0, b);
        c.connect(cg).connect(oc.destination);
        c.start(a, seg.scene.vin || 0, Math.max(0.05, b - a));
      }
      if (sceneNarr) {
        const n = oc.createBufferSource(); n.buffer = sceneNarr;
        const ng = oc.createGain(); ng.gain.value = 1.0;
        n.connect(ng).connect(oc.destination);
        n.start(seg.start + NARR_LEAD);
      }
    });
    const st = project.motion && project.motion.sticker;
    if (st && st.text) {
      const seg = tl.find((x) => !x.end_card && x.i === st.scene);
      if (seg) {
        const at = seg.start + STICKER_AT + 0.2;
        const o = oc.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.25);
        const og = oc.createGain(); og.gain.setValueAtTime(0, at); og.gain.linearRampToValueAtTime(0.9, at + 0.01); og.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
        o.connect(og).connect(oc.destination); o.start(at); o.stop(at + 0.4);
      }
    }
    if (narr) {
      const n = oc.createBufferSource(); n.buffer = narr;
      const ng = oc.createGain(); ng.gain.value = 1.0;
      n.connect(ng).connect(oc.destination); n.start(0);
    }
    const bgm = files && files.bgm ? await decodeFile(files.bgm) : null;
    if (bgm) {
      const s = oc.createBufferSource(); s.buffer = bgm; s.loop = bgm.duration < total;
      s.connect(bgmGain); s.start(0);
    } else {
      synthBgm(oc, total, bgmGain);
    }
    const fade = oc.createGain();
    bgmGain.disconnect(); bgmGain.connect(fade); fade.connect(oc.destination);
    fade.gain.setValueAtTime(1, Math.max(0, total - 1.5)); fade.gain.linearRampToValueAtTime(0, total);
    const out = await oc.startRendering();
    normalize(out, 0.7);
    return out;
  }

  async function pickEncoder(W, H, bitrate) {
    if (!window.VideoEncoder) return null;
    for (const codec of ['avc1.640028', 'avc1.4D0028', 'avc1.42E028', 'avc1.42001f'])
      for (const hw of ['no-preference', 'prefer-software']) {
        const c = { codec, width: W, height: H, bitrate, framerate: FPS, hardwareAcceleration: hw };
        try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) { }
      }
    return null;
  }
  async function pickAudio() {
    if (!window.AudioEncoder) return null;
    for (const c of [{ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 },
                     { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }]) {
      try { if ((await AudioEncoder.isConfigSupported(c)).supported) return c; } catch (e) { }
    }
    return null;
  }

  async function encodeAudio(muxer, buf, acfg) {
    let err = null;
    const enc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (err = e) });
    enc.configure(acfg);
    const N = 1024, L = buf.length, c0 = buf.getChannelData(0), c1 = buf.getChannelData(1);
    for (let i = 0; i < L; i += N) {
      if (err) throw err;
      const n = Math.min(N, L - i);
      const d = new Float32Array(n * 2); d.set(c0.subarray(i, i + n), 0); d.set(c1.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: buf.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / buf.sampleRate * 1e6), data: d });
      enc.encode(ad); ad.close();
      if (enc.encodeQueueSize > 20) await new Promise((r) => setTimeout(r, 0));
    }
    await enc.flush(); if (err) throw err; enc.close();
  }

  async function encodeOnce(dr, cfg, audio, acfg, onProgress) {
    const cv = document.createElement('canvas'); cv.width = dr.W; cv.height = dr.H;
    const g = cv.getContext('2d');
    const n = Math.round(dr.total * FPS);
    const mcfg = { target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: dr.W, height: dr.H, frameRate: FPS }, fastStart: 'in-memory' };
    if (audio) mcfg.audio = { codec: acfg.codec.startsWith('mp4a') ? 'aac' : 'opus', numberOfChannels: 2, sampleRate: 48000 };
    const muxer = new Mp4Muxer.Muxer(mcfg);
    let err = null;
    const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (err = e) });
    enc.configure(cfg);
    for (let i = 0; i < n; i++) {
      if (err) throw err;
      if (dr.prepare) await dr.prepare(i / FPS);
      dr.draw(g, i / FPS);
      const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      if (onProgress && i % 6 === 0) onProgress(i / n);
      if (enc.encodeQueueSize > 6 || i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    await enc.flush(); if (err) throw err; enc.close();
    if (audio) await encodeAudio(muxer, audio, acfg);
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  }

  function recMime(au) {
    const L = au ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
                 : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    for (const m of L) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }

  function recordRealtime(dr, audio, onProgress) {
    return new Promise((res, rej) => {
      const cv = document.createElement('canvas'); cv.width = dr.W; cv.height = dr.H;
      const g = cv.getContext('2d');
      if (!window.MediaRecorder || !cv.captureStream) { rej(new Error('화면 녹화 기능도 지원하지 않는 브라우저예요')); return; }
      const stream = cv.captureStream(FPS);
      let ac = null, src = null;
      if (audio) {
        ac = new AudioContext(); const dest = ac.createMediaStreamDestination();
        src = ac.createBufferSource(); src.buffer = audio; src.connect(dest);
        stream.addTrack(dest.stream.getAudioTracks()[0]);
      }
      const type = recMime(!!audio);
      let rec;
      try { rec = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: 6000000 }); } catch (e) { rej(e); return; }
      const ch = [];
      rec.ondataavailable = (e) => e.data.size && ch.push(e.data);
      rec.onerror = (e) => rej(e.error || new Error('녹화 오류'));
      rec.onstop = () => { ac && ac.close(); res(new Blob(ch, { type: type || 'video/webm' })); };
      dr.draw(g, 0); rec.start(250); if (src) src.start();
      const s = performance.now();
      (function f(now) {
        const t = (now - s) / 1000;
        if (t < dr.total) { dr.live && dr.live(t, true); dr.draw(g, t); onProgress && onProgress(t / dr.total); requestAnimationFrame(f); }
        else { dr.stopAll && dr.stopAll(); dr.draw(g, dr.total); setTimeout(() => rec.stop(), 300); }
      })(s);
    });
  }

  async function render(project, images, files, onProgress, opts) {
    const t0 = performance.now();
    const dr = makeDrawer(project, images, opts);
    dr.stopAll();
    const audio = await buildAudio(project, dr.total, files);
    const bitrate = project.aspect === '9:16' ? 5000000 : 6000000;
    const info = { width: dr.W, height: dr.H, seconds: +dr.total.toFixed(1) };
    if (window.VideoEncoder && window.VideoFrame && window.Mp4Muxer) {
      const cfg = await pickEncoder(dr.W, dr.H, bitrate);
      const acfg = await pickAudio();
      if (cfg) {
        try {
          const blob = await encodeOnce(dr, cfg, acfg ? audio : null, acfg, onProgress);
          return { blob, ext: 'mp4', method: 'WebCodecs', codec: cfg.codec, hw: cfg.hardwareAcceleration, audio: acfg ? acfg.codec : '없음', ms: performance.now() - t0, ...info };
        } catch (e) {
          console.warn('하드웨어 인코딩 실패, 소프트웨어로 재시도', e);
          const c2 = Object.assign({}, cfg, { codec: 'avc1.42E028', hardwareAcceleration: 'prefer-software' });
          try {
            if ((await VideoEncoder.isConfigSupported(c2)).supported) {
              const blob = await encodeOnce(dr, c2, acfg ? audio : null, acfg, onProgress);
              return { blob, ext: 'mp4', method: 'WebCodecs(소프트웨어)', codec: c2.codec, hw: c2.hardwareAcceleration, audio: acfg ? acfg.codec : '없음', ms: performance.now() - t0, ...info };
            }
          } catch (e2) { console.warn('소프트웨어 인코딩도 실패', e2); }
        }
      }
    }
    const blob = await recordRealtime(dr, audio, onProgress);
    return { blob, ext: (blob.type || '').includes('mp4') ? 'mp4' : 'webm', method: '실시간 녹화(대체)', codec: blob.type, hw: '-', audio: '포함', ms: performance.now() - t0, ...info };
  }

  window.KDIEngine = { SIZES, FPS, END_SEC, NARR_LEAD, MAX_CLIP, TRANSITIONS, CAPTIONS, MAX_TRANS, MAX_CAPS, capPlan, MOODS, safeZones, timeline, plan, makeDrawer, buildAudio, render };
})();
