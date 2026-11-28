/* KDI SHORTS — 한 장 포스터(인포그래픽) 만들기
   영상 재료(사진·자막·가게/행사 정보)로 A4 한 장을 폰 안에서 그림. 사진은 서버로 보내지 않음.
   KDIPoster.draw(opts) → canvas, KDIPoster.pdf(canvas) → Blob(PDF), KDIPoster.png(canvas) → Promise<Blob> */
(function () {
  const W = 1240, H = 1754; // A4 세로 (150dpi)
  const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  // 분위기·용도별 색 [바탕, 진한 색(제목), 강조 색, 글자 위 바탕]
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

  // 띄어쓰기 단위로 줄바꿈 (한 단어가 너무 길면 글자 단위), 넘치면 마지막 줄 끝을 … 로
  function wrap(ctx, text, maxW, maxLines) {
    const all = []; let line = '';
    const fits = (t) => ctx.measureText(t).width <= maxW;
    for (const word of String(text || '').trim().split(/\s+/)) {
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
  // 사진을 칸에 꽉 차게(가운데 기준 잘라서) 그림. gray면 흑백
  function photo(ctx, el, x, y, w, h, r, gray) {
    const s = sizeOf(el); const k = Math.max(w / s.w, h / s.h); const dw = s.w * k, dh = s.h * k;
    ctx.save(); round(ctx, x, y, w, h, r); ctx.clip();
    ctx.drawImage(el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    if (gray) {
      try { const d = ctx.getImageData(x, y, w, h); const a = d.data;
        for (let i = 0; i < a.length; i += 4) { const g = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = g; }
        ctx.putImageData(d, x, y); } catch (e) { /* 그대로 둠 */ }
    }
    ctx.restore();
  }

  // opts: { title, points[], photos[], name, addr, phone, line, kind(업종 이름), mood, purpose }
  function draw(o) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const memorial = o.purpose === 'memorial';
    const [bg, dark, acc, card] = PAL[memorial ? 'memorial' : (o.mood && PAL[o.mood] ? o.mood : 'shop')];
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = acc; ctx.fillRect(0, 0, W, 18);
    let y = 90;
    // 작은 꼬리표 (업종·행사 종류)
    if (o.kind) {
      ctx.font = `700 34px ${FONT}`; const tw = ctx.measureText(o.kind).width + 48;
      ctx.fillStyle = acc; round(ctx, 80, y, tw, 58, 29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(o.kind, 104, y + 30); y += 90;
    }
    // 큰 제목 (최대 2줄)
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = dark; ctx.font = `900 92px ${FONT}`;
    const tl = wrap(ctx, o.title || o.name || '', W - 160, 2);
    tl.forEach((l, i) => ctx.fillText(l, 80, y + 92 + i * 112)); y += 92 + (tl.length - 1) * 112 + 50;
    // 대표 사진
    const ph = (o.photos || []).filter(Boolean);
    const small = ph.slice(1, 4);
    const mainH = small.length ? 600 : 720;
    if (ph[0]) { photo(ctx, ph[0], 80, y, W - 160, mainH, 28, memorial); y += mainH + 24; }
    if (small.length) {
      const gap = 20, sw = (W - 160 - gap * (small.length - 1)) / small.length;
      small.forEach((el, i) => photo(ctx, el, 80 + i * (sw + gap), y, sw, 210, 20, memorial)); y += 210 + 34;
    }
    // 핵심 3가지
    const pts = (o.points || []).filter(Boolean).slice(0, 3);
    const footY = H - 300;
    if (pts.length) {
      const room = footY - y - 24; const rowH = Math.min(130, Math.floor(room / pts.length));
      pts.forEach((p, i) => {
        const cy = y + i * rowH;
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(120, cy + rowH / 2 - 6, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `900 38px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 120, cy + rowH / 2 - 4); ctx.textAlign = 'left';
        ctx.fillStyle = dark; ctx.font = `700 ${rowH < 100 ? 38 : 44}px ${FONT}`;
        const pl = wrap(ctx, p, W - 300, 2); const lh = rowH < 100 ? 44 : 52;
        const top = cy + rowH / 2 - 6 - ((pl.length - 1) * lh) / 2;
        pl.forEach((l, k) => ctx.fillText(l, 180, top + k * lh));
      });
      ctx.textBaseline = 'alphabetic';
    }
    // 아래 정보 상자 (있는 줄 수만큼 높이)
    const info = [o.addr, o.phone].filter(Boolean).join('  ·  ');
    const rows = 1 + (info ? 1 : 0) + (o.line ? 1 : 0); const boxH = 60 + rows * 60;
    const by = footY + (240 - boxH);
    ctx.fillStyle = card; round(ctx, 60, by, W - 120, boxH, 28); ctx.fill();
    ctx.strokeStyle = acc; ctx.lineWidth = 4; ctx.stroke();
    let ly = by + 78;
    ctx.fillStyle = dark; ctx.font = `900 54px ${FONT}`; ctx.fillText(wrap(ctx, o.name || '', W - 220, 1)[0] || '', 110, ly);
    if (info) { ly += 60; ctx.font = `500 36px ${FONT}`; ctx.fillStyle = '#444'; ctx.fillText(wrap(ctx, info, W - 220, 1)[0], 110, ly); }
    if (o.line) { ly += 58; ctx.fillStyle = acc; ctx.font = `700 36px ${FONT}`; ctx.fillText(wrap(ctx, o.line, W - 220, 1)[0], 110, ly); }
    ctx.fillStyle = '#999'; ctx.font = `500 22px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText('KDI SHORTS로 만들었어요', W - 70, H - 26); ctx.textAlign = 'left';
    return c;
  }

  // JPEG 한 장을 담은 A4 PDF (외부 라이브러리 없이)
  function pdf(canvas) {
    const b64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    const bin = atob(b64); const img = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
    const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
    const add = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
    const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
    const pw = 595.28, phh = 841.89; const content = `q ${pw} 0 0 ${phh} 0 0 cm /Im0 Do Q`;
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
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
  const png = (canvas) => new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
  // 대표 사진이 작으면 인쇄 때 흐릴 수 있음
  const smallPhoto = (el) => { if (!el) return false; const s = sizeOf(el); return Math.min(s.w, s.h) < 700; };
  window.KDIPoster = { draw, pdf, png, smallPhoto, W, H };
})();
