const { chromium } = require('playwright');
const { spawn } = require('child_process');
(async () => {
  const dir = '/tmp/wfimp_' + Date.now();
  const srv = spawn('node', ['dev-server.mjs'], { env: { ...process.env, PORT: '8897', LOCAL_DB_DIR: dir, AUTH_SECRET: 'z'.repeat(32), TEACHER_PASSWORD: 'tpass99' }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 900));
  const URL = 'http://localhost:8897/';
  const b = await chromium.launch(); let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); return p; };
  try {
    const tp = await mk();
    await tp.goto(URL + 'teacher.html');
    await tp.fill('#tPass', 'tpass99'); await tp.click('#tLogin button[type=submit], #tLogin .btn');
    await tp.waitForSelector('#tApp:not([hidden])');
    await tp.click('#tImpBtn');
    const csv = 'Student ID,Last name,First name,Section\n2024-0001,Cruz,Ana,BSIT 1-A\n2024-0002,"Reyes, Jr.",Ben,BSIT 1-A\n0012345,Dela Cruz,Jo,\n2024-0001,Dup,Dup,X\n!!,Bad,Row,X\n';
    await tp.fill('#impSection', 'BSIT 1-B'); await tp.fill('#impText', csv); await tp.click('#impCheck');
    await tp.waitForSelector('.imp-table');
    const txt = await tp.textContent('#impOut');
    t(/5 rows read/.test(txt) && /3 ready/.test(txt) && /2 need a fix/.test(txt), 'check summary: ' + txt.slice(0, 120));
    t(/Reyes, Jr\.,? Ben|Reyes, Jr\., Ben/.test(txt), 'quoted comma name kept');
    t(/0012345/.test(txt), 'leading zeros kept');
    await tp.click('#impGo'); await tp.waitForFunction(() => /accounts created/.test(document.getElementById('impOut').textContent));
    t(/3 accounts created/.test(await tp.textContent('#impOut')), 'created 3');
    t(/Tell your students/.test(await tp.textContent('#impOut')), 'student instructions shown');
    await tp.waitForFunction(() => document.querySelectorAll('#tBody tr, .t-tablewrap tbody tr').length >= 3);
    t(/never logged in/.test(await tp.textContent('.t-cards')), 'never-logged-in card');
    // registration toggle
    t(await tp.isChecked('#tReg'), 'registration default on');
    await tp.uncheck('#tReg'); await tp.waitForTimeout(400);
    // student side
    const sp = await mk(); await sp.goto(URL); await sp.waitForSelector('#auth:not([hidden])');
    t(await sp.locator('#authTabs').isHidden(), 'register tab hidden when closed');
    t(/student ID/i.test(await sp.textContent('#idHint')), 'id hint visible');
    await sp.fill('#aUser', '2024-0001'); await sp.fill('#aPass', '2024-0001'); await sp.click('#authGo');
    await sp.waitForSelector('#appwrap:not([hidden])');
    t(await sp.locator('#pwBanner').isVisible(), 'banner shown for default password');
    t((await sp.textContent('#hello')) === 'Ana', 'imported name used');
    await sp.click('#pwBannerGo'); await sp.waitForSelector('#pane-me:not([hidden])');
    await sp.fill('#pwOld', '2024-0001'); await sp.fill('#pwNew', '2024-0001'); await sp.click('#btnPw');
    await sp.waitForFunction(() => /cannot be your student ID/.test(document.getElementById('pwMsg').textContent));
    t(await sp.locator('#pwBanner').isVisible(), 'banner stays after rejected change');
    await sp.fill('#pwNew', 'mySecret77'); await sp.click('#btnPw');
    await sp.waitForFunction(() => /changed/.test(document.getElementById('pwMsg').textContent));
    t(await sp.locator('#pwBanner').isHidden(), 'banner gone after change');
    // log in again: ID no longer works
    await sp.click('#btnLogout'); await sp.waitForSelector('#auth:not([hidden])');
    await sp.fill('#aUser', '2024-0001'); await sp.fill('#aPass', '2024-0001'); await sp.click('#authGo');
    await sp.waitForFunction(() => /not correct|wrong|incorrect|invalid/i.test(document.getElementById('authMsg').textContent));
    t(true, 'old ID password rejected');
    await sp.fill('#aPass', 'mySecret77'); await sp.click('#authGo'); await sp.waitForSelector('#appwrap:not([hidden])');
    t(await sp.locator('#pwBanner').isHidden(), 'no banner on later login');
    // another student with leading zeros, uppercase + spaces tolerated
    const s2 = await mk(); await s2.goto(URL); await s2.waitForSelector('#auth:not([hidden])');
    await s2.fill('#aUser', ' 0012345 '); await s2.fill('#aPass', '0012345'); await s2.click('#authGo'); await s2.waitForSelector('#appwrap:not([hidden])');
    t(true, 'leading-zero ID login');
    // teacher: reset to ID
    await tp.reload(); await tp.waitForSelector('#tApp:not([hidden])');
    await tp.waitForSelector('.t-tablewrap tbody tr');
    await tp.locator('.t-tablewrap tbody tr', { hasText: 'Cruz, Ana' }).first().click().catch(async () => { await tp.locator('.t-tablewrap tbody tr').first().click(); });
    await tp.waitForSelector('#dId');
    tp.once('dialog', d => d.accept()); await tp.click('#dId');
    await tp.waitForFunction(() => /Done/.test(document.getElementById('dMsg').textContent));
    const s3 = await mk(); await s3.goto(URL); await s3.waitForSelector('#auth:not([hidden])');
    await s3.fill('#aUser', '2024-0001'); await s3.fill('#aPass', '2024-0001'); await s3.click('#authGo'); await s3.waitForSelector('#appwrap:not([hidden])');
    t(await s3.locator('#pwBanner').isVisible(), 'reset-to-ID works, banner back');
    [tp, sp, s2, s3].forEach((p, i) => t(p.errs.length === 0, 'no page errors ' + i + ' ' + p.errs.join('|')));
  } catch (e) { bad++; console.log('EXC', e.message.slice(0, 400)); }
  console.log(bad ? 'FAILED ' + bad : 'IMPORT UI PASSED (' + ok + ' ok)');
  await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
})();
