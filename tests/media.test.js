// Guide photos, TV messages and slides: the server rules (Api.gs) and the admin page and TV in a real browser (Chromium).
// Needs Playwright:  NODE_PATH=/opt/npm-tools/node_modules node tests/media.test.js
// Sample guides and a stand-in Sheet only. The admin code below exists only in this test.
process.env.TZ = 'Africa/Johannesburg';
const fs = require('fs'), path = require('path'), http = require('http'), vm = require('vm'), assert = require('assert');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const FIXED = new Date('2026-12-18T09:50:00+02:00').getTime(), BOOT = Date.now();
const code = fs.readFileSync(path.join(root, 'assets/core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'platform/apps-script/Api.gs'), 'utf8')
  + '\n;this.t = { CONFIG, apiHandle };';
const ctx = vm.createContext({ console }); vm.runInContext(code, ctx); const T = ctx.t;
const today = '2026-12-18';
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/8AAEQgAAQABAwEiAAIRAQMRAf/EABQAAQAAAAAAAAAAAAAAAAAAAAr/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AB//Z';

// A stand-in for the Sheet: same methods as sheetStore() in Code.gs, kept in memory.
let ops, seq, items, photos, version, mediaCalls, nextRow, tokens, flags = { showMedia: true, showPhotos: true };
const reset = () => { flags = { showMedia: true, showPhotos: true }; ops = []; seq = 1; items = []; photos = {}; version = 1; mediaCalls = 0; nextRow = 2; tokens = new Set(); };
const guideList = [['g1', 'Thandi'], ['g2', 'Pieter'], ['g3', 'Sam']].map(([id, name]) => ({ id, name, code: '0000', active: true }));
const store = {
  now: () => FIXED + (Date.now() - BOOT),
  settings: () => ({ tourTimes: ['08:30', '09:30', '10:30'], joinWindowMin: 15, autoSendTime: '17:00', reportEmail: 'tours@example.org', adminCode: '123456', phoneKey: 'testkey1', salt: 'testsalt', ...flags }),
  saveSettings: n => { flags = { showMedia: n.showMedia, showPhotos: n.showPhotos }; },
  guides: () => guideList,
  opsForDays: (from, to) => ops.filter(o => o.day >= from && o.day <= to), opsSince: (day, since) => ops.filter(o => o.day === day && o.seq > since),
  uidsSince: () => ({}), withLock: fn => fn(), append: list => list.forEach(o => ops.push(Object.assign({}, o, { seq: seq++ }))),
  newToken: () => 'tok' + Math.random().toString(36).slice(2), tokenPut: t => tokens.add(t), tokenRole: t => tokens.has(t) ? 'admin' : '', canVideo: () => false,
  promo: day => items.filter(x => x.show && x.message && !x.img && (!x.from || x.from <= day) && (!x.until || x.until >= day)).sort((a, b) => a.order - b.order).map(x => ({ text: x.message, replace: !!x.replace })),
  mediaVersion: () => String(version),
  media: day => { mediaCalls++; return { slides: items.filter(x => x.show && x.img).map(x => ({ id: x.row, caption: x.message, img: x.img })), photos: Object.assign({}, photos) }; },
  mediaAdmin: () => ({ items: items.map(x => Object.assign({}, x)), guides: guideList.map(g => ({ id: g.id, name: g.name, active: true, img: photos[g.id] || '' })) }),
  promoSave(it) { const row = it.row || nextRow++; const old = items.find(x => x.row === row);
    const rec = { row, message: it.message, show: it.show, from: it.from, until: it.until, order: it.order, replace: !!it.replace, img: it.img !== undefined ? it.img : (old ? old.img : '') };
    if (old) Object.assign(old, rec); else items.push(rec); version++; },
  promoDelete(row) { items = items.filter(x => x.row !== row); version++; },
  photoSave(id, img) { if (img) photos[id] = img; else delete photos[id]; version++; },
};
const api = (req) => T.apiHandle(req, store);
const adminTok = () => api({ action: 'admin', op: 'signin', code: '123456' }).token;
const addOps = (pattern) => {
  store.append([{ uid: 'p1', type: 'pattern', ts: store.now(), actor: 'admin', day: today, date: today, pattern },
    { uid: 'c1', type: 'claim', ts: store.now(), actor: 'g1', day: today, tourId: 't1', date: today, slot: pattern === 'hourly' ? '10:30' : '10:00' }]);
};

const server = http.createServer((req, res) => {
  if (req.method === 'POST') { let b = ''; req.on('data', d => b += d); req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(api(JSON.parse(b)))); }); return; }
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  let body = fs.readFileSync(f);
  if (f.endsWith('config.js')) body = Buffer.concat([body, Buffer.from("\nCONFIG.apiUrl = '/api'; CONFIG.tvVideos = [];\n")]);
  res.setHeader('content-type', { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'text/plain'); res.end(body);
});

let passed = 0;
// The strip takes turns every 8 seconds: step the page's clock through a full round and list what it showed, in order, without repeats.
const strip = async p => { const seen = []; for (let i = 0; i < 8; i++) { const t = (await p.textContent('#tv-ticker')).trim(); if (seen[seen.length - 1] !== t) seen.push(t); await p.clock.runFor(8000); } return seen; };
const ALWAYS = 'Please stay on the paths and follow your guide';
const after = (list, a, b) => list.some((x, i) => x === a && list[(i + 1) % list.length] === b);
const test = async (name, fn) => { try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };

async function main() {
  // ---- server rules ----
  reset();
  await test('admin calls without a signed-in token are refused', async () => {
    assert.strictEqual(api({ action: 'admin', op: 'promoSave', item: { message: 'Hello' } }).ok, false);
    assert.strictEqual(api({ action: 'admin', op: 'photoSave', guideId: 'g1', img: JPEG }).ok, false);
    assert.deepStrictEqual(photos, {}); assert.strictEqual(items.length, 0); });
  await test('a message is saved, appears in the TV strip, and the media stamp changes', async () => {
    const token = adminTok(), v0 = api({ action: 'tv' }).mediaV;
    const r = api({ action: 'admin', token, op: 'promoSave', item: { message: 'Visit the BOA Cafe', show: true, from: '', until: '', order: 1 } });
    assert.ok(r.ok, r.error); assert.deepStrictEqual(JSON.parse(JSON.stringify(api({ action: 'tv' }).promo)), [{ text: 'Visit the BOA Cafe', replace: false }]); assert.notStrictEqual(api({ action: 'tv' }).mediaV, v0); });
  await test('bad input is refused with a plain reason', async () => {
    const token = adminTok(), save = item => api({ action: 'admin', token, op: 'promoSave', item });
    assert.ok(/message/i.test(save({ message: '', show: true }).error));
    assert.ok(/120/.test(save({ message: 'x'.repeat(121), show: true }).error));
    assert.ok(/order/i.test(save({ message: 'ok', order: 0 }).error));
    assert.ok(/until/i.test(save({ message: 'ok', from: '2026-12-20', until: '2026-12-19', order: 5 }).error));
    assert.ok(/picture/i.test(save({ message: 'ok', img: 'javascript:alert(1)', order: 5 }).error));
    assert.ok(/too large/i.test(save({ message: 'ok', img: 'data:image/jpeg;base64,' + 'A'.repeat(49000), order: 5 }).error));
    assert.ok(/no longer exists/.test(save({ message: 'ok', row: 999, order: 5 }).error));
    assert.ok(/not in the Guides/.test(api({ action: 'admin', token, op: 'photoSave', guideId: 'nobody', img: JPEG }).error)); });
  await test('a guide photo is saved, served to the TV, and removed again', async () => {
    const token = adminTok();
    assert.ok(api({ action: 'admin', token, op: 'photoSave', guideId: 'g1', img: JPEG }).ok);
    assert.strictEqual(api({ action: 'media' }).photos.g1, JPEG);
    assert.ok(api({ action: 'admin', token, op: 'photoSave', guideId: 'g1', img: '' }).ok);
    assert.strictEqual(api({ action: 'media' }).photos.g1, undefined); });
  await test('every change is written to the change log, and the TV answer carries no picture', async () => {
    assert.ok(ops.some(o => /Added TV message/.test(o.detail)) && ops.some(o => /photo for Thandi/.test(o.detail)));
    assert.ok(JSON.stringify(api({ action: 'tv' })).length < 3000); });

  // ---- browser ----
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const png = path.join(root, 'assets/img/logo-black-text.png');
  const newPage = async (w = 375, h = 800) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Africa/Johannesburg', serviceWorkers: 'block' });
    const p = await context.newPage(); await p.clock.install({ time: FIXED }); return { context, p };
  };
  const adminOpen = async () => {
    const { context, p } = await newPage();
    await p.goto(`${base}/admin.html`); await p.fill('#ad-code', '123456'); await p.click('button:has-text("Open admin")');
    await p.waitForSelector('text=Guide photos'); return { context, p };
  };

  reset();
  await test('admin: add a photo for a guide; it is shrunk to a small JPEG and kept', async () => {
    const { context, p } = await adminOpen();
    await p.setInputFiles('#ph-g1', png);
    await p.waitForSelector('#crop-c');   // the crop window opens; drag and zoom, then save
    const box = await p.locator('#crop-c').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 10, { steps: 5 }); await p.mouse.up();
    await p.locator('#crop-z').fill('2');
    await p.screenshot({ path: path.join(__dirname, 'admin-crop-375.png') });
    await p.click('#crop-ok');
    await p.waitForSelector('img.ad-circle'); 
    assert.strictEqual(await p.locator('#crop-c').count(), 0, 'crop window closed');
    assert.ok(/^data:image\/jpeg;base64,/.test(photos.g1), 'a JPEG was stored');
    assert.ok(photos.g1.length <= 48000, 'photo size ' + photos.g1.length);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scrolling at 375 px');
    await p.screenshot({ path: path.join(__dirname, 'admin-media-375.png'), fullPage: true });
    await context.close(); });
  await test('admin: add a message, add a slide with a picture, change one, delete one', async () => {
    const { context, p } = await adminOpen();
    await p.click('button:has-text("Add a message or picture")');
    await p.fill('#m-msg', 'Try the BOA Cafe today'); await p.click('form[data-form="mediaitem"] button.primary');
    await p.waitForSelector('text=Try the BOA Cafe today'); assert.strictEqual(items.length, 1); assert.ok(!items[0].img);
    await p.click('button:has-text("Add a message or picture")');
    await p.fill('#m-msg', 'Meet our cheetahs'); await p.setInputFiles('#m-img', png); await p.waitForSelector('img.ad-preview');
    await p.click('form[data-form="mediaitem"] button.primary'); await p.waitForSelector('text=Meet our cheetahs');
    assert.strictEqual(items.length, 2); assert.ok(/^data:image\/jpeg/.test(items[1].img) && items[1].img.length <= 48000);
    await p.click('button[data-act="mediaedit"][data-row="2"]'); await p.fill('#m-msg', 'Try the BOA Cafe, open until 16:00');
    await p.click('form[data-form="mediaitem"] button.primary'); await p.waitForSelector('text=open until 16:00');
    assert.strictEqual(items[0].message, 'Try the BOA Cafe, open until 16:00');
    p.once('dialog', d => d.accept()); await p.click('button[data-act="mediadel"][data-row="3"]');
    await p.waitForFunction(() => !document.body.textContent.includes('Meet our cheetahs')); assert.strictEqual(items.length, 1);
    await p.screenshot({ path: path.join(__dirname, 'admin-media-list-375.png'), fullPage: true });
    await context.close(); });

  const tvOpen = async (at, w = 1280, h = 720) => {
    const { context, p } = await newPage(w, h);
    await p.goto(`${base}/tv.html?at=${at}`); await p.waitForSelector('#tv-main .t-xl, #tv-main p'); await p.waitForTimeout(400); return { context, p };
  };
  await test('crop window: Cancel saves nothing; Escape also cancels', async () => {
    reset();
    const { context, p } = await adminOpen();
    await p.setInputFiles('#ph-g2', png); await p.waitForSelector('#crop-c'); await p.click('#crop-no');
    await p.waitForFunction(() => !document.getElementById('crop-c'));
    await p.setInputFiles('#ph-g2', png); await p.waitForSelector('#crop-c'); await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.getElementById('crop-c'));
    assert.strictEqual(photos.g2, undefined);
    await context.close(); });
  reset(); addOps('half');
  await test('TV: with nothing added the strip shows the pattern banner, the next guide already shows 10 minutes before, and the slide panel is blank', async () => {
    const { context, p } = await tvOpen('09:50');
    assert.strictEqual(await p.locator('.tv-guide').count(), 1);
    assert.strictEqual(await p.locator('.tv-empty').count(), 1);
    const seen = await strip(p); assert.ok(after(seen, 'Tours leave every half hour', ALWAYS), seen.join(' | '));
    await context.close(); });
  await test('TV: 4 minutes before, the guide shows as a coloured initial circle', async () => {
    const { context, p } = await tvOpen('09:56');
    assert.strictEqual(await p.locator('.tv-guide .tv-initial').textContent(), 'T');
    assert.ok((await p.textContent('.tv-guide')).includes('Thandi'));
    await context.close(); });
  await test('TV: with a photo added, the circle becomes the photo; slides and messages show; the message takes its turn after the paths line', async () => {
    const token = adminTok();
    api({ action: 'admin', token, op: 'photoSave', guideId: 'g1', img: JPEG });
    api({ action: 'admin', token, op: 'promoSave', item: { message: 'Meet our cheetahs', show: true, order: 1, img: JPEG } });
    api({ action: 'admin', token, op: 'promoSave', item: { message: 'Try the BOA Cafe today', show: true, order: 2 } });
    // Real-looking pictures drawn in the browser, so the screenshots show how the TV looks
    const draw = async (w, h, a, b) => { const q = await browser.newPage(); const url = await q.evaluate(([w, h, a, b]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(w * .5, h * .45, h * .28, 0, 7); x.fill(); return c.toDataURL('image/jpeg', .6); }, [w, h, a, b]); await q.close(); return url; };
    const slide = await draw(640, 360, '#2a8a8a', '#ecba47'), face = await draw(240, 240, '#8a4fb5', '#2f6fb0');
    api({ action: 'admin', token, op: 'photoSave', guideId: 'g1', img: face });
    api({ action: 'admin', token, op: 'promoSave', item: { row: 2, message: 'Meet our cheetahs', show: true, order: 1, img: slide } });
    { const { context: c2, p: p2 } = await tvOpen('09:20'); await p2.screenshot({ path: path.join(__dirname, 'tv-media-idle.png') }); await c2.close(); }
    { const { context: c3, p: p3 } = await tvOpen('09:46'); await p3.screenshot({ path: path.join(__dirname, 'tv-media-approach.png') }); await c3.close(); }
    const { context, p } = await tvOpen('09:56');
    assert.strictEqual(await p.locator('.tv-guide img.tv-circle').count(), 1);
    assert.strictEqual(await p.locator('.tv-slide.tv-pic').count(), 1);
    assert.ok((await p.textContent('.tv-caption')).includes('Meet our cheetahs'));
    const seen = await strip(p);
    assert.ok(after(seen, 'Tours leave every half hour', ALWAYS) && after(seen, ALWAYS, 'Try the BOA Cafe today'), seen.join(' | '));
    await p.screenshot({ path: path.join(__dirname, 'tv-media-guide.png') });
    await context.close(); });
  await test('TV: hiding the message brings the banner back, and pictures are fetched only when the stamp changes', async () => {
    const token = adminTok();
    api({ action: 'admin', token, op: 'promoSave', item: { row: 3, message: 'Try the BOA Cafe today', show: false, order: 2 } });
    const { context, p } = await tvOpen('09:56');
    { const seen = await strip(p); assert.ok(!seen.includes('Try the BOA Cafe today') && seen.includes('Tours leave every half hour'), seen.join(' | ')); }
    const before = mediaCalls;
    await p.evaluate(() => syncTv()); await p.evaluate(() => syncTv()); await p.waitForTimeout(300);
    assert.strictEqual(mediaCalls, before, 'pictures were fetched again with no change');
    await context.close(); });
  reset(); addOps('busy');
  await test('TV: Custom / busy shows the "moving quickly" banner', async () => {
    const { context, p } = await tvOpen('09:50');
    const seen = await strip(p); assert.ok(after(seen, 'Tours are moving quickly. Ask a guide when the next tour is, and keep an eye on the timer', ALWAYS), seen.join(' | '));
    await context.close(); });
  reset(); addOps('half');
  await test('TV: the old placeholder text is gone from the live TV', async () => {
    const { context, p } = await tvOpen('09:50');
    const t = await p.textContent('#tv'); assert.ok(!/SLIDE_|\[PROMO/.test(t));
    await context.close(); });

  reset(); addOps('half');
  await test('switches off: the TV shows only the timer and strip; no slide panel, no guide circle', async () => {
    const token = adminTok();
    api({ action: 'admin', token, op: 'photoSave', guideId: 'g1', img: JPEG });
    api({ action: 'admin', token, op: 'promoSave', item: { message: 'Meet our cheetahs', show: true, order: 1, img: JPEG } });
    flags = { showMedia: false, showPhotos: false };
    const { context, p } = await tvOpen('09:56');
    assert.ok(await p.evaluate(() => document.getElementById('tv').hasAttribute('data-nomedia')));
    assert.ok(!(await p.isVisible('#tv-media')), 'media panel visible');
    assert.strictEqual(await p.locator('.tv-guide').count(), 0);
    { const seen = await strip(p); assert.ok(seen.includes('Tours leave every half hour'), seen.join(' | ')); }
    { const { context: c4, p: p4 } = await tvOpen('09:20'); await p4.screenshot({ path: path.join(__dirname, 'tv-media-off.png') }); await c4.close(); }
    await context.close(); });
  await test('switches off, but tv.html?media=1 shows both on that one screen for testing', async () => {
    const { context, p } = await tvOpen('09:56&media=1');
    assert.strictEqual(await p.locator('.tv-guide img.tv-circle').count(), 1);
    assert.ok(!(await p.evaluate(() => document.getElementById('tv').hasAttribute('data-nomedia'))));
    await context.close(); });
  await test('admin Settings: ticking the two boxes turns them on, and the change is logged', async () => {
    const { context, p } = await adminOpen();
    await p.click('button[data-tab="settings"]'); await p.check('input[name="showMedia"]'); await p.check('input[name="showPhotos"]');
    await p.click('form[data-form="settings"] button.primary'); await p.waitForSelector('text=Settings saved');
    assert.deepStrictEqual(flags, { showMedia: true, showPhotos: true });
    assert.ok(ops.some(o => /TV media panel on/.test(o.detail || '')));
    await context.close(); });

  reset(); addOps('half');
  await test('a message set to "Show instead of the tour line" stands in for it, and the paths line still follows', async () => {
    const token = adminTok();
    api({ action: 'admin', token, op: 'promoSave', item: { message: 'Closing early today at 15:00', show: true, order: 1, replace: true } });
    const { context, p } = await tvOpen('09:20');
    const seen = await strip(p);
    assert.ok(!seen.includes('Tours leave every half hour') && after(seen, 'Closing early today at 15:00', ALWAYS), seen.join(' | '));
    await context.close(); });
  await test('admin: the strip choice is saved and shown in the list', async () => {
    const { context, p } = await adminOpen();
    await p.click('button:has-text("Add a message or picture")'); await p.fill('#m-msg', 'Feeding time 14:00');
    await p.selectOption('#m-strip', 'replace'); await p.click('form[data-form="mediaitem"] button.primary');
    await p.waitForSelector('text=instead of the tour line');
    assert.ok(items.find(x => x.message === 'Feeding time 14:00').replace === true);
    await context.close(); });
  // A 09:30 tour that left at 09:33 (join time ends 09:48), and the 10:30 taken by the next guide.
  const day2 = () => { reset(); const early = FIXED - 60 * 60000, op = o => Object.assign({ ts: early, day: today }, o);
    store.append([op({ uid: 'p2', type: 'pattern', actor: 'admin', date: today, pattern: 'hourly' }),
      op({ uid: 'n1', type: 'claim', actor: 'g1', tourId: 'n1', date: today, slot: '09:30' }),
      op({ uid: 'n2', type: 'start', actor: 'g1', tourId: 'n1', time: new Date('2026-12-18T09:33:00+02:00').getTime(), startFrom: 'start', walkIns: true, pub: 4 }),
      op({ uid: 'n3', type: 'claim', actor: 'g2', tourId: 'n2', date: today, slot: '10:30' })]); };
  await test('photo timing: none while guests can still join the 09:30; the 10:30 guide shows from the minute the join time ends', async () => {
    day2(); flags = { showMedia: false, showPhotos: true };
    for (const [at, layout, n] of [['09:45', 'departed', 0], ['09:49', 'idle', 1], ['10:20', 'approach', 1], ['10:27', 'call', 1]]) {
      const { context, p } = await tvOpen(at);
      assert.strictEqual(await p.getAttribute('#tv', 'data-s'), layout, at); assert.strictEqual(await p.locator('.tv-guide').count(), n, at);
      if (n) assert.ok((await p.textContent('.tv-guide')).includes('Pieter'));
      await context.close(); } });
  await test('photo size: about a quarter of the screen wide with media off; nothing cut off on any screen, media on or off', async () => {
    const face = await (async () => { const q = await browser.newPage(); const u = await q.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 240; const x = c.getContext('2d'); x.fillStyle = '#605c62'; x.fillRect(0, 0, 240, 240); x.fillStyle = '#c5ae86'; x.beginPath(); x.arc(120, 100, 55, 0, 7); x.fill(); x.beginPath(); x.arc(120, 250, 95, 0, 7); x.fill(); return c.toDataURL('image/jpeg', .8); }); await q.close(); return u; })();
    const sizes = [];
    for (const media of [false, true]) for (const at of ['09:49', '10:20', '10:27']) {
      day2(); photos.g2 = face; flags = { showMedia: media, showPhotos: true };
      const { context, p } = await tvOpen(at);
      const m = await p.evaluate(() => { const b = e => e.getBoundingClientRect(), box = b(document.getElementById('tv-main')), c = b(document.querySelector('.tv-circle'));
        const out = [...document.querySelectorAll('#tv-main p, #tv-main img, #tv-main svg, #tv-main span.t-l, #tv-main .tv-guide-lbl')].filter(e => { const r = b(e); return r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.right > box.right + 1 || r.left < box.left - 1; }).map(e => e.textContent.trim() || e.tagName);
        const tm = b(document.querySelector('#tv-main .t-xl')); const rng = document.createRange(); rng.selectNodeContents(document.querySelector('#tv-main .t-xl')); const tr = rng.getBoundingClientRect();
        const l = document.querySelector('.tv-guide-lbl');
        const ar = document.querySelector('.tv-arrow'), a = ar && b(ar);
        return { left: !a || (c.right < a.left && c.top < a.bottom && c.bottom > a.top), label: l.textContent, above: b(l).bottom <= c.top + 1, share: c.width / innerWidth, out, clash: tr.right > c.left && tr.bottom > c.top && tr.top < c.bottom, foot: b(document.getElementById('tv')).bottom <= innerHeight + 1 }; });
      await p.waitForTimeout(300); await p.screenshot({ path: path.join(__dirname, `tv-photo-${media ? 'media' : 'nomedia'}-${at.replace(':', '')}.png`) });
      assert.ok(m.left, `${at} media ${media}: photo is not left of the arrow`); if (!media) sizes.push(Math.round(m.share * 1000));
      assert.ok(m.label === 'Your Guide' && m.above, `${at} media ${media}: label not above the photo`);
      assert.deepStrictEqual(m.out, [], `${at} media ${media}: cut off`); assert.ok(!m.clash, `${at} media ${media}: photo over the time`);
      if (!media) assert.ok(m.share > 0.2, `${at}: photo is ${m.share} of the width`);
      await context.close(); }
    assert.strictEqual(new Set(sizes).size, 1, 'photo changes size between screens: ' + sizes); });
  await test('with no next time set, "You can still join" does not claim it was the last tour', async () => {
    reset(); store.append([{ uid: 'q1', type: 'pattern', ts: FIXED - 3600000, actor: 'admin', day: today, date: today, pattern: 'busy' },
      { uid: 'q2', type: 'claim', ts: FIXED - 3000000, actor: 'g1', day: today, tourId: 'q', date: today, slot: '09:40' },
      { uid: 'q3', type: 'start', ts: FIXED - 600000, actor: 'g1', day: today, tourId: 'q', time: FIXED - 600000, startFrom: 'start', walkIns: true, pub: 3 }]);
    const { context, p } = await tvOpen('09:45'); const t = await p.textContent('#tv-main');
    assert.ok(/still join/.test(t) && !/last tour/i.test(t) && /ask a guide/i.test(t), t);
    await context.close(); });

  await test('just after a tour leaves, the next tour line is one and a half times the small text and stays on one row, even with a long guide name, on both themes', async () => {
    for (const [name, busy] of [['Thandi', false], ['Maximiliaan', false], ['Maximiliaan', true]]) for (const scheme of ['sun', 'forest']) {
      reset(); const old = guideList[1].name; guideList[1].name = name;
      const op = o => Object.assign({ ts: FIXED - 3600000, day: today, date: today }, o), left = new Date('2026-12-18T09:33:00+02:00').getTime();
      store.append([op({ uid: 'e1', type: 'pattern', actor: 'admin', pattern: 'hourly' }), op({ uid: 'e2', type: 'claim', actor: 'g1', tourId: 'e1', slot: '09:30' }),
        op({ uid: 'e3', type: 'start', actor: 'g1', tourId: 'e1', time: left, startFrom: 'start', walkIns: true, pub: 4 }), op({ uid: 'e4', type: 'claim', actor: 'g2', tourId: 'e2', slot: '10:30' })]);
      const { context, p } = await tvOpen(`09:36&scheme=${scheme}`);
      const extra = busy ? '<p class="t-s tv-extra">An extra tour leaves at <span class="tv-accent num">10:00</span> with Maximiliaan. Ask a guide.</p>' : '';
      const m = await p.evaluate(x => { const main = document.getElementById('tv-main'); if (x) { main.insertAdjacentHTML('beforeend', x); }
        const b = e => e.getBoundingClientRect(), box = b(document.querySelector('.tv-body')), l = document.querySelector('.tv-nextline');
        return { layout: document.getElementById('tv').dataset.s, text: l.textContent, size: parseFloat(getComputedStyle(l).fontSize) / parseFloat(getComputedStyle(main.querySelector('.tv-eyebrow')).fontSize), lines: Math.round(b(l).height / parseFloat(getComputedStyle(l).lineHeight)),
          out: [...main.querySelectorAll('p, .tv-meter')].filter(e => { const r = b(e); return r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.right > box.right + 1; }).map(e => e.textContent), heading: document.querySelector('.tv-brand .t-l').textContent }; }, extra);
      guideList[1].name = old;
      await p.screenshot({ path: path.join(__dirname, `tv-nextline-${name}${busy ? '-extra' : ''}-${scheme}.png`) });
      await context.close();
      assert.strictEqual(m.layout, 'departed'); assert.ok(m.text.includes(`with ${name}`), m.text); assert.ok(Math.abs(m.size - 1.5) < 0.01, 'size ' + m.size);
      assert.deepStrictEqual(m.out, [], name + ' ' + scheme + ' cut off'); assert.ok(/, in \d/.test(m.text), m.text); assert.strictEqual(m.lines, 1, name + ' runs onto a second row'); assert.strictEqual(m.heading, 'Guided Tours'); } });

  // Settings tab (26 Dec 2026): a save used to refill the form with the old values, so the next save undid the first.
  const openSettings = async (wait = 3000) => { reset(); addOps('hourly'); flags = { showMedia: false, showPhotos: false };
    const context = await browser.newContext(), p = await context.newPage(); const calls = [];
    p.on('request', r => { if (r.method() === 'POST') { const b = JSON.parse(r.postData()); if (b.action === 'admin') calls.push(b); } });
    await p.route(u => u.pathname === '/api', async r => { await new Promise(f => setTimeout(f, 400)); await r.continue().catch(() => {}); });
    await p.goto(`${base}/admin.html`); await p.fill('#ad-code', '123456'); await p.click('text=Open admin'); await p.waitForSelector('[data-tab=settings]');
    await p.waitForTimeout(wait); await p.click('[data-tab=settings]'); await p.waitForSelector('[name=showPhotos]', { timeout: 5000 }); return { context, p, calls }; };
  const photosBox = p => p.isChecked('[name=showPhotos]');
  await test('settings: a tick stays ticked while saving and after it, and a later save of something else keeps it', async () => {
    const { context, p, calls } = await openSettings();
    try { await p.check('[name=showPhotos]'); calls.length = 0; await p.click('[data-form=settings] .btn.primary');
      const during = await photosBox(p); await p.waitForTimeout(2500); const after = await photosBox(p);
      assert.strictEqual(flags.showPhotos, true, 'not saved'); assert.ok(during, 'tick vanished while saving'); assert.ok(after, 'tick vanished after saving, although photos are on');
      assert.deepStrictEqual(calls.map(c => c.op), ['settings'], 'one save should be one request');
      assert.ok(/Settings saved/.test(await p.textContent('.notice')));
      await p.check('[name=showMedia]'); await p.click('[data-form=settings] .btn.primary'); await p.waitForTimeout(2500);
      assert.deepStrictEqual(flags, { showMedia: true, showPhotos: true }, 'saving something else switched photos off');
      await p.click('[data-tab=changes]'); await p.waitForTimeout(1200); assert.ok(/TV guide photos on/.test(await p.textContent('#admin')), 'change log is not fresh');
    } finally { await context.close(); } });
  await test('settings: opened before the data arrives, ticks survive Refresh, a failed save, and a switch changed on another device', async () => {
    const { context, p } = await openSettings(0);
    try { assert.strictEqual(await p.inputValue('[name=email]'), 'tours@example.org', 'form opened with blank settings');
      await p.check('[name=showMedia]'); await p.fill('[name=send]', '17:30'); await p.click('[data-act=refresh]'); await p.waitForTimeout(1500);
      assert.ok(await p.isChecked('[name=showMedia]'), 'Refresh lost the tick'); assert.strictEqual(await p.inputValue('[name=send]'), '17:30');
      flags.showPhotos = true;   // switched on from another device meanwhile
      await p.route('**/api', r => r.abort()); await p.click('[data-form=settings] .btn.primary'); await p.waitForTimeout(800);
      assert.ok(await p.isChecked('[name=showMedia]'), 'a failed save lost the tick'); assert.ok(/still here/.test(await p.textContent('.err')));
      await p.unroute('**/api'); await p.click('[data-form=settings] .btn.primary'); await p.waitForTimeout(2500);
      assert.deepStrictEqual(flags, { showMedia: true, showPhotos: true }, 'an old form switched photos off');
    } finally { await context.close(); } });

  await browser.close(); server.close();
  console.log(`\n${passed} passed`);
}
main().catch(e => { console.error(e); process.exit(1); });
