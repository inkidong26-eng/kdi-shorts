// KDI SHORTS 올리기 전 자동 점검 (한 바퀴)
// 로그인 → 사진 2장 넣기 → 포스터(기본형·고급형·AI 글 채우기) → 매체 꾸러미 카톡 그림 → 영상 만들기
// 하나라도 실패하면 "❌"를 찍고 끝 코드 1 → 이때는 절대 올리지 않음
// 실행: scripts/smoke/run.sh  (로컬 서버·가짜 Gemini를 띄우고 이 파일을 돌림)
const { chromium } = require('playwright');
const path = require('path');
const U = process.env.SMOKE_URL || 'http://127.0.0.1:3100';
const FX = (f) => path.join(__dirname, 'fixtures', f);
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✅' : '❌'} ${name}${more ? ' — ' + more : ''}`); if (!cond) fails.push(name); };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'warning' && /그리지 못|not defined|TypeError|ReferenceError/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  try {
    await p.goto(U);
    await p.fill('input[type=email]', 'smoke' + Date.now() + '@test.kr'); await p.click('button:has-text("인증번호 받기")');
    await p.fill('input[aria-label="인증번호 6자리"]', '123456'); await p.click('button:has-text("로그인")'); await p.waitForURL(/join/);
    await p.fill('input[placeholder="예: 홍길동"]', '점검'); await p.fill('input[placeholder^="예: KD1203"]', 'KD77'); await p.click('label.chk.all'); await p.click('button:has-text("가입 완료")');
    await p.waitForURL((u) => !/join/.test(u.pathname)); await p.waitForTimeout(1200);
    const later = p.locator('button:has-text("나중에 할게요")'); if (await later.count()) await later.click();
    ok('로그인·가입', true);
    await p.click('.aBtn:has-text("사진으로 시작")'); await p.waitForURL(/store/); await p.waitForTimeout(800);
    await p.click('.indG:has-text("교육")'); await p.waitForTimeout(300);
    if (!(await p.isVisible('.gemBody').catch(() => false))) await p.click('button.gemHead').catch(() => {});
    await p.waitForTimeout(400);
    const gt = (await p.textContent('.gemBody').catch(() => '')) || ''; ok('업종 고르면 Gemini 칸 바뀜', /교육|학원/.test(gt), (gt.match(/①[^②]{0,30}/) || [''])[0]);
    await p.locator('input[type=file][accept^="image"]').first().setInputFiles([FX('photo1.jpg'), FX('product.jpg')]); await p.waitForTimeout(2500);
    await p.locator('input[type=text]').first().fill('점검학원'); await p.click('a.btn.main'); await p.waitForURL(/lab/); await p.waitForTimeout(4000);
    ok('만들기 화면 열림', await p.isVisible('#make'));
    await p.evaluate(() => document.getElementById('posterGo').click()); await p.waitForTimeout(3500);
    const src1 = await p.getAttribute('#posterImg', 'src'); ok('포스터 그림', !!src1 && src1.length > 5000, await p.textContent('#posterMsg').catch(() => ''));
    await p.evaluate(() => { document.getElementById('posterMore').open = true; document.querySelector('#pTpl .pill[data-v="basic"]').click(); }); await p.waitForTimeout(1500);
    ok('기본형 포스터', (await p.getAttribute('#posterImg', 'src')) !== src1);
    await p.evaluate(() => document.querySelector('#pTpl .pill[data-v="premium"]').click()); await p.waitForTimeout(1500);
    ok('사진 고르기 2장', (await p.locator('#pPhotos .pThumb').count()) === 2);
    await p.evaluate(() => document.getElementById('ptAi').click()); await p.waitForTimeout(4000);
    const p1 = await p.evaluate(() => (JSON.parse(localStorage.getItem('kdi-poster-pt') || '{}').p1) || '');
    ok('AI 글 채우기(자랑거리)', !!p1, await p.textContent('#ptMsg').catch(() => ''));
    const shot = async (n) => { if (!process.env.SHOT) return; const d = await p.getAttribute('#posterImg', 'src'); require('fs').writeFileSync(`/tmp/deco-${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
    const s0 = await p.getAttribute('#posterImg', 'src');
    await p.evaluate(() => { document.querySelector('#pStk .pill[data-v="오늘만"]').click(); }); await p.waitForTimeout(1200);
    const s1 = await p.getAttribute('#posterImg', 'src'); await shot('stk');
    await p.evaluate(() => { document.querySelector('#pTheme .pill[data-v="pink"]').click(); }); await p.waitForTimeout(1200);
    const s2 = await p.getAttribute('#posterImg', 'src');
    await p.evaluate(() => { document.querySelector('#pSize .pill[data-v="square"]').click(); }); await p.waitForTimeout(1200);
    const s3 = await p.getAttribute('#posterImg', 'src'); await shot('sq');
    const dk = await p.evaluate(() => JSON.parse(localStorage.getItem('kdi-poster-deco') || '{}').stk);
    ok('꾸미기: 딱지·색·크기', s1 !== s0 && s2 !== s1 && s3 !== s2 && dk === '오늘만');
    await p.locator('#logo').setInputFiles(FX('product.jpg')); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelector('#pLogoPos .pill[data-v="bl"]').click(); }); await p.waitForTimeout(1200);
    const s4 = await p.getAttribute('#posterImg', 'src'); await shot('logo');
    await p.evaluate(() => { document.querySelector('#pTpl .pill[data-v="basic"]').click(); }); await p.waitForTimeout(1200); await shot('basic');
    await p.evaluate(() => { document.querySelector('#pTpl .pill[data-v="premium"]').click(); }); await p.waitForTimeout(1000);
    const lgv = await p.evaluate(() => [getComputedStyle(document.getElementById('pLogoMore')).display, !!document.querySelector('#pLogoPos .pill.on'), (document.querySelector('#pLogoPos .pill.on')||{}).dataset?.v]);
    ok('꾸미기: 로고 자리', s4 !== s3 && lgv[0] === 'flex' && lgv[2] === 'bl', JSON.stringify(lgv) + ' ' + (s4 !== s3));
    await p.evaluate(() => document.querySelector('#kitCard [data-ch="kakao"]').click()); await p.waitForTimeout(2500);
    ok('매체 꾸러미 카톡 그림', ((await p.getAttribute('#kitImg', 'src')) || '').length > 5000);
    if (process.env.SHOT) { const d = await p.getAttribute('#kitImg', 'src'); require('fs').writeFileSync('/tmp/deco-kakao.jpg', Buffer.from(d.split(',')[1], 'base64')); }
    ok('글 바로 보내기 버튼', await p.locator('#kitSend').count() === 1);
    await p.click('#make');
    let made = false; for (let i = 0; i < 90; i++) { await p.waitForTimeout(2000); if (await p.isVisible('#out')) { made = true; break; } }
    ok('영상 만들기', made);
  } catch (e) { ok('흐름 진행', false, e.message.split('\n')[0]); }
  ok('화면 오류 없음', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails.length ? `\n❌ 점검 실패 ${fails.length}개 — 올리지 마세요` : '\n✅ 모두 통과 — 올려도 돼요');
  process.exit(fails.length ? 1 : 0);
})();
