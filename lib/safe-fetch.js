// 사용자가 준 링크를 서버가 안전하게 읽기 (SSRF 막기)
// - http/https, 80·443 포트만 / 내부·사설 주소 차단(연결 순간에 다시 확인) / 이동 3번까지 / 8초 / 1.5MB까지
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

const MAX_BYTES = 1_500_000;
const TIMEOUT = 8000;

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return isPrivateIp(x.slice(7));
  return x === '::' || x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb') || x.startsWith('ff');
}
// 연결할 때 쓰는 주소 찾기: 사설 주소면 거절
export function safeLookup(host, opts, cb) {
  dns.lookup(host, { all: true }, (err, list) => {
    if (err) return cb(err);
    const ok = (list || []).filter((a) => !isPrivateIp(a.address));
    if (!ok.length || ok.length !== list.length) return cb(new Error('blocked-address'));
    if (opts && opts.all) return cb(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
}
export function checkUrl(raw) {
  let u; try { u = new URL(String(raw || '').trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  if (u.port && !['80', '443'].includes(u.port)) return null;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || net.isIP(h.replace(/^\[|\]$/g, '')) && isPrivateIp(h.replace(/^\[|\]$/g, ''))) return null;
  return u;
}
function once(u, headers) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(u, { method: 'GET', headers, lookup: safeLookup, timeout: TIMEOUT }, (res) => {
      const chunks = []; let n = 0;
      res.on('data', (c) => { n += c.length; if (n > MAX_BYTES) { req.destroy(); resolve({ res, body: Buffer.concat(chunks), cut: true }); } else chunks.push(c); });
      res.on('end', () => resolve({ res, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}
// 결과: { url, status, type, text }  (text는 글자로 바꾼 본문)
export async function safeFetch(raw) {
  let u = checkUrl(raw); if (!u) throw new Error('bad-url');
  const headers = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1 KDI-SHORTS-LinkReader',
    'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.5', 'Accept-Language': 'ko-KR,ko;q=0.9', 'Accept-Encoding': 'gzip, deflate, br' };
  for (let hop = 0; hop < 4; hop++) {
    const { res, body } = await once(u, headers);
    if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
      const next = checkUrl(new URL(res.headers.location, u).toString()); if (!next) throw new Error('bad-redirect');
      u = next; continue;
    }
    let buf = body; const enc = String(res.headers['content-encoding'] || '').toLowerCase();
    try { if (enc.includes('br')) buf = zlib.brotliDecompressSync(buf); else if (enc.includes('gzip')) buf = zlib.gunzipSync(buf); else if (enc.includes('deflate')) buf = zlib.inflateSync(buf); } catch { /* 잘린 압축은 읽을 수 있는 만큼 */ }
    const type = String(res.headers['content-type'] || '');
    let cs = (/charset=([\w-]+)/i.exec(type) || [])[1];
    if (!cs) cs = (/<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.slice(0, 3000).toString('latin1')) || [])[1];
    let text; try { text = new TextDecoder(cs && /euc-?kr|ks_c_5601|cp949/i.test(cs) ? 'euc-kr' : (cs || 'utf-8')).decode(buf); } catch { text = buf.toString('utf8'); }
    return { url: u.toString(), status: res.statusCode, type, text };
  }
  throw new Error('too-many-redirects');
}
