/*
 * KDI SHORTS mood background music (no copyright issues: generated in the browser).
 * Works WITH the existing engine without changing it: we render one seamless loop per mood
 * into a WAV file and hand it to the engine as the "background music file".
 * Also trims a user's music file to start at a chosen second.
 * Exposed as window.KDIMusic. ASCII only.
 */
(function () {
  'use strict';
  const SR = 48000;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tone(oc, out, type, midi, t, dur, vol, att) {
    const o = oc.createOscillator(); o.type = type; o.frequency.value = hz(midi);
    const e = oc.createGain(); const a = att || 0.01;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol, t + a); e.gain.exponentialRampToValueAtTime(0.001, t + Math.max(a + 0.02, dur));
    o.connect(e).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let NOISE = null;
  function noise(oc) {
    if (NOISE && NOISE.sampleRate === oc.sampleRate) return NOISE;
    const b = oc.createBuffer(1, Math.floor(oc.sampleRate * 0.5), oc.sampleRate); const d = b.getChannelData(0);
    let x = 12345; for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    return (NOISE = b);
  }
  function hat(oc, out, t, vol, len) {
    const s = oc.createBufferSource(); s.buffer = noise(oc);
    const f = oc.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const e = oc.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + (len || 0.05));
    s.connect(f).connect(e).connect(out); s.start(t); s.stop(t + (len || 0.05) + 0.02);
  }
  function clap(oc, out, t, vol) {
    const s = oc.createBufferSource(); s.buffer = noise(oc);
    const f = oc.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
    const e = oc.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    s.connect(f).connect(e).connect(out); s.start(t); s.stop(t + 0.2);
  }
  function kick(oc, out, t, vol) {
    const o = oc.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const e = oc.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol, t + 0.005); e.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(e).connect(out); o.start(t); o.stop(t + 0.32);
  }
  function synthBgm(oc, total, out, mood) {
    if (mood === 'lively') { // lively (default): soft upbeat pop, 100 BPM - warm keys on syncopated hits, round bass, gentle drums, sparse melody
      const B = 0.6; // one beat
      const ch = [[60, 64, 67, 71], [55, 59, 62, 67], [57, 60, 64, 67], [53, 57, 60, 64]]; // Cmaj7 G Am7 Fmaj7
      const roots = [48, 43, 45, 41];
      const mel = [[76, 0, 74, 72, 0, 74, 76, 0], [74, 0, 71, 0, 72, 74, 0, 0], [72, 0, 76, 0, 79, 76, 74, 0], [72, 0, 69, 72, 0, 0, 0, 0]];
      const keys = (m, t, d, v) => { tone(oc, out, 'sine', m, t, d, v, 0.015); tone(oc, out, 'triangle', m + 12, t, d * 0.5, v * 0.18, 0.01); };
      for (let bar = 0, t0 = 0; t0 < total; bar++, t0 += B * 4) {
        const c = ch[bar % 4], r = roots[bar % 4], second = Math.floor(bar / 4) % 2 === 1;
        [[0, 1.2], [1.5, 0.9], [3, 0.8]].forEach(([at, d]) => { const t = t0 + at * B; if (t < total) c.forEach((m, i) => keys(m, t + i * 0.012, d * B * 1.6, 0.05)); });
        [[0, r], [1.5, r], [2, r + 7], [3.5, r + 12]].forEach(([at, m]) => { const t = t0 + at * B; if (t < total) { tone(oc, out, 'sine', m, t, B * 0.9, 0.2, 0.01); tone(oc, out, 'triangle', m, t, B * 0.35, 0.05, 0.005); } });
        for (let k = 0; k < 8; k++) { const t = t0 + k * B / 2 + (k % 2 ? 0.03 : 0); if (t >= total) break;
          if (k === 0 || k === 4) kick(oc, out, t, 0.16);
          if (k === 2 || k === 6) clap(oc, out, t, 0.07);
          hat(oc, out, t, k % 2 ? 0.012 : 0.02, 0.04); }
        if (second || bar % 2 === 1) mel[bar % 4].forEach((m, k) => { const t = t0 + k * B / 2; if (m && t < total) { tone(oc, out, 'sine', m, t, B * 0.8, 0.075, 0.02); tone(oc, out, 'sine', m + 12, t, B * 0.3, 0.012, 0.01); } });
      }
    } else if (mood === 'luxe') { // luxe: slow chord pad + clear bells
      const ch = [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], bar = 3.2;
      for (let t = 0, k = 0; t < total; t += bar, k++) {
        const c = ch[k % 4];
        c.forEach((m) => tone(oc, out, 'sine', m, t, bar * 1.15, 0.06, 0.8));
        tone(oc, out, 'sine', c[0] - 12, t, bar, 0.16, 0.3);
        [0, 0.8, 1.6, 2.4].forEach((d, i) => { if (t + d < total) tone(oc, out, 'sine', c[(i * 2 + k) % 4] + 24, t + d, 1.4, 0.045); });
      }
    } else if (mood === 'cute') { // cute: high xylophone, hopping rhythm
      const mel = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 81, 79, 76, 74], b = 0.3;
      const bass = [48, 43, 45, 41];
      for (let t = 0, k = 0; t < total; t += b, k++) {
        if (k % 8 !== 7) { tone(oc, out, 'sine', mel[k % 16], t, 0.28, 0.16); tone(oc, out, 'sine', mel[k % 16] + 12, t, 0.12, 0.03); }
        if (k % 4 === 0) tone(oc, out, 'triangle', bass[Math.floor(k / 8) % 4], t, 0.5, 0.18);
        if (k % 2 === 1) hat(oc, out, t, 0.03, 0.03);
      }
    } else if (mood === 'trendy') { // trendy: minor beat, kick-clap + low synth bass
      const ch = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], b = 0.25;
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(out);
      for (let t = 0, k = 0; t < total; t += b, k++) {
        const c = ch[Math.floor(k / 16) % 4];
        if (k % 4 === 0) kick(oc, out, t, 0.24);
        if (k % 8 === 4) clap(oc, out, t, 0.18);
        if (k % 2 === 1) hat(oc, out, t, 0.04);
        if (k % 4 === 0 || k % 8 === 3) tone(oc, lp, 'sawtooth', c[0] - 12, t, 0.22, 0.16);
        if (k % 16 === 2 || k % 16 === 10) c.forEach((m) => tone(oc, lp, 'square', m + 12, t, 0.16, 0.05));
      }
    } else if (mood === 'warm') { // warm: plucked guitar feel + soft bass
      const ch = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62]], b = 0.45;
      for (let t = 0, k = 0; t < total; t += b, k++) {
        const c = ch[Math.floor(k / 8) % 4];
        if (k % 4 === 0) c.forEach((m, i) => tone(oc, out, 'triangle', m + 12, t + i * 0.025, 1.4, 0.07));
        else tone(oc, out, 'triangle', c[2 + (k % 3)] + 12, t, 0.7, 0.08);
        if (k % 8 === 0) tone(oc, out, 'sine', c[0], t, b * 7, 0.18, 0.05);
        if (k % 2 === 1) hat(oc, out, t, 0.015, 0.08);
      }
    } else { // calm (default): soft piano-like arpeggio
      const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 55, 59, 64]];
      const beat = 0.5;
      for (let t = 0, k = 0; t < total; t += beat, k++) {
        const ch = chords[Math.floor(k / 8) % chords.length];
        const note = ch[k % 4] + (k % 8 >= 4 ? 12 : 0);
        const o = oc.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(note);
        const e = oc.createGain();
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.16, t + 0.02); e.gain.exponentialRampToValueAtTime(0.001, t + beat * 2.2);
        o.connect(e).connect(out); o.start(t); o.stop(t + beat * 2.4);
        if (k % 8 === 0) {
          const b = oc.createOscillator(); b.type = 'sine'; b.frequency.value = hz(ch[0] - 12);
          const be = oc.createGain();
          be.gain.setValueAtTime(0, t); be.gain.linearRampToValueAtTime(0.22, t + 0.05); be.gain.exponentialRampToValueAtTime(0.001, t + beat * 8);
          b.connect(be).connect(out); b.start(t); b.stop(t + beat * 8.2);
        }
      }
    }
  }


  // loop length (seconds) per mood; calm uses the engine's built-in piano (returns null)
  const LOOP_SEC = { lively: 19.2, luxe: 12.8, cute: 9.6, trendy: 16, warm: 14.4 };
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;

  function toWav(chs, sr) {
    const n = chs[0].length, nc = chs.length;
    const ab = new ArrayBuffer(44 + n * nc * 2), v = new DataView(ab);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * nc * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, nc, true); v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true);
    v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * nc * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const x = Math.max(-1, Math.min(1, chs[c][i])); v.setInt16(o, x * 32767, true); o += 2; }
    return ab;
  }

  const CACHE = new Map();
  async function makeLoop(mood) {
    const len = LOOP_SEC[mood], tail = 4;
    const oc = new OAC(2, Math.ceil((len + tail) * SR), SR);
    synthBgm(oc, len, oc.destination, mood);
    const raw = await oc.startRendering();
    const n = Math.round(len * SR);
    const chs = [new Float32Array(n), new Float32Array(n)];
    for (let c = 0; c < 2; c++) {
      const s = raw.getChannelData(c), d = chs[c];
      d.set(s.subarray(0, n));
      for (let i = n; i < s.length; i++) d[(i - n) % n] += s[i]; // fold the ringing tail onto the start: seamless loop
    }
    // even out loudness (drums otherwise make the music sound quiet), softly limit peaks
    let sum = 0;
    for (const d of chs) for (let i = 0; i < n; i++) sum += d[i] * d[i];
    const rms = Math.sqrt(sum / (2 * n));
    if (rms > 1e-5) { const g = 0.1 / rms; for (const d of chs) for (let i = 0; i < n; i++) d[i] = 0.5 * Math.tanh((d[i] * g) / 0.5); }
    return new File([toWav(chs, SR)], 'kdi-bgm-' + mood + '.wav', { type: 'audio/wav' });
  }
  // File for a mood, or null when the engine's own default (calm piano) should be used
  function moodFile(mood) {
    if (!LOOP_SEC[mood] || !OAC) return Promise.resolve(null);
    if (!CACHE.has(mood)) CACHE.set(mood, makeLoop(mood).catch(() => { CACHE.delete(mood); return null; }));
    return CACHE.get(mood);
  }

  // Start a user's music from `start` seconds (only when at least 10 s remain); otherwise the original file
  const TRIM = new Map();
  async function trim(file, start) {
    start = Math.max(0, Number(start) || 0);
    if (!file || !start) return file;
    const key = file.name + '|' + file.size + '|' + file.lastModified + '|' + start;
    if (TRIM.has(key)) return TRIM.get(key);
    const p = (async () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = new AC();
      let buf;
      try { buf = await ac.decodeAudioData(await file.arrayBuffer()); } finally { ac.close && ac.close(); }
      if (buf.duration - start < 10) return file;
      const from = Math.floor(start * buf.sampleRate);
      const chs = [];
      for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chs.push(buf.getChannelData(c).slice(from));
      return new File([toWav(chs, buf.sampleRate)], (file.name || 'music').replace(/\.[^.]+$/, '') + '-from' + start + 's.wav', { type: 'audio/wav' });
    })().catch(() => file);
    TRIM.set(key, p);
    return p;
  }

  // one beat (seconds) per mood, so scene cuts can land on the beat
  const BEAT = { calm: 0.5, lively: 0.6, luxe: 0.8, cute: 0.6, trendy: 0.5, warm: 0.9 };
  const beat = (mood) => BEAT[mood] || 0.5;
  window.KDIMusic = { moods: ['calm', 'lively', 'luxe', 'cute', 'trendy', 'warm'], moodFile, trim, beat };
})();
