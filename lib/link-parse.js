// 링크 본문에서 글자·정보 뽑기 (서버 전용, 테스트하기 쉽게 따로 둠)
export const ent = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
export const meta = (html, k) => { const m = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)`, 'i').exec(html) || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i').exec(html); return m ? ent(m[1]).trim() : ''; };
export function bodyText(html) {
  return ent(html.replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, 6000);
}
// 네이버 블로그는 안쪽 틀에 글이 있어 모바일 주소로 바꿔 읽음
export function naverMobile(u) {
  if (!/(^|\.)blog\.naver\.com$/.test(u.hostname) || u.hostname.startsWith('m.')) return u.toString();
  const q = u.searchParams; const id = q.get('blogId'); const no = q.get('logNo');
  if (id && no) return `https://m.blog.naver.com/${id}/${no}`;
  const m = /^\/([\w-]+)\/(\d+)/.exec(u.pathname); return m ? `https://m.blog.naver.com/${m[1]}/${m[2]}` : u.toString();
}
export const isYoutube = (u) => /(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname);

// 글자에서 찾기 (AI가 없을 때 쓰는 기본 방법)
export function regexFields(t) {
  const f = {};
  const d = /(20\d\d\s*[년.\-/]\s*)?\d{1,2}\s*[월.\-/]\s*\d{1,2}\s*일?\s*(\([월화수목금토일]\)|[월화수목금토일]요일)?/.exec(t); if (d) f.date = d[0].trim();
  const tm = /(오전|오후|낮|저녁|아침)\s*\d{1,2}\s*시(\s*\d{1,2}\s*분|\s*반)?|\b\d{1,2}:\d{2}\b/.exec(t); if (tm) f.time = tm[0].trim();
  const ph = /(0\d{1,2}[-.\s)]?\d{3,4}[-.\s]?\d{4}|1[5-9]\d{2}[-.\s]?\d{4})/.exec(t); if (ph) f.phone = ph[0].trim();
  for (const line of t.split('\n')) { const pl = /(?:[가-힣A-Za-z0-9&]+ ){0,2}[가-힣A-Za-z0-9&]*(웨딩홀|웨딩|컨벤션|예식장|장례식장|장례문화원|추모관|호텔|교회|성당|회관|센터)(?: ?\d+ ?(?:층|호실?|빈소))?(?: [가-힣A-Za-z]+홀)?/.exec(line); if (pl) { f.place = pl[0].trim(); break; } }
  const ad = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)[가-힣\s]{0,8}(시|군|구)\s[가-힣0-9\s\-]{2,30}(로|길|동|읍|면)\s?\d{0,5}(-\d+)?/.exec(t); if (ad) f.address = ad[0].replace(/\s+/g, ' ').trim();
  return f;
}
