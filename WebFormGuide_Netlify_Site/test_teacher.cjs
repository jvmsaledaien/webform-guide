const { chromium } = require('playwright');
const { spawn } = require('child_process');
(async () => {
  const dir = '/tmp/wft_' + Date.now();
  const srv = spawn('node', ['dev-server.mjs'], { env: { ...process.env, PORT: '8896', LOCAL_DB_DIR: dir, AUTH_SECRET: 'z'.repeat(32), TEACHER_PASSWORD: 'tpass99' }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const B = 'http://localhost:8896';
  const call = async (m, p, body, tk) => { const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(tk ? { authorization: 'Bearer ' + tk } : {}) }, body: body ? JSON.stringify(body) : undefined }); return r.json(); };
  // seed students
  const cps = JSON.parse(require('fs').readFileSync('public/assets/data.js', 'utf8').replace(/^window\.WF_CP=/, '').split(';\nwindow.WF_STEPSRC')[0]);
  const names = [['Ana Cruz', 'BSIT 1-A', 1.0], ['Ben Reyes', 'BSIT 1-A', 0.6], ['Cora Dela Cruz', 'BSIT 1-B', 0.3], ['=cmd|evil', 'BSIT 1-B', 0.0]];
  for (const [i, [name, section, level]] of names.entries()) {
    const r = await call('POST', '/api/register', { username: 'stu' + i, name, section, password: 'pass1234' });
    const done = {}; for (let n = 1; n <= 8; n++) for (let j = 0; j < 3; j++) done['s' + n + '-' + j] = Math.random() < level;
    const pc = {}; cps.forEach((c, k) => { if (Math.random() < level) pc[c.id] = { checked: true, score: Math.round(c.qs.length * level), total: c.qs.length, answers: c.qs.map((q, qi) => qi % 2 && level < 1 ? (q.t === 'mc' ? (q.a + 1) % q.o.length : 'wrong') : (q.t === 'mc' ? q.a : q.a[0])) }; });
    await call('PUT', '/api/progress', { progress: { done, doneTotal: 24, cps: pc, tests: level > 0.5 ? { work: { pass: level === 1 ? 16 : 11, total: 16 }, '4': { pass: 1, total: 1 } } : {}, personal: { SHOP: 'Shop ' + i }, minutes: 20 + i * 15, labs: level >= 0.6 ? { work: '<!DOCTYPE html><html><body><h1>Hi from ' + name.replace(/</g, '') + '</h1><button onclick="alert(1)">x</button></body></html>', '5': '<p>step5 edit</p>' } : {} }, rev: 0 }, r.token);
    if (i === 0) await call('PUT', '/api/projects/proj000001', { name: 'Calculator', files: { 'index.html': '<h1 id=t>Calc</h1><script src="script.js"></script>', 'style.css': '', 'script.js': 'document.getElementById("t").textContent="Works"' } }, r.token);
  }
  const b = await chromium.launch(); let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
  try {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(B + '/teacher.html');
    await pg.fill('#tPass', 'nope'); await pg.click('#tForm button'); await pg.waitForFunction(() => document.getElementById('tMsg').textContent.length > 0);
    await pg.fill('#tPass', 'tpass99'); await pg.click('#tForm button'); await pg.waitForSelector('#tTable tbody tr');
    t((await pg.locator('#tTable tbody tr').count()) === 4, '4 rows');
    t((await pg.textContent('#tCards')).includes('4'), 'cards');
    await pg.screenshot({ path: 'shots_teacher_list.png' });
    await pg.fill('#tSearch', 'ben'); t((await pg.locator('#tTable tbody tr').count()) === 1, 'search');
    await pg.fill('#tSearch', ''); await pg.selectOption('#tSection', 'BSIT 1-B'); t((await pg.locator('#tTable tbody tr').count()) === 2, 'section filter'); await pg.selectOption('#tSection', '');
    await pg.click('#tTable th[data-k=overall]'); let first = await pg.locator('#tTable tbody tr').first().textContent(); t(first.includes('Ana'), 'sort desc by overall puts best first'); await pg.click('#tTable th[data-k=overall]'); first = await pg.locator('#tTable tbody tr').first().textContent(); t(first.includes('=cmd'), 'second click sorts ascending');
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#tCsv')]);
    const csv = require('fs').readFileSync(await dl.path(), 'utf8'); t(csv.includes("\"'=cmd|evil\""), 'csv injection neutralised'); t(csv.split('\r\n').length === 5, 'csv rows');
    await pg.waitForFunction(() => document.querySelectorAll('#tHard li').length > 0 && !/Not enough/.test(document.getElementById('tHard').textContent), null, { timeout: 8000 });
    t(true, 'hard questions computed'); console.log('HARD:', (await pg.textContent('#tHard')).slice(0, 160)); console.log('STUCK:', (await pg.textContent('#tStuck')).slice(0, 120));
    await pg.click('#tTable tbody tr[data-u=stu0]'); await pg.waitForSelector('#tDetail .cpgrid'); await pg.waitForTimeout(300);
    t((await pg.textContent('#tDetail')).includes('16 / 16'), 'detail shows 16/16');
    t((await pg.locator('#tDetail .qd.ok').count()) > 10, 'checkpoint squares');
    await pg.click('#tDetail [data-fv=run]').catch(() => {}); await pg.click('#tDetail .ftabs button[data-f="__run"]'); await pg.waitForTimeout(400);
    t((await pg.frameLocator('#tDetail iframe').locator('h1').textContent()).includes('Hi from Ana'), 'final code runs in sandbox');
    await pg.click('[data-proj=proj000001]'); await pg.waitForTimeout(300); await pg.click('#projBox .ftabs button[data-f="__run"]'); await pg.waitForTimeout(500);
    t((await pg.frameLocator('#projBox iframe').locator('#t').textContent()) === 'Works', 'saved project runs (multi-file inlined)');
    await pg.screenshot({ path: 'shots_teacher_detail.png', fullPage: false });
    pg.on('dialog', d => d.accept(d.type() === 'prompt' ? 'newpass99' : undefined));
    await pg.click('#dPw'); await pg.waitForFunction(() => /reset/i.test(document.getElementById('dMsg').textContent));
    t((await call('POST', '/api/login', { username: 'stu0', password: 'newpass99' })).token !== undefined, 'student can login with reset password');
    await pg.click('#dDel'); await pg.waitForFunction(() => document.getElementById('tDetail').hidden); await pg.waitForFunction(() => document.querySelectorAll('#tTable tbody tr').length === 3);
    t(true, 'delete works');
    // mobile
    const mb = await (await b.newContext({ viewport: { width: 390, height: 800 }, isMobile: true })).newPage(); await mb.goto(B + '/teacher.html'); await mb.fill('#tPass', 'tpass99'); await mb.click('#tForm button'); await mb.waitForSelector('#tTable tbody tr');
    const ov = await mb.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); t(ov <= 1, 'mobile teacher page no page-level sideways scroll (' + ov + ')');
    await mb.screenshot({ path: 'shots_teacher_mobile.png' });
    t(errs.length === 0, 'no js errors ' + errs.join('|'));
  } catch (e) { bad++; console.log('EXC', e.message.split('\n')[0]); }
  await b.close(); srv.kill(); console.log(bad ? 'FAILED ' + bad : 'TEACHER OK', '(' + ok + ' ok)');
})();
