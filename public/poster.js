/* KDI SHORTS — 한 장 포스터(인포그래픽) 만들기
   영상 재료(사진·자막·가게/행사 정보)로 포스터 한 장을 폰 안에서 그림. 사진은 서버로 보내지 않음.
   틀: premium(고급형: 금색 제목·아이콘 카드·신청 띠, 바탕은 색·내 사진·AI 배경) · basic(기본 안내형) · invite(초대장형) · grid(메뉴판·격자형)
   글씨: sans(고딕) · serif(명조, 고를 때만 불러옴)   크기: a4(세로 A4) · square(정사각형) · story(세로 9:16) · insta(인스타 3:4)
   매체용 사진 카드: kakao(카톡 채널 2:1) · daangn(당근 1:1, 글씨는 아래 띠에만 적게)
   KDIPoster.draw(opts) → canvas · KDIPoster.pdf(canvas) → Blob · KDIPoster.png(canvas) → Promise<Blob> */
(function () {
  const SIZES = { a4: [1240, 1754], square: [1080, 1080], story: [1080, 1920], insta: [1080, 1440], kakao: [1600, 800], daangn: [1080, 1080] };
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
  let SMALL_K = 1.05; // 인쇄(A4)는 조금만 키워도 경고, 휴대폰용 크기는 1.5배 넘게 키울 때만
  const tooSmall = (el, w, h) => { const s = sizeOf(el); return Math.max(w / s.w, h / s.h) > SMALL_K; };

  // 사진을 칸에 꽉 차게(가운데 기준) 그림. gray면 흑백, mark면 흐릴 수 있는 사진에 노란 표시(미리보기 전용)
  // main photo shape (set per draw): basic | circle | card | split | grid
  let SHAPE = 'basic', SHAPE_DONE = false;
  function coverF(ctx, el, x, y, w, h, fx, fy, z) {
    const s = sizeOf(el); const k = Math.max(w / s.w, h / s.h) * (z || 1); const dw = s.w * k, dh = s.h * k;
    let dx = x + w / 2 - dw * fx, dy = y + h / 2 - dh * fy; dx = Math.min(x, Math.max(x + w - dw, dx)); dy = Math.min(y, Math.max(y + h - dh, dy));
    ctx.drawImage(el, dx, dy, dw, dh);
  }
  function shaped(ctx, el, x, y, w, h, r) {
    const m = Math.min(w, h);
    if (SHAPE === 'circle') {
      const d = m * 0.92, cx = x + w / 2, cy = y + h / 2;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.clip(); coverF(ctx, el, cx - d / 2, cy - d / 2, d, d, 0.5, 0.5, 1); ctx.restore();
      ctx.save(); ctx.strokeStyle = '#E9A66B'; ctx.lineWidth = Math.max(6, d * 0.025); ctx.beginPath(); ctx.arc(cx, cy, d / 2 + ctx.lineWidth * 1.4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else if (SHAPE === 'card') {
      const pad = m * 0.07, bw = w - pad * 2, bh = h - pad * 2, b = m * 0.03;
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.035);
      ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#fff'; round(ctx, -bw / 2, -bh / 2, bw, bh, 8); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.save(); round(ctx, -bw / 2 + b, -bh / 2 + b, bw - b * 2, bh - b * 3.2, 4); ctx.clip(); coverF(ctx, el, -bw / 2 + b, -bh / 2 + b, bw - b * 2, bh - b * 3.2, 0.5, 0.5, 1); ctx.restore();
      ctx.restore();
    } else if (SHAPE === 'split') {
      const gap = m * 0.025, side = w >= h; const bx = side ? [[x, y, (w - gap) / 2, h, 0.3, 0.5], [x + (w + gap) / 2, y, (w - gap) / 2, h, 0.7, 0.5]] : [[x, y, w, (h - gap) / 2, 0.5, 0.3], [x, y + (h + gap) / 2, w, (h - gap) / 2, 0.5, 0.7]];
      bx.forEach(([bx0, by0, bw, bh, fx, fy]) => { ctx.save(); round(ctx, bx0, by0, bw, bh, r); ctx.clip(); coverF(ctx, el, bx0, by0, bw, bh, fx, fy, 1.25); ctx.restore(); });
    } else if (SHAPE === 'grid') {
      const gap = m * 0.025, cw = (w - gap) / 2, ch = (h - gap) / 2; const F = [[0.35, 0.35], [0.65, 0.35], [0.35, 0.65], [0.65, 0.65]];
      F.forEach(([fx, fy], k) => { const cx = x + (k % 2) * (cw + gap), cy = y + Math.floor(k / 2) * (ch + gap); ctx.save(); round(ctx, cx, cy, cw, ch, r * 0.6); ctx.clip(); coverF(ctx, el, cx, cy, cw, ch, fx, fy, 1.2); ctx.restore(); });
    }
  }
  let PANEL = '#888888';
  function photo(ctx, el, x, y, w, h, r, gray, mark, font) {
    if (!gray && SHAPE === 'basic' && typeof keyFlat === 'function') { const kf = keyFlat(el); // 회색·흰색 한 색 바탕 사진은 바탕만 정리
      if (kf) { ctx.save(); round(ctx, x, y, w, h, r); ctx.clip(); const rg = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 10, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y, w, h); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(1, PANEL + '40'); ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
        const s2 = sizeOf(kf); const kk = Math.min(w * 0.88 / s2.w, h * 0.88 / s2.h); ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
        ctx.drawImage(kf, x + w / 2 - s2.w * kk / 2, y + h / 2 - s2.h * kk / 2, s2.w * kk, s2.h * kk); ctx.restore(); return; } }
    if (SHAPE !== 'basic' && !SHAPE_DONE && !gray) { SHAPE_DONE = true; shaped(ctx, el, x, y, w, h, r); if (mark && tooSmall(el, w, h)) { /* shapes crop or shrink: no blur warning box */ } return; }
    const s = sizeOf(el); const k = Math.max(w / s.w, h / s.h); const dw = s.w * k, dh = s.h * k;
    ctx.save(); round(ctx, x, y, w, h, r); ctx.clip();
    ctx.drawImage(el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    if (gray) {
      try { const d = ctx.getImageData(x, y, w, h); const a = d.data;
        for (let i = 0; i < a.length; i += 4) { const g = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = g; }
        ctx.putImageData(d, x, y); } catch (e) { /* 그대로 둠 */ }
    }
    ctx.restore();
    if (mark && SMALL_K <= 1.05 && tooSmall(el, w, h)) { // 인쇄(A4)일 때만 알림
      ctx.save(); ctx.setLineDash([18, 12]); ctx.lineWidth = 8; ctx.strokeStyle = '#F5B800'; round(ctx, x + 4, y + 4, w - 8, h - 8, r); ctx.stroke();
      ctx.setLineDash([]); ctx.textAlign = 'left'; ctx.font = `700 28px ${font}`; const t = '⚠ 사진이 작아 흐릴 수 있어요'; const tw = ctx.measureText(t).width + 28;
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
    if (!o.addr && !o.phone && !o.line && !o.linkText && o.pt && o.pt.cta) o = { ...o, line: o.pt.cta }; // 주소·전화가 없으면 띠 문구를 넣음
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
    const ph = o.photos; const two = !sq && ph.length === 2; const small = sq || two ? [] : ph.slice(1, 4); // 2장이면 반반
    let mainH = sq ? 400 : small.length ? 600 : 720;
    const boxH0 = sq ? 200 : 240; const footY0 = H - boxH0 - 50; const nPts = Math.min(o.points.length, sq ? 2 : 3);
    if (ph[0] && !sq) { const slack = footY0 - 16 - (y + mainH + 22 + (small.length ? 228 : 0)) - nPts * 124 - 10; if (slack > 0) mainH += Math.min(slack, nPts ? 520 : 1200); } // 자랑거리가 없으면 사진을 끝까지 크게
    if (two) { const hw = (W - 140 - 18) / 2; const sv = SHAPE; SHAPE = 'basic'; photo(ctx, ph[0], 70, y, hw, mainH, 26, o.gray, o.preview, font); photo(ctx, ph[1], 70 + hw + 18, y, hw, mainH, 26, o.gray, o.preview, font); SHAPE = sv; y += mainH + 22; }
    else if (ph[0]) { photo(ctx, ph[0], 70, y, W - 140, mainH, 26, o.gray, o.preview, font); y += mainH + 22; }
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

  // ④ 고급형(premium): 분위기 바탕(색·내 사진·AI 배경) + 금색 제목 + 아이콘 카드 + 신청 띠
  // o.pt = { badge, title, hl, sub, date, time, place, items, n1, n1s, n2, cta, foot, logo } · o.theme · o.bgImg(그림) · o.photos
  const THEMES = {
    gold: { dark: true, bg: ['#1C0B45', '#3B1C7A', '#5A2EA6'], ink: '#FFFFFF', sub: '#E9E1FF', gold: ['#FFF1B8', '#E9B949', '#B8862B'], line: '#E9B949', card: 'rgba(255,255,255,0.07)', cardLine: 'rgba(233,185,73,0.85)', ctaInk: '#2A1650', glow: 'rgba(255,190,90,0.55)' },
    navy: { dark: true, bg: ['#071430', '#10275A', '#1B3D80'], ink: '#FFFFFF', sub: '#DCE6FF', gold: ['#FFF3C9', '#E2B65A', '#B48A35'], line: '#E2B65A', card: 'rgba(255,255,255,0.07)', cardLine: 'rgba(226,182,90,0.8)', ctaInk: '#0B1A3A', glow: 'rgba(255,210,130,0.45)' },
    cream: { dark: false, bg: ['#FFF9F0', '#FBEBD8', '#F4D9C2'], ink: '#4A2C1C', sub: '#7A5440', gold: ['#E6A57E', '#C9775A', '#A85A44'], line: '#C9775A', card: 'rgba(255,255,255,0.72)', cardLine: 'rgba(201,119,90,0.55)', ctaInk: '#FFFFFF', glow: 'rgba(255,200,170,0.6)' },
    green: { dark: false, bg: ['#F5FBF6', '#E1F3E6', '#C9E8D3'], ink: '#173D29', sub: '#3F6650', gold: ['#5CC08A', '#2E8B57', '#1E6B42'], line: '#2E8B57', card: 'rgba(255,255,255,0.75)', cardLine: 'rgba(46,139,87,0.5)', ctaInk: '#FFFFFF', glow: 'rgba(160,230,190,0.6)' },
    quiet: { dark: false, bg: ['#FAFAF8', '#F0EFEA', '#E6E4DD'], ink: '#2A2A2A', sub: '#555555', gold: ['#8A8A86', '#6B6B67', '#4F4F4C'], line: '#9A9A95', card: 'rgba(255,255,255,0.8)', cardLine: 'rgba(120,120,115,0.45)', ctaInk: '#FFFFFF', glow: 'rgba(255,255,255,0)' },
    pink: { dark: false, bg: ['#FFF6F8', '#FCE4EC', '#F8CFDC'], ink: '#5A1E36', sub: '#8A4A63', gold: ['#F48FB1', '#E05A8A', '#B83B6B'], line: '#E05A8A', card: 'rgba(255,255,255,0.75)', cardLine: 'rgba(224,90,138,0.5)', ctaInk: '#FFFFFF', glow: 'rgba(255,190,210,0.6)' },
  };
  function goldFill(ctx, t, y0, y1) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, t.gold[0]); g.addColorStop(0.55, t.gold[1]); g.addColorStop(1, t.gold[2]); return g; }
  function sparkle(ctx, x, y, r, color) {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill(); ctx.restore();
  }
  // 아이콘 (선 그림): cal 달력 · pin 장소 · bag 준비물 · clock 시간
  function icon(ctx, kind, x, y, s, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(3, s * 0.08); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (kind === 'cal') { round(ctx, x, y + s * 0.12, s, s * 0.82, s * 0.12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y + s * 0.36); ctx.lineTo(x + s, y + s * 0.36); ctx.stroke();
      for (const dx of [0.28, 0.72]) { ctx.beginPath(); ctx.moveTo(x + s * dx, y); ctx.lineTo(x + s * dx, y + s * 0.22); ctx.stroke(); }
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) ctx.fillRect(x + s * (0.2 + c * 0.24), y + s * (0.5 + r * 0.2), s * 0.12, s * 0.1); }
    else if (kind === 'pin') { ctx.beginPath(); ctx.arc(x + s / 2, y + s * 0.38, s * 0.34, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(x + s / 2, y + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + s / 2, y + s * 0.38, s * 0.13, 0, Math.PI * 2); ctx.fill(); }
    else if (kind === 'bag') { round(ctx, x + s * 0.1, y + s * 0.15, s * 0.8, s * 0.55, s * 0.06); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y + s * 0.82); ctx.lineTo(x + s, y + s * 0.82); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.45, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + s / 2, y + s * 0.22); ctx.lineTo(x + s / 2, y + s / 2); ctx.lineTo(x + s * 0.72, y + s * 0.62); ctx.stroke(); }
    ctx.restore();
  }
  function cover(ctx, el, W, H) { const s = sizeOf(el); const k = Math.max(W / s.w, H / s.h); ctx.drawImage(el, (W - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k); }
  // 두 줄로 나뉠 때 줄 길이를 비슷하게 (띄어쓰기 기준)
  function wrapEven(ctx, text, maxW, maxLines) {
    const l = wrap(ctx, text, maxW, maxLines); if (l.length !== 2 || /…$/.test(l[1])) return l;
    const words = String(text).trim().split(/\s+/); let best = l, score = Infinity;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width; if (wa > maxW || wb > maxW) continue;
      const sc = Math.abs(wa - wb); if (sc < score) { score = sc; best = [a, b]; } }
    return best;
  }
  function fitFont(ctx, text, weight, start, min, maxW, font) { let f = start; ctx.font = `${weight} ${f}px ${font}`; while (f > min && ctx.measureText(text).width > maxW) { f -= 2; ctx.font = `${weight} ${f}px ${font}`; } return f; }


  // 사진 바탕이 한 가지 색(회색·흰색 스튜디오 바탕)이면 그 부분만 포스터 색 바탕으로 바꿈. 주인공(제품·캐릭터)은 그대로
  const KEYED = new WeakMap();
  function keyFlat(el) {
    if (KEYED.has(el)) return KEYED.get(el);
    let out = null;
    try {
      const s0 = sizeOf(el); const sc = Math.min(1, 900 / Math.max(s0.w, s0.h)); const w = Math.round(s0.w * sc), h = Math.round(s0.h * sc);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h); const a = d.data;
      const edge = []; for (let x = 0; x < w; x += 3) edge.push((x) * 4, ((h - 1) * w + x) * 4); for (let y = 0; y < h; y += 3) edge.push((y * w) * 4, (y * w + w - 1) * 4);
      let r = 0, gg = 0, b = 0; edge.forEach((i) => { r += a[i]; gg += a[i + 1]; b += a[i + 2]; }); r /= edge.length; gg /= edge.length; b /= edge.length;
      let v = 0; edge.forEach((i) => { v += (a[i] - r) ** 2 + (a[i + 1] - gg) ** 2 + (a[i + 2] - b) ** 2; }); v = Math.sqrt(v / edge.length);
      if (v < 18) { // 가장자리가 고른 한 색일 때만
        const T = 34 * 34; const bg = new Uint8Array(w * h); const st = [];
        const near = (p) => { const i = p * 4; return (a[i] - r) ** 2 + (a[i + 1] - gg) ** 2 + (a[i + 2] - b) ** 2 < T; };
        for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
        while (st.length) { const p = st.pop(); if (bg[p] || !near(p)) continue; bg[p] = 1; const x = p % w;
          if (x > 0) st.push(p - 1); if (x < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < w * (h - 1)) st.push(p + w); }
        // 2단계: 바탕에 붙은 흰 빛 테두리(밝고 색이 옅은 곳)도 바탕으로
        const halo = (p) => { const i = p * 4; const mn = Math.min(a[i], a[i + 1], a[i + 2]), mx = Math.max(a[i], a[i + 1], a[i + 2]); return mn > 200 && mx - mn < 45; };
        for (let p = 0; p < w * h; p++) if (bg[p]) { const x = p % w; for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < w * h && !bg[q] && Math.abs((q % w) - x) <= 1) st.push(q); }
        while (st.length) { const p = st.pop(); if (bg[p] || !halo(p)) continue; bg[p] = 1; const x = p % w;
          if (x > 0) st.push(p - 1); if (x < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < w * (h - 1)) st.push(p + w); }
        // 3단계: 주인공과 떨어진 작은 덩어리(바닥 그림자 등)는 지움
        const lab = new Int32Array(w * h); const sizes = [0]; let id = 0;
        for (let p0 = 0; p0 < w * h; p0++) { if (bg[p0] || lab[p0]) continue; id++; let c = 0; st.push(p0);
          while (st.length) { const p = st.pop(); if (bg[p] || lab[p]) continue; lab[p] = id; c++; const x = p % w;
            if (x > 0) st.push(p - 1); if (x < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < w * (h - 1)) st.push(p + w); }
          sizes.push(c); }
        const big = Math.max(...sizes); const mainId = sizes.indexOf(big);
        let mb = 0; for (let p = 0; p < w * h; p++) if (lab[p] === mainId) { const y = (p / w) | 0; if (y > mb) mb = y; } // 주인공 아래 끝
        const top = new Int32Array(sizes.length).fill(h); for (let p = 0; p < w * h; p++) if (!bg[p]) { const y = (p / w) | 0; if (y < top[lab[p]]) top[lab[p]] = y; }
        for (let p = 0; p < w * h; p++) if (!bg[p] && lab[p] !== mainId && (sizes[lab[p]] < big * 0.06 || top[lab[p]] >= mb - h * 0.03)) bg[p] = 1; // 작은 덩어리·발밑 그림자 지움
        let n = 0; for (let p = 0; p < w * h; p++) n += bg[p];
        if (n > w * h * 0.2 && n < w * h * 0.92) {
          for (let p = 0; p < w * h; p++) if (bg[p]) a[p * 4 + 3] = 0;
          g.putImageData(d, 0, 0);
          const m = document.createElement('canvas'); m.width = w; m.height = h; const mg = m.getContext('2d'); // 가장자리 부드럽게
          mg.filter = 'blur(1.5px)'; mg.drawImage(cv, 0, 0); mg.filter = 'none'; mg.globalCompositeOperation = 'destination-in'; mg.drawImage(cv, 0, 0);
          mg.globalCompositeOperation = 'source-over'; mg.globalAlpha = 1; mg.drawImage(cv, 0, 0);
          let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let p = 0; p < w * h; p++) if (!bg[p]) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const pd = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06); x0 = Math.max(0, x0 - pd); y0 = Math.max(0, y0 - pd); x1 = Math.min(w - 1, x1 + pd); y1 = Math.min(h - 1, y1 + pd);
          const tc = document.createElement('canvas'); tc.width = x1 - x0 + 1; tc.height = y1 - y0 + 1; tc.getContext('2d').drawImage(cv, x0, y0, tc.width, tc.height, 0, 0, tc.width, tc.height);
          out = tc;
        }
      }
    } catch (e) { out = null; }
    KEYED.set(el, out); return out;
  }
  function softPanel(ctx, t, x, y, w, h, r) {
    ctx.save(); round(ctx, x, y, w, h, r); ctx.clip();
    const rg = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 10, x + w / 2, y + h * 0.5, Math.max(w, h) * 0.7);
    if (t.dark) { rg.addColorStop(0, 'rgba(255,248,235,0.96)'); rg.addColorStop(0.55, 'rgba(236,226,250,0.9)'); rg.addColorStop(1, t.bg[1]); }
    else { rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(1, t.bg[1]); }
    ctx.fillStyle = rg; ctx.fillRect(x, y, w, h); ctx.restore();
  }

  function premium(ctx, o, W, H, font) {
    const t = THEMES[o.purpose === 'memorial' ? 'quiet' : o.theme] || THEMES.gold; const p = o.pt || {}; const u = W / 1080;
    const sq = H / W < 1.2; const pad = 56 * u;
    // 바탕
    const bg = ctx.createLinearGradient(0, 0, W * 0.3, H); bg.addColorStop(0, t.bg[0]); bg.addColorStop(0.55, t.bg[1]); bg.addColorStop(1, t.bg[2]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (o.bgImg) {
      cover(ctx, o.bgImg, W, H);
      if (o.gray) { try { const d = ctx.getImageData(0, 0, W, H); const a = d.data; for (let i = 0; i < a.length; i += 4) { const g = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = g; } ctx.putImageData(d, 0, 0); } catch (e) { /* 그대로 */ } }
      // 글자가 잘 보이게 위·아래를 바탕색으로 덮음 (가운데는 사진이 보이게 엷게)
      const ov = ctx.createLinearGradient(0, 0, 0, H); const c0 = t.bg[0];
      const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
      ov.addColorStop(0, rgba(c0, t.dark ? 0.88 : 0.9)); ov.addColorStop(0.34, rgba(c0, t.dark ? 0.55 : 0.6)); ov.addColorStop(0.52, rgba(c0, t.dark ? 0.25 : 0.3));
      ov.addColorStop(0.62, rgba(t.bg[1], t.dark ? 0.55 : 0.6)); ov.addColorStop(1, rgba(t.bg[2], t.dark ? 0.94 : 0.95));
      ctx.fillStyle = ov; ctx.fillRect(0, 0, W, H);
    } else if (t.glow !== 'rgba(255,255,255,0)') {
      const rg = ctx.createRadialGradient(W * 0.78, H * 0.38, 10, W * 0.78, H * 0.38, W * 0.75); rg.addColorStop(0, t.glow); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    // 테두리 + 모서리 점
    ctx.strokeStyle = t.line; ctx.lineWidth = 3 * u; round(ctx, 22 * u, 22 * u, W - 44 * u, H - 44 * u, 28 * u); ctx.stroke();
    ctx.fillStyle = t.line; for (const [x, y] of [[44, 44], [W / u - 44, 44], [44, H / u - 44], [W / u - 44, H / u - 44]]) { ctx.beginPath(); ctx.arc(x * u, y * u, 6 * u, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    // 아래쪽 블록 높이 먼저 계산 (위 글이 넘치지 않게 맞추려고)
    const rows = [['cal', [p.date, p.time].filter(Boolean)], ['pin', [p.place].filter(Boolean)], ['bag', [p.items].filter(Boolean)]].filter((r) => r[1].length);
    const cardH = (sq ? 104 : 124) * u, gap = 18 * u; const ctaH = p.cta ? (sq ? 118 : 150) * u : 0; const footH = p.foot ? 70 * u : 24 * u;
    const nRight = (p.n1 ? 1 : 0) + (p.n2 ? 1 : 0) + (o.qr ? 1 : 0);
    const rightH = nRight ? nRight * (sq ? 150 : 180) * u + (nRight - 1) * gap : 0; // 오른쪽 카드가 찌그러지지 않게 최소 높이
    const infoH = Math.max(rows.length ? rows.length * cardH + (rows.length - 1) * gap : 0, rows.length ? rightH : 0);
    const bottom = H - 50 * u - footH - (ctaH ? ctaH + 28 * u : 0);
    const infoTop = bottom - infoH - (!rows.length && nRight ? 220 * u : 0);
    const maxTW = W - 2 * pad - 40 * u;
    // 위 글 묶음 (k: 글씨 크기 비율). dry면 그리지 않고 끝 위치만 계산
    function top(y, k, dry) {
      const on = (fn) => { if (!dry) fn(); };
      if (p.logo) { ctx.font = `700 ${34 * u * k}px ${font}`; const lw = Math.min(ctx.measureText(p.logo).width, W - 360 * u);
        on(() => { ctx.fillStyle = t.ink; ctx.fillText(wrap(ctx, p.logo, W - 360 * u, 1)[0], W / 2, y);
          ctx.strokeStyle = t.line; ctx.lineWidth = 2 * u; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(W / 2 + d * (lw / 2 + 24 * u), y - 11 * u); ctx.lineTo(W / 2 + d * (lw / 2 + 150 * u), y - 11 * u); ctx.stroke(); } });
        y += 40 * u * k; }
      if (p.badge) { ctx.font = `800 ${38 * u * k}px ${font}`; const bw = ctx.measureText(p.badge).width + 72 * u * k, bh = 70 * u * k; y += 14 * u * k;
        on(() => { round(ctx, (W - bw) / 2, y, bw, bh, bh / 2); ctx.strokeStyle = t.line; ctx.lineWidth = 3 * u; ctx.stroke(); ctx.fillStyle = t.dark ? t.gold[0] : t.line; ctx.textBaseline = 'middle'; ctx.fillText(p.badge, W / 2, y + bh / 2 + 2 * u); ctx.textBaseline = 'alphabetic'; });
        y += bh + 24 * u * k; }
      if (p.title) { const f = fitFont(ctx, p.title, 900, (sq ? 92 : 108) * u * k * TS, 40 * u, maxTW, font); y += f * 0.95;
        on(() => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = t.dark ? 18 * u : 0; ctx.fillStyle = t.ink; ctx.fillText(p.title, W / 2, y); ctx.restore(); }); y += 18 * u * k; }
      if (p.hl) { const f = fitFont(ctx, p.hl, 900, Math.min((sq ? 104 : 128) * u, H * 0.09) * k * TS, 56 * u, maxTW, font); y += f * 0.92; const yy = y;
        on(() => { ctx.save(); ctx.shadowColor = t.glow; ctx.shadowBlur = 40 * u; ctx.fillStyle = goldFill(ctx, t, yy - f * 0.85, yy); ctx.fillText(p.hl, W / 2, yy); ctx.restore();
          if (t.dark && o.purpose !== 'memorial') { const hw = ctx.measureText(p.hl).width; sparkle(ctx, W / 2 + hw / 2 - 10 * u, yy - f * 0.78, 22 * u * k, t.gold[0]); sparkle(ctx, W / 2 - hw / 2 + 6 * u, yy - f * 0.1, 14 * u * k, t.gold[0]); } });
        y += 22 * u * k; }
      if (p.sub) { fitFont(ctx, p.sub, 800, 50 * u * k, 30 * u, W - 420 * u, font); y += 56 * u * k; const yy = y;
        on(() => { ctx.fillStyle = t.ink; ctx.fillText(p.sub, W / 2, yy); const sw = ctx.measureText(p.sub).width; ctx.strokeStyle = t.line; ctx.lineWidth = 2.5 * u;
          for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(W / 2 + d * (sw / 2 + 24 * u), yy - 16 * u); ctx.lineTo(W / 2 + d * (sw / 2 + 120 * u), yy - 16 * u); ctx.stroke(); } });
        y += 20 * u * k; }
      return y;
    }
    const TS = { s: 0.8, m: 1, l: 1.18 }[p.tsz] || 1; // 제목 크기 (작게·보통·크게)
    const y0 = 112 * u, limit = infoTop - 30 * u; let k = 1;
    while (k > 0.55 && top(y0, k, true) > limit) k -= 0.05;
    { /* 사진이 있으면 사진 칸이 남도록 위 글을 조금 더 줄임 (정사각에서 사진이 빠지던 문제) */
      const hm = o.photos && o.photos[0]; const pn = (o._pp || []).slice(0, 3).length; const side0 = sq && hm && pn; const ph0 = pn && !side0 ? pn * (sq ? 50 : 60) * u + 16 * u : 0;
      if (hm) { const need = infoTop - 64 * u - ph0 - (side0 ? 170 : sq ? 210 : 240) * u; while (k > 0.6 && top(y0, k, true) > need) k -= 0.05; } }
    const hasMid = o.photos && o.photos[0]; /* 바탕 그림이 있어도 고른 사진은 액자로 올림 */
    const used = top(y0, k, true) - y0; const free = limit - y0 - used;
    // 가운데 그림이 없으면 위 글을 조금 내려 빈 곳을 줄이고, 어두운 틀에는 빛줄기를 그림
    const shift = !hasMid && free > 0 ? free * (o.bgImg ? 0.12 : 0.32) : 0;
    if (!hasMid && !o.bgImg && t.dark && o.purpose !== 'memorial' && free > 160 * u) {
      const ay = y0 + shift + used + free * 0.45; ctx.save(); ctx.strokeStyle = t.gold[1]; ctx.lineWidth = 3 * u; ctx.shadowColor = t.glow; ctx.shadowBlur = 18 * u;
      ctx.beginPath(); ctx.moveTo(pad, ay + 60 * u); ctx.quadraticCurveTo(W * 0.55, ay + 40 * u, W - pad, ay - 140 * u); ctx.stroke(); ctx.restore();
      sparkle(ctx, W * 0.72, ay - 22 * u, 20 * u, t.gold[0]); sparkle(ctx, W * 0.3, ay + 48 * u, 12 * u, t.gold[0]); }
    let y = top(y0 + shift, k, false);
    // 가운데: 배경 그림이 없으면 사진 한 장을 둥근 액자로
    const pts = (o._pp || []).slice(0, 3); /* 고급형은 직접 쓴 자랑거리만 */
    const SIDE = sq && hasMid && pts.length > 0; /* 정사각: 사진 왼쪽 · 자랑거리 오른쪽 (세로 자리가 모자라서) */
    const ptsH = pts.length && !SIDE ? pts.length * (sq ? 50 : 60) * u + 16 * u : 0;
    const midTop = y + 24 * u, midH = infoTop - 40 * u - midTop - ptsH; const MINPH = (SIDE ? 140 : sq ? 150 : 200) * u;
    const AX = SIDE ? pad + 10 * u : pad + 10 * u, AW = SIDE ? (W - 2 * pad) * 0.5 : W - 2 * pad - 20 * u; /* 사진 자리 */
    // 자랑거리 (✓ 줄) — 사진 아래
    if (SIDE && midH > MINPH) { const fs = 34 * u, lh = 56 * u, cx0 = AX + AW + 34 * u, cw = W - pad - 10 * u - cx0; const by = midTop + midH / 2 - (pts.length * lh) / 2 + fs * 0.85; ctx.textAlign = 'left';
      pts.forEach((tx, i) => { const yy = by + i * lh; ctx.font = `800 ${fs}px ${font}`; ctx.fillStyle = t.dark ? t.gold[1] : t.line; ctx.fillText('✓', cx0, yy); ctx.fillStyle = t.ink; ctx.fillText(wrap(ctx, tx, cw - 44 * u, 1)[0] || '', cx0 + 44 * u, yy); }); ctx.textAlign = 'center'; }
    else if (!SIDE && pts.length && midH + ptsH > 120 * u) { const fs = (sq ? 36 : 42) * u; const by = midTop + Math.max(0, midH) + 22 * u; ctx.textAlign = 'center';
      pts.forEach((tx, i) => { const yy = by + i * (sq ? 50 : 60) * u + fs * 0.85; ctx.font = `800 ${fs}px ${font}`; const t1 = wrap(ctx, tx, W - 2 * pad - 120 * u, 1)[0] || ''; const tw2 = ctx.measureText(t1).width;
        ctx.fillStyle = t.dark ? t.gold[1] : t.line; ctx.fillText('✓', W / 2 - tw2 / 2 - 30 * u, yy); ctx.fillStyle = t.ink; ctx.fillText(t1, W / 2 + 10 * u, yy); }); }
    // 사진 여러 장 (2: 나란히 · 3: 큰 것 1 + 작은 것 2 · 4: 네 칸)
    const nPh = hasMid ? Math.min(4, o.photos.length) : 0;
    if (nPh >= 2 && midH > MINPH) { const W2 = AW, x0 = SIDE ? AX : (W - W2) / 2, g = 16 * u, r = 20 * u; const P = o.photos;
      const cells = nPh === 2 ? [[x0, midTop, (W2 - g) / 2, midH], [x0 + (W2 + g) / 2, midTop, (W2 - g) / 2, midH]]
        : nPh === 3 ? [[x0, midTop, W2 * 0.6 - g / 2, midH], [x0 + W2 * 0.6 + g / 2, midTop, W2 * 0.4 - g / 2, (midH - g) / 2], [x0 + W2 * 0.6 + g / 2, midTop + (midH + g) / 2, W2 * 0.4 - g / 2, (midH - g) / 2]]
        : [[x0, midTop, (W2 - g) / 2, (midH - g) / 2], [x0 + (W2 + g) / 2, midTop, (W2 - g) / 2, (midH - g) / 2], [x0, midTop + (midH + g) / 2, (W2 - g) / 2, (midH - g) / 2], [x0 + (W2 + g) / 2, midTop + (midH + g) / 2, (W2 - g) / 2, (midH - g) / 2]];
      const sv = SHAPE; SHAPE = 'basic';
      cells.forEach(([cx, cy, cw, ch], i) => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 20 * u; round(ctx, cx, cy, cw, ch, r); ctx.fillStyle = t.dark ? '#000' : '#fff'; ctx.fill(); ctx.restore();
        photo(ctx, P[i], cx, cy, cw, ch, r, o.gray, o.preview, font); ctx.strokeStyle = o.bgImg ? '#FFFFFF' : t.line; ctx.lineWidth = (o.bgImg ? 7 : 2.5) * u; round(ctx, cx, cy, cw, ch, r); ctx.stroke(); });
      SHAPE = sv;
    } else if (hasMid && midH > MINPH) { const ph = o.photos[0]; const pw = Math.min(SIDE ? AW : W - 2 * pad - 60 * u, midH * 1.5), phh = midH; const PX = SIDE ? AX + (AW - pw) / 2 : (W - pw) / 2;
      if (SHAPE === 'basic') { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 30 * u; round(ctx, PX, midTop, pw, phh, 26 * u); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore(); } // 모양(카드·원 등)을 고르면 검은 판을 깔지 않음
      const kf = !o.gray && SHAPE === 'basic' ? keyFlat(ph) : null;
      if (kf) { softPanel(ctx, t, PX, midTop, pw, phh, 26 * u); const s2 = sizeOf(kf); const kk = Math.min(pw * 0.86 / s2.w, phh * 0.86 / s2.h); ctx.save(); round(ctx, PX, midTop, pw, phh, 26 * u); ctx.clip();
        ctx.shadowColor = 'rgba(0,0,0,0.22)'; ctx.shadowBlur = 24 * u; ctx.shadowOffsetY = 10 * u; ctx.drawImage(kf, PX + pw / 2 - s2.w * kk / 2, midTop + phh / 2 - s2.h * kk / 2, s2.w * kk, s2.h * kk); ctx.restore(); }
      else photo(ctx, ph, PX, midTop, pw, phh, 26 * u, o.gray, o.preview, font); if (SHAPE === 'basic') { ctx.strokeStyle = o.bgImg ? '#FFFFFF' : t.line; ctx.lineWidth = (o.bgImg ? 7 : 3) * u; round(ctx, PX, midTop, pw, phh, 26 * u); ctx.stroke(); } }
    // 정보 카드 (왼쪽) + 안내 카드 2개 (오른쪽)
    const notes = [p.n1 ? [p.n1, p.n1s] : null, p.n2 ? [p.n2, ''] : null].filter(Boolean);
    const qr = o.qr; const right = notes.length || qr;
    const lx = pad + 8 * u, totalW = W - 2 * pad - 16 * u; const lw = right && rows.length ? totalW * 0.6 : totalW; const rx = lx + lw + 20 * u, rw = totalW - lw - 20 * u;
    ctx.textAlign = 'left';
    const rowsTotal = rows.length * cardH + Math.max(0, rows.length - 1) * gap;
    rows.forEach(([ic, lines], i) => { const cy = infoTop + (infoH - rowsTotal) / 2 + i * (cardH + gap);
      ctx.fillStyle = t.card; round(ctx, lx, cy, lw, cardH, 22 * u); ctx.fill(); ctx.strokeStyle = t.cardLine; ctx.lineWidth = 2 * u; ctx.stroke();
      const is = 54 * u; icon(ctx, ic, lx + 30 * u, cy + (cardH - is) / 2, is, t.line);
      ctx.strokeStyle = t.cardLine; ctx.beginPath(); ctx.moveTo(lx + 110 * u, cy + 24 * u); ctx.lineTo(lx + 110 * u, cy + cardH - 24 * u); ctx.stroke();
      const tx = lx + 132 * u, tw = lw - 150 * u;
      if (lines.length === 2) { ctx.fillStyle = t.ink; ctx.font = `800 ${40 * u}px ${font}`; fitFont(ctx, lines[0], 800, 40 * u, 26 * u, tw, font); ctx.fillText(lines[0], tx, cy + cardH * 0.46);
        ctx.fillStyle = t.dark ? t.gold[1] : t.line; fitFont(ctx, lines[1], 800, 40 * u, 26 * u, tw, font); ctx.fillText(lines[1], tx, cy + cardH * 0.84); }
      else { const ls = wrap(ctx, lines[0], tw, 2); ctx.font = `800 ${(ls.length > 1 ? 34 : 40) * u}px ${font}`; const ls2 = wrapEven(ctx, lines[0], tw, 2); ctx.fillStyle = t.ink;
        ls2.forEach((l, k) => { if (k === 1) ctx.fillStyle = t.dark ? t.gold[1] : t.line; ctx.fillText(l, tx, cy + cardH / 2 + (k - (ls2.length - 1) / 2) * 44 * u + 13 * u); }); } });
    if (right) { const topY = infoTop; const h = rows.length ? infoH : 200 * u; const items = [...notes]; if (qr) items.push(['QR', '']);
      const each = (h - (items.length - 1) * gap) / items.length; ctx.textAlign = 'center';
      items.forEach(([a, b], i) => { const cy = topY + i * (each + gap); const bx = rows.length ? rx : lx, bw = rows.length ? rw : totalW;
        ctx.fillStyle = t.dark ? 'rgba(80,40,150,0.55)' : t.card; if (t !== THEMES.gold && t.dark) ctx.fillStyle = 'rgba(30,60,130,0.55)'; round(ctx, bx, cy, bw, each, 26 * u); ctx.fill(); ctx.strokeStyle = t.line; ctx.lineWidth = 2.5 * u; ctx.stroke();
        if (a === 'QR') { const s = Math.min(each - 30 * u, bw - 30 * u); ctx.drawImage(qr, bx + (bw - s) / 2, cy + (each - s) / 2, s, s); return; }
        const big = !!b; ctx.fillStyle = t.dark ? t.gold[0] : t.line; ctx.font = `900 ${(big ? 52 : 40) * u}px ${font}`;
        const la = big ? wrap(ctx, a, bw - 40 * u, 1) : wrapEven(ctx, a, bw - 40 * u, 3); const lh = (big ? 58 : 50) * u; let ty = cy + each / 2 - ((la.length - 1) * lh) / 2 - (big ? 22 * u : -12 * u);
        la.forEach((l, k) => { ctx.fillStyle = big ? (t.dark ? t.gold[0] : t.line) : t.ink; ctx.fillText(l, bx + bw / 2, ty + k * lh); });
        if (big) { ctx.font = `500 ${30 * u}px ${font}`; ctx.fillStyle = t.sub; ctx.fillText(wrap(ctx, b, bw - 36 * u, 1)[0] || '', bx + bw / 2, ty + 54 * u); } });
      if (t.dark && o.purpose !== 'memorial' && rows.length) { sparkle(ctx, rx - 6 * u, topY - 4 * u, 16 * u, t.gold[0]); sparkle(ctx, rx + rw + 2 * u, topY + each + 10 * u, 12 * u, t.gold[0]); } }
    // 신청 띠 (금색)
    if (p.cta) { const cy = H - 50 * u - footH - ctaH; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 20 * u; ctx.fillStyle = goldFill(ctx, t, cy, cy + ctaH); round(ctx, pad - 4 * u, cy, W - 2 * pad + 8 * u, ctaH, 26 * u); ctx.fill(); ctx.restore();
      ctx.fillStyle = t.ctaInk; ctx.textAlign = 'center'; ctx.font = `900 ${50 * u}px ${font}`; const cl = wrap(ctx, p.cta, W - 2 * pad - 60 * u, 2); const f = cl.length > 1 ? 44 : 50; ctx.font = `900 ${f * u}px ${font}`;
      const cl2 = wrapEven(ctx, p.cta, W - 2 * pad - 60 * u, 2); cl2.forEach((l, k) => ctx.fillText(l, W / 2, cy + ctaH / 2 + (k - (cl2.length - 1) / 2) * (f + 10) * u + f * 0.36 * u)); }
    // 지역번호가 빠진 번호면 미리보기에만 알림 (저장 그림에는 안 나옴)
    if (o.preview && p.foot && /^\d{3,4}-?\d{4}$/.test(String(p.foot).trim())) { ctx.save(); ctx.textAlign = 'center'; ctx.font = `700 ${26 * u}px ${font}`; const wt = '⚠ 지역번호를 넣어 주세요 (예: 041-201-7885)'; const ww = ctx.measureText(wt).width + 36 * u;
      ctx.fillStyle = '#F5B800'; const wy = hasMid && midH > MINPH ? midTop + 18 * u : infoTop - 70 * u; round(ctx, (W - ww) / 2, wy, ww, 46 * u, 12 * u); ctx.fill(); ctx.fillStyle = '#222'; ctx.textBaseline = 'middle'; ctx.fillText(wt, W / 2, wy + 23 * u); ctx.restore(); }
    // 맨 아래 한 줄
    if (p.foot) { ctx.textAlign = 'center'; ctx.font = `600 ${34 * u}px ${font}`; ctx.fillStyle = t.sub; const fy = H - 62 * u; const ft = wrap(ctx, p.foot, W - 260 * u, 1)[0] || ''; ctx.fillText(ft, W / 2, fy);
      const fw = ctx.measureText(ft).width; ctx.fillStyle = t.line; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(W / 2 + d * (fw / 2 + 30 * u), fy - 11 * u, 5 * u, 0, Math.PI * 2); ctx.fill(); } }
    ctx.textAlign = 'left';
  }

  // 매체용 사진 카드: 사진을 크게, 글씨는 적게 (당근: 아래 띠 1/4 이하 · 카톡: 왼쪽 글 칸)
  function photoCard(ctx, o, W, H, c, font) {
    const ph = o.photos[0] || o.bgImg;
    const name = String(o.name || '').trim(); const title = String(o.title || name || '').trim();
    if (o.size === 'daangn') {
      if (ph) cover(ctx, ph, W, H); else { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, c.acc); g.addColorStop(1, c.dark); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      const bh = Math.round(H * 0.22); const y0 = H - bh;
      const g = ctx.createLinearGradient(0, y0 - 80, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = g; ctx.fillRect(0, y0 - 80, W, bh + 80);
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.font = `800 66px ${font}`;
      const tl = wrap(ctx, title, W - 120, 1); ctx.fillText(tl[0] || '', 60, y0 + 78);
      const sub = name && name !== title ? name : (o.points[0] || o.line || '');
      if (sub) { ctx.font = `600 36px ${font}`; ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillText(wrap(ctx, sub, W - 120, 1)[0] || '', 60, y0 + 140); }
      return;
    }
    // kakao 2:1 — 오른쪽 사진, 왼쪽 글 칸
    const pw = Math.round(W * 0.56);
    const lum = (h) => { const n = parseInt(String(h).slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); }; const pan = lum(c.dark) < 40 ? '#1F2F5C' : c.dark; // 너무 검으면 남색으로
    const pg = ctx.createLinearGradient(0, 0, W - pw, H); pg.addColorStop(0, pan); pg.addColorStop(1, c.acc); ctx.fillStyle = pan; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 0.35; ctx.fillStyle = pg; ctx.fillRect(0, 0, W - pw, H); ctx.globalAlpha = 1;
    if (ph) { ctx.save(); ctx.beginPath(); ctx.rect(W - pw, 0, pw, H); ctx.clip(); const s = sizeOf(ph); const k = Math.max(pw / s.w, H / s.h); ctx.drawImage(ph, W - pw + (pw - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k); ctx.restore();
      const g = ctx.createLinearGradient(W - pw, 0, W - pw + 140, 0); g.addColorStop(0, pan); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(W - pw, 0, 140, H); }
    const x = 72, tw = W - pw - 100; ctx.textBaseline = 'alphabetic';
    if (name && name !== title) { ctx.fillStyle = c.acc === c.dark ? '#fff' : '#FFD84D'; ctx.font = `700 34px ${font}`; ctx.fillText(wrap(ctx, name, tw, 1)[0] || '', x, 150); }
    ctx.fillStyle = '#fff'; ctx.font = `900 ${title.length > 14 ? 84 : 104}px ${font}`;
    const lh = title.length > 14 ? 104 : 124; const tl = wrap(ctx, title, tw, 3); const ty = tl.length === 1 ? 330 : 270; tl.forEach((t, i) => ctx.fillText(t, x, ty + i * lh));
    const sub = o.points[0] || o.line || o.intro || '';
    if (sub) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `500 36px ${font}`; wrap(ctx, sub, tw, 2).forEach((t, i) => ctx.fillText(t, x, ty + 30 + tl.length * lh + i * 50)); }
    if (o.phone) { ctx.fillStyle = '#FFD84D'; ctx.font = `800 46px ${font}`; ctx.fillText('☎ ' + o.phone, x, H - 72); }
  }

  // 꾸미기: 강조 딱지(오른쪽 위, 로고가 거기 있으면 왼쪽 위) · 로고(모양·색 그대로, 크기·자리·진하기만)
  function decoDraw(ctx, o, W, H, font) {
    const d = o.deco || {}; const u = Math.min(W, H) / 1080; const lp = ['tl', 'tr', 'bl', 'br'].includes(d.lpos) && o.logoImg ? d.lpos : '';
    if (lp) { const s = sizeOf(o.logoImg); const f = { s: 0.7, m: 1, l: 1.35 }[d.lsz] || 1; const k = Math.min(W * 0.2 * f / s.w, H * 0.11 * f / s.h);
      const w = s.w * k, h = s.h * k, m = 40 * u; const x = lp[1] === 'l' ? m : W - m - w; const y = lp[0] === 't' ? m : H - m - h - (o.wm !== false ? 30 * u : 0);
      ctx.save(); ctx.globalAlpha = Math.max(0.3, Math.min(1, +d.lop || 1)); ctx.drawImage(o.logoImg, x, y, w, h); ctx.restore(); }
    const txt = String(d.stk || '').trim().slice(0, 8);
    if (!txt || o.purpose === 'memorial') return;
    const r = Math.min(W, H) * 0.1; const left = lp === 'tr'; const cx = left ? r + 36 * u : W - r - 36 * u; const cy = r + 44 * u;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(left ? 0.2 : -0.2);
    ctx.beginPath(); const n = 16; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n; const rr = i % 2 ? r * 0.88 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 16 * u; ctx.shadowOffsetY = 5 * u; ctx.fillStyle = '#E03131'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.stroke();
    const words = txt.split(/\s+/); const ls = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [txt];
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = Math.min(...ls.map((t) => fitFont(ctx, t, 900, r * (ls.length > 1 ? 0.5 : 0.62), 18 * u, r * 1.3, font)));
    ctx.font = `900 ${fs}px ${font}`; ls.forEach((t, i) => ctx.fillText(t, 0, (i - (ls.length - 1) / 2) * fs * 1.08));
    ctx.restore(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  // opts: { tpl, font, size, title, points[], photos[], name, addr, phone, line, kind, mood, purpose, preview }
  function draw(opts) {
    const o = { ...opts, points: (opts.points || []).filter(Boolean), photos: (opts.photos || []).filter(Boolean) };
    const pp = ['p1', 'p2', 'p3'].map((k) => String((o.pt || {})[k] || '').trim()).filter(Boolean); o._pp = pp; if (pp.length) o.points = pp; // 자랑거리를 직접 쓰면 그걸 씀
    const [W, H] = SIZES[o.size] || SIZES.a4;
    SMALL_K = (o.size || 'a4') === 'a4' ? 1.05 : 1.5;
    SHAPE = ['circle', 'card', 'split', 'grid'].includes(o.shape) ? o.shape : 'basic'; SHAPE_DONE = false;
    const c0 = PAL[o.purpose === 'memorial' ? 'memorial' : (o.mood && PAL[o.mood] ? o.mood : 'shop')];
    const c = { bg: c0[0], dark: c0[1], acc: c0[2], card: c0[3] };
    PANEL = c0[2];
    if (o.tpl !== 'premium' && o.themePick && THEMES[o.theme] && o.purpose !== 'memorial') { /* 고른 색 묶음을 다른 틀에도 */
      const t = THEMES[o.theme]; c.bg = t.dark ? '#F7F4EE' : t.bg[0]; c.dark = t.dark ? t.bg[1] : t.ink; c.acc = t.gold[1]; PANEL = c.acc; }
    o.gray = o.purpose === 'memorial';
    const font = FONTS[o.font] || FONTS.sans;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);
    if (o.size === 'kakao' || o.size === 'daangn') { photoCard(ctx, o, W, H, c, font); decoDraw(ctx, o, W, H, font); /* 꾸러미 그림에도 딱지·로고 */ if (o.wm !== false) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = `500 20px ${FONTS.sans}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText('KDI SHORTS로 만들었어요', W - 24, H - 16); ctx.textAlign = 'left'; } return cv; }
    if (o.tpl === 'premium') premium(ctx, o, W, H, font);
    else {
      if (o.tpl !== 'invite') { ctx.fillStyle = c.acc; ctx.fillRect(0, 0, W, 16); }
      ({ invite, grid }[o.tpl] || basic)(ctx, o, W, H, c, font);
    }
    decoDraw(ctx, o, W, H, font);
    if (o.wm === false) { ctx.textAlign = 'left'; return cv; }
    ctx.fillStyle = o.tpl === 'premium' && (THEMES[o.theme] || THEMES.gold).dark && o.purpose !== 'memorial' ? 'rgba(255,255,255,0.45)' : '#999'; ctx.font = `500 22px ${FONTS.sans}`;
    if (o.tpl === 'premium') { ctx.textAlign = 'center'; ctx.fillText('KDI SHORTS로 만들었어요', W / 2, H - 6); } else { ctx.textAlign = 'right'; ctx.fillText('KDI SHORTS로 만들었어요', W - 64, H - 18); }
    ctx.textAlign = 'left';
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
  window.KDIPoster = { draw, pdf, png, smallPhoto, loadSerif, qrCanvas, SIZES, THEMES: Object.keys(THEMES) };
})();
