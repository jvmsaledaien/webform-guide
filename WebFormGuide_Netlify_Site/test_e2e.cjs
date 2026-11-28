const { chromium } = require('playwright');
const { spawn } = require('child_process');
(async () => {
  const dir = '/tmp/wfe2e_' + Date.now();
  const srv = spawn('node', ['dev-server.mjs'], { env: { ...process.env, PORT: '8898', LOCAL_DB_DIR: dir, AUTH_SECRET: 'y'.repeat(32), TEACHER_PASSWORD: 'tpass99', CLASS_CODE: 'OPOL-2026' }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const URL = 'http://localhost:8898/';
  const b = await chromium.launch();
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); return p; };
  let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
  try {
    const pg = await mk();
    await pg.goto(URL); await pg.waitForSelector('#auth:not([hidden])');
    t(await pg.locator('#aCode').isHidden(), 'class code hidden on login tab');
    await pg.click('#authTabs [data-m=register]');
    t(await pg.locator('#aCode').isVisible(), 'class code shown on register tab');
    await pg.fill('#aName', 'Maria Santos'); await pg.fill('#aSection', 'BSIT 1-A'); await pg.fill('#aUser', 'maria'); await pg.fill('#aPass', 'maria123'); await pg.fill('#aCode', 'wrong');
    await pg.click('#authGo'); await pg.waitForFunction(() => /consent|privacy|agree/i.test(document.getElementById('authMsg').textContent));
    await pg.check('#aConsent'); await pg.click('#authGo');
    await pg.waitForFunction(() => /class code/i.test(document.getElementById('authMsg').textContent));
    await pg.fill('#aCode', 'opol-2026'); await pg.click('#authGo');
    await pg.waitForSelector('#appwrap:not([hidden])');
    t((await pg.textContent('#hello')) === 'Maria', 'hello name');
    // guide: tick a box, answer a checkpoint, run step 4 checks, change personal
    await pg.locator('#step1 .done input').first().check();
    const cp1 = pg.locator('#cp1'); await cp1.scrollIntoViewIfNeeded();
    const data = await pg.evaluate(() => window.WF_CP);
    for (let i = 0; i < data[0].qs.length; i++) { const q = data[0].qs[i]; const el = cp1.locator('.q').nth(i); if (q.t === 'mc') await el.locator('input[type=radio]').nth(q.a).check(); else await el.locator('input[type=text]').fill(q.a[0]); }
    await cp1.locator('.check').click();
    await pg.fill('#pShop', 'Mang Juan Store'); await pg.click('#pApply');
    const lab4 = pg.locator('.lab[data-src="4"]'); await lab4.scrollIntoViewIfNeeded(); await lab4.locator('.runtests').click();
    await pg.waitForFunction(() => /passed/.test(document.querySelector('.lab[data-src="4"] .tests-msg').textContent));
    await pg.waitForFunction(() => /Saved/.test(document.getElementById('syncpill').textContent), null, { timeout: 8000 });
    t(true, 'synced pill');
    // Code Lab
    await pg.click('#tabbar [data-tab=lab]');
    await pg.waitForSelector('#laProj option', { state: 'attached' });
    t((await pg.locator('#laProj option').count()) === 1, 'one starter project');
    // write code in script.js through CodeMirror
    await pg.click('.la-files [data-f="script.js"]');
    await pg.evaluate(() => { document.querySelectorAll('.la-cmwrap')[2].querySelector('.CodeMirror').CodeMirror.setValue('console.log("hello from lab", 2+3);\nconsole.error("oops");'); });
    await pg.click('#laRun');
    await pg.waitForSelector('.la-line.log', { state: 'attached' });
    await pg.click('.la-views [data-v=console]');
    const lines = await pg.locator('.la-line').allTextContents();
    t(lines.some(l => l.includes('hello from lab 5')) && lines.some(l => l.includes('oops')), 'console captured ' + JSON.stringify(lines));
    await pg.click('.la-views [data-v=preview]');
    const fr = pg.frameLocator('#laFrame'); await fr.locator('#btn').click();
    t((await fr.locator('#msg').textContent()).includes('clicked') === false, 'script replaced, no click handler (expected)');
    // keybar insert
    await pg.click('.la-views [data-v=code]'); await pg.click('.la-files [data-f="index.html"]');
    await pg.evaluate(() => { const cm = document.querySelectorAll('.la-cmwrap')[0].querySelector('.CodeMirror').CodeMirror; cm.setValue('<h1 id="t">Hi</h1>'); cm.setCursor({ line: 0, ch: 0 }); cm.focus(); });
    await pg.click('#laKeys button[data-k="<"]');
    t((await pg.evaluate(() => document.querySelectorAll('.la-cmwrap')[0].querySelector('.CodeMirror').CodeMirror.getValue())).startsWith('<<h1'), 'keybar inserts');
    // new project from template + open guide code in lab
    await pg.click('#laNew'); await pg.click('.tpl-btn[data-t=discount]');
    await pg.waitForFunction(() => document.querySelectorAll('#laProj option').length === 2);
    await pg.click('#tabbar [data-tab=guide]');
    await pg.locator('.lab[data-src="8"]:not(.preview):not(.work) .tolab').click();
    await pg.waitForFunction(() => document.querySelectorAll('#laProj option').length === 3);
    const files = await pg.evaluate(() => [0,1,2].map(i => document.querySelectorAll('.la-cmwrap')[i].querySelector('.CodeMirror').CodeMirror.getValue().length));
    t(files[0] > 1000 && files[1] > 500 && files[2] > 1500, 'step 8 code split into 3 files ' + files);
    await pg.waitForFunction(() => /Saved/.test(document.getElementById('laStatus').textContent), null, { timeout: 10000 });
    // reload -> everything is restored
    await pg.reload(); await pg.waitForSelector('#appwrap:not([hidden])');
    await pg.waitForFunction(() => /Saved/.test(document.getElementById('syncpill').textContent));
    t(await pg.locator('#step1 .done input').first().isChecked(), 'checkbox restored');
    t((await pg.inputValue('#pShop')) === 'Mang Juan Store', 'personal restored');
    t(/5 \/ 5|[0-9] \/ 5/.test(await pg.textContent('#cp1 .score')), 'checkpoint restored with score');
    // second device
    const pg2 = await mk(); await pg2.goto(URL); await pg2.waitForSelector('#auth:not([hidden])');
    await pg2.fill('#aUser', 'maria'); await pg2.fill('#aPass', 'maria123'); await pg2.click('#authGo'); await pg2.waitForSelector('#appwrap:not([hidden])');
    t((await pg2.inputValue('#pShop')) === 'Mang Juan Store', 'device 2 sees personal');
    t(await pg2.locator('#step1 .done input').first().isChecked(), 'device 2 sees checkbox');
    await pg2.click('#tabbar [data-tab=lab]'); await pg2.waitForFunction(() => document.querySelectorAll('#laProj option').length === 3);
    t(true, 'device 2 sees 3 projects');
    // open a project that is only in the cloud and check its files
    await pg2.selectOption('#laProj', { index: 1 }); await pg2.waitForTimeout(600);
    t((await pg2.evaluate(() => document.querySelectorAll('.la-cmwrap')[0].querySelector('.CodeMirror').CodeMirror.getValue().length)) > 100, 'device 2 loads cloud project');
    // Me tab
    await pg2.click('#tabbar [data-tab=me]'); t((await pg2.textContent('#meBox')).includes('Maria Santos'), 'me page');
    console.log('page errors:', pg.errs.concat(pg2.errs));
    t(pg.errs.length + pg2.errs.length === 0, 'no js errors');
  } catch (e) { bad++; console.log('EXCEPTION', e.message.split('\n')[0]); }
  await b.close(); srv.kill();
  console.log(bad ? 'FAILED ' + bad : 'E2E OK', '(' + ok + ' ok)');
})();
