/* KDI SHORTS — 한 장 포스터(인포그래픽) 만들기
   영상 재료(사진·자막·가게/행사 정보)로 포스터 한 장을 폰 안에서 그림. 사진은 서버로 보내지 않음.
   틀: basic(기본 안내형) · invite(초대장형) · grid(메뉴판·격자형)
   글씨: sans(고딕) · serif(명조, 고를 때만 불러옴)   크기: a4(세로 A4) · square(정사각형)
   KDIPoster.draw(opts) → canvas · KDIPoster.pdf(canvas) → Blob · KDIPoster.png(canvas) → Promise<Blob> */
(function () {
  const SIZES = { a4: [1240, 1754], square: [1080, 1080] };
  const FONTS = {
    sans: '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
    serif: '"Noto Serif KR", "AppleMyungjo", "Batang", serif',
  };
  // 분위기·용도별 색 [바탕, 진한 색(제목), 강조 색, 상자 바탕]
  const PAL = {
    calm: ['#F3F6F7', '#1F3B4A', '#3F7D8C', '#FFFFFF'],
    lively: ['#FFF6EC', '#7A2E0B', '#E8590C', '#FFFFFF'],
    luxe: ['#F7F3EA', '#2B2140', '#B08A3E', '#FFFFFF'],
    cute: ['#FFF3F7', '#6B2343', '#E26D9A', '#FFFFFF'],
    trendy: ['#F5F5F2', '#111111', '#E0A800', '#FFFFFF'],
    warm: ['#FBF5EE', '#5A3420', '#B5652E', '#FFFFFF'],
    memorial: ['#F4F4F4', '#222222', '#6B6B6B', '#FFFFFF'],
    shop: ['#FFFCF2', '#0B2F66', '#22357E', '#FFFFFF'],
  };

  // 명조 글씨는 고를 때만 불러옴 (폰 데이터 아끼기)
  let serifReady = null;
  function loadSerif() {
    if (serifReady) return serifReady;
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;700;900&display=swap';
    document.head.appendChild(l);
    serifReady = new Promise((res) => { l.onload = res; l.onerror = res; setTimeout(res, 6000); })
      .then(() => Promise.all(['900 80px "Noto Serif KR"', '700 40px "Noto Serif KR"', '500 36px "Noto Serif KR"'].map((f) => document.fonts.load(f).catch(() => {}))));
    return serifReady;
  }

  // 띄어쓰기 단위로 줄바꿈 (한 단어가 너무 길면 글자 단위), 넘치면 마지막 줄 끝을 … 로
  function wrap(ctx, text, maxW, maxLines) {
    const all = []; let line = '';
    const fits = (t) => ctx.measureText(t).width <= maxW;
    for (const word of String(text || '').trim().split(/\s+/)) {
      if (!word) continue;
      const t = line ? line + ' ' + word : word;
      if (fits(t)) { line = t; continue; }
      if (line) all.push(line);
      line = '';
      for (const ch of word) { if (fits(line + ch)) line += ch; else { if (line) all.push(line); line = ch; } }
    }
    if (line) all.push(line);
    if (all.length <= maxLines) return all;
    const out = all.slice(0, maxLines); let last = out[maxLines - 1];
    while (last && !fits(last + '…')) last = last.slice(0, -1);
    out[maxLines - 1] = last + '…'; return out;
  }
  function round(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const sizeOf = (el) => ({ w: el.naturalWidth || el.videoWidth || el.width || 1, h: el.naturalHeight || el.videoHeight || el.height || 1 });
  // 칸 크기에 비해 사진 해상도가 모자라면 인쇄 때 흐릴 수 있음
  const tooSmall = (el, w, h) => { const s = sizeOf(el); return Math.max(w / s.w, h / s.h) > 1.05; };

  // 사진을 칸에 꽉 차게(가운데 기준) 그림. gray면 흑백, mark면 흐릴 수 있는 사진에 노란 표시(미리보기 전용)
  function photo(ctx, el, x, y, w, h, r, gray, mark, font) {
    const s = sizeOf(el); const k = Math.max(w / s.w, h / s.h); const dw = s.w * k, dh = s.h * k;
    ctx.save(); round(ctx, x, y, w, h, r); ctx.clip();
    ctx.drawImage(el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    if (gray) {
      try { const d = ctx.getImageData(x, y, w, h); const a = d.data;
        for (let i = 0; i < a.length; i += 4) { const g = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = g; }
        ctx.putImageData(d, x, y); } catch (e) { /* 그대로 둠 */ }
    }
    ctx.restore();
    if (mark && tooSmall(el, w, h)) {
      ctx.save(); ctx.setLineDash([18, 12]); ctx.lineWidth = 8; ctx.strokeStyle = '#F5B800'; round(ctx, x + 4, y + 4, w - 8, h - 8, r); ctx.stroke();
      ctx.setLineDash([]); ctx.font = `700 28px ${font}`; const t = '⚠ 사진이 작아 흐릴 수 있어요'; const tw = ctx.measureText(t).width + 28;
      ctx.fillStyle = '#F5B800'; round(ctx, x + 16, y + 16, tw, 46, 12); ctx.fill(); ctx.fillStyle = '#222'; ctx.textBaseline = 'middle'; ctx.fillText(t, x + 30, y + 40);
      ctx.restore(); ctx.textBaseline = 'alphabetic';
    }
  }
  function pill(ctx, text, x, y, acc, font) {
    ctx.font = `700 32px ${font}`; const tw = ctx.measureText(text).width + 44;
    ctx.fillStyle = acc; round(ctx, x, y, tw, 54, 27); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(text, x + tw / 2, y + 28);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function infoBox(ctx, o, x, y, w, maxH, c, font) {
    const info = [o.addr, o.phone].filter(Boolean).join('  ·  ');
    const rows = 1 + (info ? 1 : 0) + (o.line ? 1 : 0) + (o.linkText ? 1 : 0); let h = Math.min(maxH, 50 + rows * 58);
    if (o.qr) h = Math.max(h, Math.min(maxH, 200));
    const by = y + maxH - h;
    ctx.fillStyle = c.card; round(ctx, x, by, w, h, 26); ctx.fill(); ctx.strokeStyle = c.acc; ctx.lineWidth = 4; ctx.stroke();
    if (o.qr) { const q = h - 36; ctx.drawImage(o.qr, x + w - q - 18, by + 18, q, q); w -= q + 30; }
    let ly = by + 72;
    ctx.fillStyle = c.dark; ctx.font = `900 50px ${font}`; ctx.fillText(wrap(ctx, o.name || '', w - 100, 1)[0] || '', x + 48, ly);
    if (info) { ly += 56; ctx.font = `500 34px ${font}`; ctx.fillStyle = '#444'; ctx.fillText(wrap(ctx, info, w - 100, 1)[0], x + 48, ly); }
    if (o.line) { ly += 54; ctx.fillStyle = c.acc; ctx.font = `700 34px ${font}`; ctx.fillText(wrap(ctx, o.line, w - 100, 1)[0], x + 48, ly); }
    if (o.linkText) { ly += 50; ctx.fillStyle = '#1a56b0'; ctx.font = `500 30px ${FONTS.sans}`; ctx.fillText(wrap(ctx, '🔗 ' + o.linkText, w - 100, 1)[0], x + 48, ly); }
  }
  function points(ctx, pts, x, y, w, room, c, font) {
    if (!pts.length || room < 60) return;
    const rowH = Math.min(124, Math.floor(room / pts.length)); const fs = rowH < 96 ? 34 : 42; const lh = fs + 8;
    pts.forEach((p, i) => {
      const cy = y + i * rowH + rowH / 2 - 6;
      ctx.fillStyle = c.acc; ctx.beginPath(); ctx.arc(x + 34, cy, Math.min(32, rowH / 2 - 6), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `900 34px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x + 34, cy + 2);
      ctx.textAlign = 'left'; ctx.fillStyle = c.dark; ctx.font = `700 ${fs}px ${font}`;
      const pl = wrap(ctx, p, w - 110, rowH < 96 ? 1 : 2); const top = cy - ((pl.length - 1) * lh) / 2;
      pl.forEach((l, k) => ctx.fillText(l, x + 96, top + k * lh));
    });
    ctx.textBaseline = 'alphabetic';
  }

  // ① 기본 안내형: 제목 → 큰 사진 → 작은 사진 → 핵심 3줄 → 정보 상자
  function basic(ctx, o, W, H, c, font) {
    const sq = H === W; let y = sq ? 60 : 90;
    if (o.kind) { pill(ctx, o.kind, 70, y, c.acc, font); y += 82; }
    ctx.fillStyle = c.dark; ctx.font = `900 ${sq ? 74 : 92}px ${font}`;
    const tl = wrap(ctx, o.title || o.name || '', W - 140, sq ? 1 : 2); const lh = sq ? 88 : 112;
    tl.forEach((l, i) => ctx.fillText(l, 70, y + lh - 18 + i * lh)); y += lh * tl.length + 22;
    const ph = o.photos; const small = sq ? [] : ph.slice(1, 4);
    const mainH = sq ? 400 : small.length ? 600 : 720;
    if (ph[0]) { photo(ctx, ph[0], 70, y, W - 140, mainH, 26, o.gray, o.preview, font); y += mainH + 22; }
    if (small.length) { const gap = 18, sw = (W - 140 - gap * (small.length - 1)) / small.length;
      small.forEach((el, i) => photo(ctx, el, 70 + i * (sw + gap), y, sw, 200, 18, o.gray, o.preview, font)); y += 200 + 28; }
    const boxH = sq ? 200 : 240; const footY = H - boxH - 50;
    points(ctx, o.points.slice(0, sq ? 2 : 3), 70, y, W - 140, footY - y - 16, c, font);
    infoBox(ctx, o, 50, footY, W - 100, boxH, c, font);
  }

  // ② 초대장형: 가운데 정렬, 테두리, 날짜·장소를 크게. 아래 정보 묶음은 바닥에 붙이고 사진이 남는 자리를 채움
  function invite(ctx, o, W, H, c, font) {
    const sq = H === W; const cx = W / 2; const k = sq ? 0.8 : 1;
    ctx.strokeStyle = c.acc; ctx.lineWidth = 3; ctx.strokeRect(36, 36, W - 72, H - 72);
    if (!o.gray) { ctx.lineWidth = 1.5; ctx.strokeRect(50, 50, W - 100, H - 100); }
    ctx.textAlign = 'center';
    // 아래 묶음(구분선·날짜장소·이름·연락처) 높이 먼저 계산
    const qs = o.qr ? (sq ? 150 : 190) : 0; const bw = o.qr ? W - 2 * (qs + 90) : W - 200; // QR이 있으면 아래 글 폭을 줄여 겹치지 않게
    ctx.font = `900 ${52 * k}px ${font}`; const al = o.addr ? wrap(ctx, o.addr, bw, 3) : []; const alh = 66 * k;
    // 초대의 글이 있으면 그 글을(문단 유지, 최대 7줄), 없으면 한마디를
    const msg = o.letter || o.line || o.points[0] || ''; const long = !!o.letter;
    const mfs = (long ? 34 : 40) * k; ctx.font = `500 ${mfs}px ${font}`;
    let ml = []; if (msg) { for (const para of msg.split(/\n+/)) ml.push(...wrap(ctx, para, W - 240, 7)); }
    const maxL = long ? (sq ? 5 : 7) : 2; if (ml.length > maxL) { ml = ml.slice(0, maxL); ml[maxL - 1] = ml[maxL - 1].replace(/.$/, '…'); }
    const mlh = mfs * 1.4;
    const bottomH = 40 * k + al.length * alh + 70 * k + (o.phone ? 56 * k : 0) + 90 * k;
    let y = sq ? 105 : 140;
    if (o.kind) { ctx.fillStyle = c.acc; ctx.font = `700 ${36 * k}px ${font}`; ctx.fillText(o.kind.split('').join(' '), cx, y); y += 50 * k; }
    ctx.fillStyle = c.dark; ctx.font = `900 ${84 * k}px ${font}`;
    const tl = wrap(ctx, o.title || o.name || '', W - 220, 2); const lh = 104 * k;
    tl.forEach((l, i) => ctx.fillText(l, cx, y + lh - 10 + i * lh)); y += lh * tl.length + 30 * k;
    const msgH = ml.length ? ml.length * mlh + 20 * k : 0;
    const room = H - bottomH - y - msgH - 30 * k;
    if (o.photos[0] && room > 160) {
      const ph = Math.min(room, sq ? 320 : 820); const pw = Math.min(W - 240, sq ? ph * 1.25 : ph * 0.9);
      photo(ctx, o.photos[0], cx - pw / 2, y, pw, ph, sq ? 24 : 40, o.gray, o.preview, font); y += ph + 30 * k;
    }
    ctx.textAlign = 'center';
    if (ml.length) { ctx.fillStyle = '#555'; ctx.font = `500 ${mfs}px ${font}`; ml.forEach((l, i) => ctx.fillText(l, cx, y + 30 * k + i * mlh)); }
    // 아래 묶음은 바닥 기준
    let by = H - bottomH;
    ctx.strokeStyle = c.acc; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 120, by); ctx.lineTo(cx + 120, by); ctx.stroke(); by += 40 * k + alh * 0.8;
    if (al.length) { ctx.fillStyle = c.acc; ctx.font = `900 ${52 * k}px ${font}`; al.forEach((l, i) => ctx.fillText(l, cx, by + i * alh)); by += alh * al.length; }
    ctx.fillStyle = c.dark; ctx.font = `700 ${46 * k}px ${font}`; ctx.fillText(wrap(ctx, o.name || '', bw, 1)[0] || '', cx, by + 10 * k);
    if (o.phone) { ctx.fillStyle = '#666'; ctx.font = `500 ${34 * k}px ${font}`; ctx.fillText(o.phone, cx, by + 66 * k); }
    if (o.linkText) { ctx.fillStyle = '#1a56b0'; ctx.font = `500 ${28 * k}px ${FONTS.sans}`; ctx.fillText(wrap(ctx, '🔗 ' + o.linkText, W - 260, 1)[0], cx, H - 70); }
    ctx.textAlign = 'left';
    if (o.qr) { const q = qs; ctx.fillStyle = '#fff'; ctx.fillRect(W - q - 74, H - q - 74, q + 16, q + 16); ctx.drawImage(o.qr, W - q - 66, H - q - 66, q, q); }
  }

  // ③ 메뉴판·격자형: 사진 4칸 + 칸마다 짧은 설명
  function grid(ctx, o, W, H, c, font) {
    const sq = H === W; let y = sq ? 60 : 90;
    if (o.kind) { pill(ctx, o.kind, 70, y, c.acc, font); y += 80; }
    ctx.fillStyle = c.dark; ctx.font = `900 ${sq ? 66 : 84}px ${font}`;
    ctx.fillText(wrap(ctx, o.title || o.name || '', W - 140, 1)[0] || '', 70, y + (sq ? 62 : 78)); y += sq ? 96 : 120;
    const boxH = sq ? 170 : 220; const footY = H - boxH - 50;
    const n = Math.min(4, Math.max(1, o.photos.length)); const cols = n === 1 ? 1 : 2; const rows = Math.ceil(n / cols);
    const gap = 22, cw = (W - 140 - gap * (cols - 1)) / cols, capH = sq ? 46 : 60;
    const ch = Math.floor((footY - y - 30 - rows * (capH + gap)) / rows);
    const labels = [...o.points]; if (o.line && labels.length < n) labels.push(o.line);
    for (let i = 0; i < n && o.photos[i]; i++) {
      const x = 70 + (i % cols) * (cw + gap), ty = y + Math.floor(i / cols) * (ch + capH + gap);
      photo(ctx, o.photos[i], x, ty, cw, ch, 20, o.gray, o.preview, font);
      if (labels[i]) { ctx.fillStyle = c.dark; ctx.font = `700 ${sq ? 28 : 34}px ${font}`; ctx.fillText(wrap(ctx, labels[i], cw - 10, 1)[0], x + 4, ty + ch + capH - 14); }
    }
    infoBox(ctx, { ...o, line: '' }, 50, footY, W - 100, boxH, c, font);
  }

  // opts: { tpl, font, size, title, points[], photos[], name, addr, phone, line, kind, mood, purpose, preview }
  function draw(opts) {
    const o = { ...opts, points: (opts.points || []).filter(Boolean), photos: (opts.photos || []).filter(Boolean) };
    const [W, H] = SIZES[o.size] || SIZES.a4;
    const c0 = PAL[o.purpose === 'memorial' ? 'memorial' : (o.mood && PAL[o.mood] ? o.mood : 'shop')];
    const c = { bg: c0[0], dark: c0[1], acc: c0[2], card: c0[3] };
    o.gray = o.purpose === 'memorial';
    const font = FONTS[o.font] || FONTS.sans;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);
    if (o.tpl !== 'invite') { ctx.fillStyle = c.acc; ctx.fillRect(0, 0, W, 16); }
    ({ invite, grid }[o.tpl] || basic)(ctx, o, W, H, c, font);
    ctx.fillStyle = '#999'; ctx.font = `500 22px ${FONTS.sans}`; ctx.textAlign = 'right';
    ctx.fillText('KDI SHORTS로 만들었어요', W - 64, H - 18); ctx.textAlign = 'left';
    return cv;
  }

  // JPEG 한 장을 담은 PDF (A4 세로 또는 정사각형, 외부 라이브러리 없이)
  function pdf(canvas) {
    const b64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    const bin = atob(b64); const img = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
    const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
    const add = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
    const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
    const pw = 595.28, phh = +(pw * canvas.height / canvas.width).toFixed(2); const content = `q ${pw} 0 0 ${phh} 0 0 cm /Im0 Do Q`;
    add('%PDF-1.4\n');
    obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${phh}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`));
    obj(4, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    obj(5, () => { add(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); add(img); add('\nendstream'); });
    const xref = len;
    let x = 'xref\n0 6\n0000000000 65535 f \n'; for (let n = 1; n <= 5; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
    add(x + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  // QR 코드 그림 만들기 (qrcode-generator가 불러와져 있어야 함)
  function qrCanvas(text) {
    if (!window.qrcode || !text) return null;
    const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); const cell = 8, pad = 4 * cell;
    const cv = document.createElement('canvas'); cv.width = cv.height = n * cell + pad * 2; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(pad + c * cell, pad + r * cell, cell, cell);
    return cv;
  }
  const png = (canvas) => new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
  const smallPhoto = (el) => { if (!el) return false; const s = sizeOf(el); return Math.min(s.w, s.h) < 700; };
  window.KDIPoster = { draw, pdf, png, smallPhoto, loadSerif, qrCanvas, SIZES };
})();
