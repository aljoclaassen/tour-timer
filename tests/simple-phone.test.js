// Walks the simple phone page in a real browser (Chromium) against a stand-in server that runs the real Api.gs and core.js.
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
  settings: () => ({ tourTimes: ['08:30', '09:30', '10:30', '11:30'], joinWindowMin: 15, autoSendTime: '17:00', reportEmail: '', adminCode: '123456', phoneKey: 'testkey1', salt: 'testsalt', tvTheme: look ? look.t : '', tvBright: look ? look.b : false, tvScheme: look && look.sc ? look.sc : '' }),
  guides: () => [['g1', 'Thandi', '2481'], ['g2', 'Pieter', '3702'], ['g3', 'Sam', '6043']].map(([id, name, code]) => ({ id, name, code, active: true })),
  opsForDays: (from, to) => ops.filter(o => o.day >= from && o.day <= to), opsSince: (day, since) => ops.filter(o => o.day === day && o.seq > since),
  uidsSince: () => Object.fromEntries(ops.map(o => [o.uid, true])), withLock: fn => fn(), promo: () => [], mediaVersion: () => '1', saveLook: (t, b, sc) => { look = { t, b, sc }; },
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
  const open = async (page = 'simple.html') => {
    reset();
    const context = await browser.newContext({ viewport: { width: 375, height: 800 }, timezoneId: 'Africa/Johannesburg', serviceWorkers: 'block' });
    const p = await context.newPage();
    await p.clock.install({ time: FIXED });
    await p.goto(`${base}/${page}?key=testkey1`);
    await p.waitForSelector('#phone .ph-head');
    return { context, p };
  };
  // Rarer controls sit under "More" (20 Dec 2026): open it before using them.
  const more = async p => { if (!(await p.evaluate(() => { const d = document.querySelector('.sp-more'); return d && d.open; }))) await p.click('.sp-more summary'); };
  // The time box sits in the Next tour card (22 Dec 2026): open it with Change time when a time is already set.
  const timeBox = async p => { if (!(await p.$('#sp-time'))) await p.click('#sp-timeedit'); };
  const wait = async (fn, what) => { for (let i = 0; i < 40; i++) { if (fn()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error('Timed out waiting for: ' + what); };
  const test = async (name, fn) => { try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };

  await test('the page opens with the three patterns, the guide names and Start now switched off', async () => {
    const { context, p } = await open();
    await p.waitForSelector('#sp-g-g1');
    assert.strictEqual(await p.locator('.sp-pats button').count(), 3);
    assert.strictEqual(await p.locator('.sp-name').count(), 3);
    assert.ok(await p.locator('#sp-start').isDisabled());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scrolling at 375 px');
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-375.png') });
    await context.close(); });

  await test('Every half hour shows 10:00 as the next tour, and the server keeps the pattern', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-half');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '10:00');
    await wait(() => ops.some(o => o.type === 'pattern' && o.pattern === 'half'), 'pattern saved on the server');
    await context.close(); });

  await test('Hourly shows 10:30 as the next tour', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-hourly');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '10:30');
    await context.close(); });

  await test('tapping a name takes the tour, Start now starts it with the guests, and the TV sees both', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-half'); await p.click('#sp-g-g1');
    await p.waitForFunction(() => document.getElementById('sp-who').textContent.includes('Thandi'));
    assert.ok(await p.locator('#sp-start').isEnabled());
    await wait(() => ops.some(o => o.type === 'claim' && o.slot === '10:00' && o.actor === 'g1'), 'claim saved');
    const tv1 = T.apiHandle({ action: 'tv' }, store); assert.strictEqual(tv1.tours[0].guideId, 'g1'); assert.strictEqual(tv1.tours[0].slot, '10:00');
    await p.fill('#sp-guests', '12'); await p.click('#sp-start');
    await wait(() => ops.some(o => o.type === 'start'), 'start saved');
    const t = state().tours[0]; assert.strictEqual(t.status, 'running'); assert.strictEqual(t.pub, 12);
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '10:30');
    await context.close(); });

  await test('changing the guide, then the time, updates the same tour', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-half'); await p.click('#sp-g-g1'); await p.click('#sp-g-g2');
    await p.waitForFunction(() => document.getElementById('sp-who').textContent.includes('Pieter'));
    await timeBox(p); await p.fill('#sp-time', '10:15'); await p.click('#sp-settime');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '10:15');
    await wait(() => ops.some(o => o.type === 'retime'), 'retime saved');
    const tours = state().tours; assert.strictEqual(tours.length, 1); assert.strictEqual(tours[0].slot, '10:15'); assert.strictEqual(tours[0].guideId, 'g2');
    await context.close(); });

  await test('Custom / busy: set 11:20, tap a name, and the TV status shows 11:20 with that guide', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-busy');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '--:--');
    await timeBox(p); await p.fill('#sp-time', '11:20'); await p.click('#sp-settime');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '11:20');
    await p.click('#sp-g-g3');
    await wait(() => ops.some(o => o.type === 'claim' && o.slot === '11:20'), 'custom claim saved');
    const st = T.tvStatus(state(), store.now()); assert.strictEqual(st.next, '11:20');
    assert.strictEqual(state().tours[0].guideId, 'g3');
    await context.close(); });

  await test('no signal: changes wait on the phone and arrive with their original times when signal returns', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await context.setOffline(true);
    await p.click('#sp-pat-half'); await p.click('#sp-g-g1');
    await p.waitForFunction(() => document.getElementById('sp-who').textContent.includes('Thandi'));
    await p.waitForTimeout(600);
    assert.strictEqual(ops.length, 0, 'nothing should have reached the server yet');
    assert.ok((await p.locator('.pill').textContent()).includes('No signal'));
    await context.setOffline(false);
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await wait(() => ops.length === 2, 'both changes synced');
    assert.deepStrictEqual(ops.map(o => o.type), ['pattern', 'claim']);
    await context.close(); });

  await test('a tour cannot be set later than 19:00: 19:30 is refused on the phone, 19:00 is accepted', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-busy'); await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '--:--');
    await timeBox(p); await p.fill('#sp-time', '19:30'); await p.click('#sp-settime');
    await p.waitForSelector('#toast:not([hidden])'); assert.ok((await p.locator('#toast').textContent()).includes('19:00'));
    assert.strictEqual(await p.locator('#sp-time-show').textContent(), '--:--');
    await timeBox(p); await p.fill('#sp-time', '19:00'); await p.click('#sp-settime');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent === '19:00');
    await context.close(); });

  await test('the TV shows the phone\'s pattern, the next time and the guide', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-half'); await p.click('#sp-g-g1');
    await wait(() => ops.some(o => o.type === 'claim'), 'claim saved');
    const tvc = await browser.newContext({ viewport: { width: 1280, height: 720 }, timezoneId: 'Africa/Johannesburg', serviceWorkers: 'block' });
    const tv = await tvc.newPage(); await tv.clock.install({ time: FIXED });
    await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => /10:00/.test((document.getElementById('tv-main') || { textContent: '' }).textContent) && /Thandi/.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    await tv.screenshot({ path: path.join(__dirname, 'tv-half-hourly.png') });
    await tvc.close(); await context.close(); });

  await test('the full phone page still opens as before', async () => {
    const { context, p } = await open('phone.html');
    await p.waitForSelector('text=Enter your guide code');
    assert.strictEqual(await p.locator('.sp-pats').count(), 0);
    await context.close(); });

  await test('Custom / busy: the TV banner tells guests to ask a guide and watch the timer', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-busy');
    await wait(() => ops.some(o => o.type === 'pattern' && o.pattern === 'busy'), 'busy saved');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED }); await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => document.getElementById('tv-ticker') && /moving quickly/.test((document.getElementById('tv-ticker') || { textContent: '' }).textContent));
    assert.ok(!/No more tours/.test(await tv.textContent('#tv-main')), 'TV says no more tours in busy mode');
    await tv.screenshot({ path: path.join(__dirname, 'tv-busy-banner.png') });
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-375.png'), fullPage: true });
    await context.close(); });
  await test('hourly with a tour moved to 10:45: the strip says times may change; at 11:00 with nothing off-pattern ahead it says hourly again', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-hourly'); await timeBox(p); await p.fill('#sp-time', '10:45'); await p.click('#sp-settime'); await p.click('#sp-g-g1');
    await wait(() => ops.some(o => o.type === 'claim' && o.slot === '10:45'), 'claim at 10:45');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED }); await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => document.getElementById('tv-ticker') && /short notice/.test((document.getElementById('tv-ticker') || { textContent: '' }).textContent));
    const tv2 = await context.newPage(); await tv2.setViewportSize({ width: 1280, height: 720 }); await tv2.clock.install({ time: FIXED });
    await tv2.goto(`${base}/tv.html?at=11:50`);
    await tv2.waitForFunction(() => document.getElementById('tv-ticker') && /every hour, on the half hour/.test((document.getElementById('tv-ticker') || { textContent: '' }).textContent));
    await context.close(); });
  await test('started by accident: Undo start brings the 10:30 tour back, the time can be set again, and Cancel frees it', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    p.on('dialog', d => d.accept());
    await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1'); await p.waitForSelector('#sp-start:not([disabled])');
    await p.fill('#sp-guests', '6'); await p.click('#sp-start'); await p.waitForSelector('#sp-unstart');
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-started.png'), fullPage: true });
    assert.ok((await p.textContent('.sp-last')).includes('Thandi'));
    await p.click('#sp-unstart'); await p.waitForSelector('#sp-start:not([disabled])');
    assert.strictEqual((await p.textContent('#sp-time-show')).trim(), '10:30');
    assert.ok((await p.textContent('#sp-who')).includes('Thandi'));
    await timeBox(p); await p.fill('#sp-time', '10:45'); await p.click('#sp-settime'); await p.waitForFunction(() => document.getElementById('sp-time-show').textContent.trim() === '10:45');
    await timeBox(p); await p.fill('#sp-time', '10:30'); await p.click('#sp-settime'); await p.waitForFunction(() => document.getElementById('sp-time-show').textContent.trim() === '10:30');
    await more(p); await p.click('#sp-cancel');
    await p.waitForFunction(() => !document.getElementById('sp-cancel'));
    assert.strictEqual(await p.locator('.sp-name[aria-pressed="true"]').count(), 0, 'a name is still selected');
    assert.ok((await p.textContent('#sp-who')).includes('Nobody yet'));
    await wait(() => ['unstart', 'retime', 'cancel'].every(k => ops.some(o => o.type === k)), 'undo, retime and cancel reached the server');
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-undo.png'), fullPage: true });
    await context.close(); });
  await test('forgot to start: "Start at this time" records 09:40, the TV counts the join time from it, and future times are refused', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1');
    await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1'); await p.waitForSelector('#sp-start:not([disabled])');
    await more(p); await p.fill('#sp-left', '10:05'); await more(p); await p.click('#sp-startat');
    await p.waitForSelector('text=has not happened yet');
    await p.fill('#sp-guests', '4');
    await more(p); await p.fill('#sp-left', '09:40'); await more(p); await p.click('#sp-startat');
    await p.waitForSelector('#sp-unstart');
    assert.ok((await p.textContent('.sp-last')).includes('09:40'));
    await wait(() => ops.some(o => o.type === 'start' && new Date(o.time).toTimeString().slice(0, 5) === '09:40'), 'start at 09:40 reached the server');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED }); await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => /left at\s*09:40[\s\S]*still join/i.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-startat.png'), fullPage: true });
    await context.close(); });
  await test('custom / busy with no time: step 1 asks for the time at the top, in the Next tour card, above the names', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-busy');
    await p.waitForSelector('#sp-time');
    const order = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return { time: y('#sp-time'), names: y('.sp-names'), inView: document.querySelector('#sp-time').getBoundingClientRect().bottom <= innerHeight }; });
    assert.ok(order.time < order.names && order.inView, JSON.stringify(order));
    assert.ok((await p.textContent('.sp-next')).includes('1. Set the tour time'));
    await p.screenshot({ path: path.join(__dirname, 'simple-phone-busy-settime.png') });
    await p.fill('#sp-time', '11:05'); await p.click('#sp-settime');
    await p.waitForFunction(() => document.getElementById('sp-time-show').textContent.trim() === '11:05' && !document.getElementById('sp-time'));
    await context.close(); });
  await test('tour full: after Start, tap Tour full; the TV stops the join countdown and says the tour is full', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-half');
    await p.click('#sp-g-g1'); await p.waitForSelector('#sp-start:not([disabled])'); await p.fill('#sp-guests', '9'); await p.click('#sp-start');
    await p.waitForSelector('#sp-full'); await p.click('#sp-full'); await p.waitForSelector('.sp-full');
    await wait(() => ops.some(o => o.type === 'full'), 'full reached the server');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED }); await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => document.getElementById('tv').dataset.s === 'full' && /is full/.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    assert.ok(!/still join/i.test(await tv.textContent('#tv-main')));
    await tv.screenshot({ path: path.join(__dirname, 'tv-tour-full.png') });
    await context.close(); });
  await test('end of the day: the TV asks guests to ask a guide until a guide taps No more tours today; Tours are running again undoes it', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-busy');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED }); await tv.goto(`${base}/tv.html`);
    await tv.waitForFunction(() => /ask a guide when the next tour/i.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    assert.ok(!/No more tours/.test(await tv.textContent('#tv-main')));
    p.on('dialog', d => d.accept());
    await more(p); await p.click('#sp-dayend'); await p.waitForSelector('#sp-dayend-off');
    await wait(() => ops.some(o => o.type === 'dayend' && o.on === true), 'dayend reached the server');
    await tv.reload(); await tv.waitForFunction(() => /No more tours today/.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    await p.click('#sp-dayend-off'); await wait(() => ops.some(o => o.type === 'dayend' && o.on === false), 'undo reached the server');
    await tv.reload(); await tv.waitForFunction(() => /ask a guide/i.test((document.getElementById('tv-main') || { textContent: '' }).textContent) && !/No more tours/.test((document.getElementById('tv-main') || { textContent: '' }).textContent));
    await context.close(); });
  await test('TV theme on the phone: only Sun disc and Forest and mustard; each is saved and the TV follows, Forest always dark, Sun disc always light', async () => {
    look = null;
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await more(p);
    assert.deepStrictEqual(await p.locator('.sp-look button').allTextContents(), ['Sun disc', 'Forest and mustard']);
    assert.ok(!/\bLight\b|\bDark\b|Bright/.test(await p.textContent('.sp-look')));
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED });
    for (const [sc, th] of [['forest', 'dark'], ['sun', 'light']]) {
      await more(p); await p.click(`#sp-scheme-${sc}`); await wait(() => look && look.sc === sc, sc + ' saved');
      await p.waitForFunction(k => document.getElementById('sp-scheme-' + k).getAttribute('aria-pressed') === 'true', sc);
      await tv.goto(`${base}/tv.html`); await tv.waitForFunction(([a, b]) => { const d = document.getElementById('tv').dataset; return d.scheme === a && d.tv === b; }, [sc, th]); }
    look = null; await context.close(); });
  await test('a removed theme or mode, saved or in an old link, falls back to one of the two', async () => {
    look = { t: 'dark', b: true, sc: 'earth' };
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1');
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED });
    for (const [q, sc, th, shot] of [['x=1', 'sun', 'light'], ['scheme=earth&theme=dark', 'sun', 'light'], ['theme=dark', 'sun', 'light'], ['scheme=forest&theme=light', 'forest', 'dark'], ['scheme=sun&at=10:20', 'sun', 'light', 1], ['scheme=forest&at=10:20', 'forest', 'dark', 1]]) {
      await tv.goto(`${base}/tv.html?${q}`); await tv.waitForSelector('#tv-main p'); await tv.waitForTimeout(600);
      assert.deepStrictEqual(await tv.evaluate(() => { const d = document.getElementById('tv').dataset; return [d.scheme, d.tv]; }), [sc, th], q);
      if (shot) await tv.screenshot({ path: path.join(__dirname, `tv-scheme-${sc}-${th}.png`) }); }
    look = null; await context.close(); });
  await test('guests are required: Start now with the box empty is refused and nothing is sent; 0 is accepted', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await p.click('#sp-pat-hourly'); await p.click('#sp-g-g1');
    await p.waitForSelector('#sp-start:not([disabled])'); const before = ops.filter(o => o.type === 'start').length;
    await p.click('#sp-start'); await p.waitForFunction(() => /number of guests first/.test(document.getElementById('toast').textContent));
    assert.strictEqual(await p.getAttribute('#sp-guests', 'aria-invalid'), 'true');
    await p.clock.runFor(16000); await p.waitForTimeout(300); assert.strictEqual(ops.filter(o => o.type === 'start').length, before);
    assert.ok(!(await p.textContent('#phone')).includes('optional'));
    await p.fill('#sp-guests', '0'); await p.click('#sp-start');
    await wait(() => ops.filter(o => o.type === 'start').length === before + 1 && ops.some(o => o.type === 'start' && o.pub === 0), 'start with 0 guests');
    await context.close(); });
  await test('the TV time is bold on every look, and there is no Bright button', async () => {
    const { context, p } = await open(); await p.waitForSelector('#sp-g-g1'); await more(p);
    assert.strictEqual(await p.locator('#sp-look-bright').count(), 0);
    const tv = await context.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.clock.install({ time: FIXED });
    for (const q of ['scheme=sun', 'scheme=forest']) { await tv.goto(`${base}/tv.html?${q}`); await tv.waitForSelector('#tv-main .t-xl');
      assert.strictEqual(await tv.evaluate(() => getComputedStyle(document.querySelector('#tv-main .t-xl')).fontWeight), '700', q); }
    await context.close(); });
  await browser.close(); server.close();
  console.log(`\n${passed} passed`);
}
main().catch(e => { console.error(e); process.exit(1); });
