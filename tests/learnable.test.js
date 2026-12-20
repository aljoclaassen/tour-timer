// Learnability checks for the simple phone (20 Dec 2026 audit). Walks the simple phone page in a real browser (Chromium) against a stand-in server that runs the real Api.gs and core.js.
// Needs Playwright:  NODE_PATH=/opt/npm-tools/node_modules node tests/simple-phone.test.js
// The clock is fixed at 09:50 on 18 December 2026 (Johannesburg). Sample guides only.
process.env.TZ = 'Africa/Johannesburg';
const fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), assert = require('assert');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const FIXED = new Date('2026-12-18T09:50:00+02:00').getTime(), BOOT = Date.now();
const code = fs.readFileSync(path.join(root, 'assets/core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'platform/apps-script/Api.gs'), 'utf8')
  + '\n;this.t = { CONFIG, apiHandle, buildState, tvStatus, simpleView, dayTimes, dayKey, at, fmtTime };';
const ctx = vm.createContext({ console }); vm.runInContext(code, ctx); const T = ctx.t;

let ops, seq, look = null;
const reset = () => { ops = []; seq = 1; };
const store = {
  now: () => FIXED + (Date.now() - BOOT),
  settings: () => ({ tourTimes: ['08:30', '09:30', '10:30', '11:30'], joinWindowMin: 15, autoSendTime: '17:00', reportEmail: '', adminCode: '123456', phoneKey: 'testkey1', salt: 'testsalt', tvTheme: look ? look.t : '', tvBright: look ? look.b : false }),
  guides: () => [['g1', 'Thandi', '2481'], ['g2', 'Pieter', '3702'], ['g3', 'Sam', '6043'], ['g4', 'Nomvula', '1111'], ['g5', 'Jean-Pierre', '2222'], ['g6', 'Lee', '3333'], ['g7', 'Annemarie', '4444'], ['g8', 'Sipho', '5555']].map(([id, name, code]) => ({ id, name, code, active: true })),
  opsForDays: (from, to) => ops.filter(o => o.day >= from && o.day <= to), opsSince: (day, since) => ops.filter(o => o.day === day && o.seq > since),
  uidsSince: () => Object.fromEntries(ops.map(o => [o.uid, true])), withLock: fn => fn(), promo: () => [], mediaVersion: () => '1', saveLook: (t, b) => { look = { t, b }; },
  append: list => list.forEach(o => ops.push(Object.assign({}, o, { seq: seq++ }))),
};
const state = () => T.buildState(ops, store.settings());
const today = '2026-12-18';

const server = http.createServer((req, res) => {
  if (req.method === 'POST') { let b = ''; req.on('data', d => b += d); req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(T.apiHandle(JSON.parse(b), store))); }); return; }
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  let body = fs.readFileSync(f);
  if (f.endsWith('config.js')) body = Buffer.concat([body, Buffer.from("\nCONFIG.apiUrl = '/api';\n")]);
  res.setHeader('content-type', { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'text/plain'); res.end(body);
});


let passed = 0;
async function main() {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async (w = 360, h = 640) => {
    reset();
    const context = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Africa/Johannesburg', serviceWorkers: 'block', hasTouch: true, isMobile: true });
    const p = await context.newPage(); await p.clock.install({ time: FIXED });
    await p.goto(`${base}/simple.html?key=testkey1`); await p.waitForSelector('#sp-g-g1'); return { context, p };
  };
  const test = async (name, fn) => { try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
  const inView = (p, sel) => p.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }, sel);

  await test('first open with no tour times chosen: the page asks for them first', async () => {
    const { context, p } = await open();
    assert.ok((await p.textContent('.sp-first')).includes("choose today's tour times"));
    await p.click('#sp-pat-hourly'); await p.waitForFunction(() => !document.querySelector('.sp-first'));
    await context.close(); });
  for (const [w, h] of [[360, 640], [375, 667], [393, 852]]) {
    await test(`${w}x${h}, 8 guides: Start now is on screen without scrolling, before and after tapping a name`, async () => {
      const { context, p } = await open(w, h);
      await p.click('#sp-pat-hourly'); assert.ok(await inView(p, '#sp-start'));
      await p.click('#sp-g-g8'); await p.waitForSelector('#sp-start:not([disabled])'); assert.ok(await inView(p, '#sp-start'));
      assert.ok((await p.textContent('#sp-start')).includes('Sipho'));
      if (w === 360) await p.screenshot({ path: path.join(__dirname, 'simple-phone-learnable-360.png') });
      await context.close(); });
  }
  await test('every control is at least 44 pixels tall, with More open', async () => {
    const { context, p } = await open();
    await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1'); await p.click('.sp-more summary');
    const small = await p.evaluate(() => [...document.querySelectorAll('#phone button, #phone input, #phone summary')].filter(e => e.offsetParent)
      .map(e => ({ id: e.id || e.tagName, h: Math.round(e.getBoundingClientRect().height) })).filter(x => x.h < 44));
    assert.deepStrictEqual(small, []);
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-learnable-more.png'), fullPage: true });
    await context.close(); });
  await test('labels are at least 15 pixels', async () => {
    const { context, p } = await open(); await p.click('#sp-pat-hourly');
    const small = await p.evaluate(() => [...document.querySelectorAll('.sp-lbl, .sp-steps, .sp-meta, #sp-who')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 15).map(e => e.textContent.trim().slice(0, 30)));
    assert.deepStrictEqual(small, []);
    await context.close(); });
  await test('a typed time survives tapping away and the 30-second redraw', async () => {
    const { context, p } = await open(); await p.click('#sp-pat-hourly'); await p.click('.sp-more summary');
    await p.fill('#sp-time', '11:15'); await p.locator('#sp-time-show').click();
    await p.clock.runFor(31000); await p.waitForTimeout(300);
    assert.strictEqual(await p.inputValue('#sp-time'), '11:15');
    await context.close(); });
  await test('changing the guide says who had it and how to change it back', async () => {
    const { context, p } = await open(); await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1');
    await p.waitForSelector('#sp-start:not([disabled])'); await p.click('#sp-g-g2');
    await p.waitForFunction(() => /now Pieter's \(was Thandi\)\. Tap Thandi to change it back/.test(document.getElementById('toast').textContent));
    await context.close(); });
  await test('after tapping a name, the selection stays on that name (keyboard and screen readers keep their place)', async () => {
    const { context, p } = await open(); await p.click('#sp-pat-hourly');
    await p.focus('#sp-g-g3'); await p.keyboard.press('Enter'); await p.waitForSelector('#sp-start:not([disabled])');
    assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'sp-g-g3');
    await context.close(); });
  await test('step 1 shows a tick once a name is tapped', async () => {
    const { context, p } = await open(); await p.click('#sp-pat-hourly');
    assert.strictEqual(await p.locator('.sp-steps li.done').count(), 0);
    await p.click('#sp-g-g1'); await p.waitForSelector('.sp-steps li.done');
    await context.close(); });
  await test('the page can be added to the home screen (manifest and icons load)', async () => {
    const { context, p } = await open();
    const m = await p.evaluate(async () => { const href = document.querySelector('link[rel=manifest]').href; const j = await (await fetch(href)).json();
      const ok = await Promise.all(j.icons.map(async i => (await fetch(new URL(i.src, href))).ok)); return { start: j.start_url, display: j.display, ok }; });
    assert.strictEqual(m.start, 'simple.html'); assert.strictEqual(m.display, 'standalone'); assert.ok(m.ok.every(Boolean));
    await context.close(); });

  await browser.close(); server.close();
  console.log(`\n${passed} passed`);
}
main().catch(e => { console.error(e); process.exit(1); });
