// Adding videos from the admin page, the media code, and saving to GitHub (a stand-in: nothing leaves this computer).
// NODE_PATH=/opt/npm-tools/node_modules node tests/upload.test.js     The codes and the key below exist only in this test.
process.env.TZ = 'Africa/Johannesburg';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), vm = require('vm'), assert = require('assert'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttu-')), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const ff = (name, sec, args) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=640x400:r=25:d=${sec}`, ...args, path.join(dir, name)]);
ff('ok.webm', 7, ['-c:v', 'libvpx', '-b:v', '500k']); ff('h264.mp4', 1, ['-c:v', 'libx264', '-pix_fmt', 'yuv420p']); ff('long.webm', 63, ['-c:v', 'libvpx', '-b:v', '60k', '-r', '5']);
let hevc = true; try { ff('h265.mp4', 1, ['-c:v', 'libx265', '-x265-params', 'log-level=none', '-tag:v', 'hvc1']); } catch (e) { hevc = false; }
fs.writeFileSync(path.join(dir, 'notes.mp4'), 'only words'); fs.writeFileSync(path.join(dir, 'big.mp4'), Buffer.alloc(11 * 1048576));

// ---- server: Api.gs with a Sheet kept in memory; files saved here are served by the test site ----
const ctx = vm.createContext({ console }); vm.runInContext(read('assets/core.js') + '\n' + read('platform/apps-script/Api.gs') + '\n;this.t = { apiHandle, isMp4 };', ctx);
let rows, ops, files, sw, next, tokens, connected, slow = 0, siteDelay = false;
const reset = () => { rows = []; ops = []; files = {}; sw = { showMedia: false, showPhotos: false }; next = 2; tokens = {}; connected = true; siteDelay = false; }; reset();
const guides = [{ id: 'g1', name: 'Thandi', code: '', active: true }];
const store = { now: () => Date.now(), guides: () => guides, opsSince: () => [], opsForDays: () => ops, withLock: f => f(), append: l => ops.push(...l), uidsSince: () => ({}),
  settings: () => ({ tourTimes: ['08:30', '23:30'], joinWindowMin: 15, autoSendTime: '17:00', reportEmail: 'tours@example.org', adminCode: '111111', mediaCode: '222222', phoneKey: 'k', salt: 's', ...sw }),
  saveSettings: n => { sw = { showMedia: n.showMedia, showPhotos: n.showPhotos }; }, newToken: () => 'tok' + Math.random().toString(36).slice(2), tokenPut: (t, h, r) => { tokens[t] = r; }, tokenRole: t => tokens[t] || '',
  promo: () => [], mediaVersion: () => JSON.stringify(rows).length + ':' + rows.length, canVideo: () => connected,
  media: () => ({ slides: rows.filter(r => r.show && (r.img || r.video)).sort((a, b) => a.order - b.order).map(r => ({ id: r.row, caption: r.message, img: r.img, ...(r.video ? { video: r.video, stills: r.stills } : {}) })), photos: {} }),
  mediaAdmin: () => ({ items: rows.map(r => ({ stills: [], video: '', ...r })), guides: guides.map(g => ({ ...g, img: '' })) }),
  promoSave: it => { const old = rows.find(r => r.row === it.row); if (old) Object.assign(old, { ...it, img: it.img === undefined ? old.img : it.img, video: old.video, stills: old.stills }); else rows.push({ ...it, row: next++, img: it.img || '' }); },
  promoDelete: r => { rows = rows.filter(x => x.row !== r); }, photoSave: () => {}, videoStore: l => l.forEach(f => { files[f.path] = Buffer.from(f.data, 'base64'); }), videoRemove: l => l.forEach(p => { delete files[p]; }) };
let old = false;   // true: answers like the server before this release
const api = r => { const a = JSON.parse(JSON.stringify(ctx.t.apiHandle(r, store))); if (old) { delete a.tv; delete a.canVideo; delete a.role; } return a; }, signin = code => api({ action: 'admin', op: 'signin', code });
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/webm' };
const server = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]).slice(1);
  if (q.method === 'POST') { let b = ''; q.on('data', d => b += d); q.on('end', () => setTimeout(() => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(api(JSON.parse(b)))); }, slow)); return; }
  let body = files[p] && !siteDelay ? files[p] : null; const f = path.join(root, p); if (!body && !p.startsWith('assets/media/up-') && fs.existsSync(f) && !fs.statSync(f).isDirectory()) body = fs.readFileSync(f);
  if (!body) { r.statusCode = 404; return r.end(); } if (p.endsWith('config.js')) body = Buffer.concat([body, Buffer.from("\nCONFIG.apiUrl='/api'; CONFIG.tvVideos=[]; CONFIG.slideSec=2;\n")]);
  r.setHeader('content-type', types[path.extname(p)] || 'text/plain'); r.end(body); });
let passed = 0; const test = async (name, fn) => { try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
const MP4 = fs.readFileSync(path.join(dir, 'h264.mp4')).toString('base64'), JPG = '/9j/' + 'A'.repeat(60);

(async () => {
  await test('server: the media code changes the TV and nothing else', async () => { reset(); const m = signin('222222'); assert.strictEqual(m.role, 'media'); const go = (op, x) => api({ action: 'admin', token: m.token, op, ...x });
    for (const op of ['data', 'settings', 'closeDay']) { const r = go(op, { from: '2026-12-01', to: '2026-12-02', settings: {} }); assert.ok(!r.ok && /admin code/.test(r.error), op); assert.ok(!JSON.stringify(r).includes('111111')); }
    const l = go('mediaList'); assert.ok(l.ok && !/111111|222222|tours@/.test(JSON.stringify(l)), 'codes or email in the answer'); assert.ok(go('tvSwitch', { key: 'showMedia', on: true }).ok && sw.showMedia === true); assert.ok(!go('tvSwitch', { key: 'adminCode', on: true }).ok);
    assert.ok(/with the media code/.test(ops[0].detail)); assert.strictEqual(signin('111111').role, 'admin'); assert.ok(!signin('333333').ok); assert.ok(!api({ action: 'admin', op: 'videoAdd', item: {} }).ok, 'no sign-in needed!'); });
  await test('server: an empty media code never opens anything', async () => { const s = store.settings; store.settings = () => ({ ...s(), mediaCode: '' }); assert.ok(!signin('').ok); store.settings = s; });
  await test('server: a video is checked before it is saved', async () => { reset(); const t = signin('111111').token, add = x => api({ action: 'admin', token: t, op: 'videoAdd', item: { message: 'Lunch ad', data: MP4, stills: [JPG], order: 1, ...x } });
    for (const [x, why] of [[{ message: '' }, /name/], [{ data: Buffer.from('just some words here').toString('base64') }, /MP4/], [{ data: '<script>' }, /MP4/], [{ data: MP4.slice(0, 64) + 'A'.repeat(14000000) }, /large/], [{ stills: [] }, /still/], [{ stills: ['AAAA'.repeat(9)] }, /still/], [{ from: '2027-01-02', until: '2027-01-01' }, /until/], [{ order: 0 }, /Order/]]) { const r = add(x); assert.ok(!r.ok && why.test(r.error), JSON.stringify(Object.keys(x)) + ' ' + r.error); }
    assert.strictEqual(Object.keys(files).length + rows.length, 0, 'something was saved'); const r = add({ message: '../../tv.html Lunch & Co' }); assert.ok(r.ok, r.error); assert.ok(Object.keys(files).every(p => /^assets\/media\/up-[\w-]+\.(mp4|jpg)$/.test(p)), Object.keys(files).join());
    connected = false; assert.ok(/not connected/.test(add({}).error)); connected = true; api({ action: 'admin', token: t, op: 'promoDelete', row: r.items[0].row }); assert.strictEqual(Object.keys(files).length + rows.length, 0, 'files left behind'); });
  await test('GitHub: one change per video, only in assets/media, tries again if someone saved at the same moment, never shows the key', async () => {
    const calls = []; let clash = 1, status = 200; const KEY = 'github_pat_' + 'x'.repeat(30);
    const g = vm.createContext({ console, PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'githubKey' ? KEY : null }) }, UrlFetchApp: { fetch: (u, o) => { const p = u.split('/tour-timer')[1]; calls.push([o.method, p, o.payload ? JSON.parse(o.payload) : null, o.headers.Authorization]);
      let code = status; if (o.method === 'patch' && clash-- > 0) code = 422; return { getResponseCode: () => code, getContentText: () => JSON.stringify({ sha: 's' + calls.length, object: { sha: 'head' }, tree: { sha: 'tree' } }) }; } } });
    vm.runInContext(read('assets/core.js') + '\n' + read('platform/apps-script/Api.gs') + '\n' + read('platform/apps-script/Code.gs') + '\n;this.siteCommit = siteCommit;', g);
    g.siteCommit([{ path: 'assets/media/up-a.mp4', data: 'AAAA' }, { path: 'assets/media/up-a-1.jpg', data: 'AAAA' }], [], 'media: test'); const n = k => calls.filter(c => c[1].startsWith(k)).length;
    assert.strictEqual(n('/git/blobs'), 2); assert.strictEqual(calls.filter(c => c[0] === 'patch').length, 2, 'did not try again'); assert.ok(calls.every(c => c[3] === `Bearer ${KEY}`)); assert.strictEqual(calls.find(c => c[1] === '/git/trees')[2].base_tree, 'tree');
    assert.ok(!('force' in calls.find(c => c[0] === 'patch')[2]), 'must never overwrite'); for (const bad of ['tv.html', 'assets/app.js', 'assets/media/../app.js']) assert.throws(() => g.siteCommit([{ path: bad, data: 'AAAA' }], [], 'x'), /assets\/media/);
    status = 401; assert.throws(() => g.siteCommit([{ path: 'assets/media/up-a.mp4', data: 'AAAA' }], [], 'x'), e => /expired/.test(e.message) && !e.message.includes('github_pat')); });

  await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
  const admin = async (code, w = 1100) => { const c = await browser.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('dialog', d => d.accept()); await p.goto(`${base}/admin.html`); await p.fill('#ad-code', code); await p.click('text=Open admin'); await p.waitForSelector('text=TV messages, pictures and videos'); return { c, p }; };
  const pick = async (p, f) => { await p.setInputFiles('#m-video', path.join(dir, f)); await p.waitForFunction(() => !document.getElementById('admin').textContent.includes('Checking the video'), null, { timeout: 60000 }); };
  // This Chromium has no H.264, so the browser tests use a WebM and skip only the "is it H.264" question, which has its own test.
  const lenient = async p => { await p.evaluate(() => { window.videoCodec = () => 'avc1'; }); vm.runInContext('isMp4 = () => true', ctx); };
  await test('admin page: wrong files are refused in plain words, before anything is sent', async () => { reset(); const { c, p } = await admin('111111'); await p.click('text=Add a video');
    const said = async f => { await pick(p, f); return p.textContent('[data-form=mediaitem] .err'); }; assert.ok(/not an MP4/.test(await said('notes.mp4'))); assert.ok(/11.0 MB/.test(await said('big.mp4'))); assert.ok(/not an MP4/.test(await said('ok.webm'))); if (hevc) assert.ok(/not packed as H.264/.test(await said('h265.mp4')));
    const bytes = [...fs.readFileSync(path.join(dir, 'h264.mp4'))]; assert.strictEqual(await p.evaluate(b => videoCodec(new Uint8Array(b)), bytes), 'avc1'); await lenient(p); assert.ok(/63 seconds/.test(await said('long.webm'))); assert.strictEqual(Object.keys(files).length, 0); await c.close(); });
  await test('stand-in with the media code: sees only TV media, adds a video, and the TV plays it', async () => { reset(); slow = 300; const { c, p } = await admin('222222', 390); await lenient(p);
    assert.deepStrictEqual(await p.locator('[role=tab]').allTextContents(), ['TV media']); await p.click('text=Add a video'); await p.fill('#m-order', '3'); await p.fill('#m-until', '2099-01-01'); await pick(p, 'ok.webm');
    assert.strictEqual(await p.inputValue('#m-order'), '3', 'typing lost'); assert.strictEqual(await p.inputValue('#m-msg'), 'ok'); await p.fill('#m-msg', 'Christmas lunch'); assert.strictEqual(await p.locator('[data-form=mediaitem] .ad-thumb').count(), 6);
    await p.screenshot({ path: path.join(__dirname, 'admin-video-390.png'), fullPage: true }); await p.click('[data-form=mediaitem] .btn.primary'); await p.waitForSelector('text=Video saved'); assert.ok(/Christmas lunch/.test(await p.textContent('#admin')) && /Video · Showing/.test(await p.textContent('#admin')));
    assert.strictEqual(rows[0].until, '2099-01-01'); await p.click('[data-key=showMedia]'); await p.waitForSelector('text=Media panel switched on'); assert.strictEqual(sw.showMedia, true);
    const tv = await c.newPage(); await tv.setViewportSize({ width: 1280, height: 720 }); await tv.goto(`${base}/tv.html?at=22:00`); await tv.waitForFunction(() => { const v = document.querySelector('.tv-vid video'); return v && v.currentTime > 0.3; }, null, { timeout: 15000 });
    await p.click('[data-act=mediaedit]'); assert.strictEqual(await p.inputValue('#m-msg'), 'Christmas lunch'); await p.selectOption('#m-show', 'No'); await p.click('[data-form=mediaitem] .btn.primary'); await p.waitForSelector('text=Hidden'); assert.ok(rows[0].video && !rows[0].show);
    await p.click('[data-act=mediadel]'); await p.waitForSelector('text=Nothing added yet'); assert.strictEqual(Object.keys(files).length, 0); slow = 0; await c.close(); });
  await test('TV: a video that is not on the site yet leaves the pictures alone, then joins them', async () => { reset(); siteDelay = true; sw.showMedia = true; files['assets/media/up-x.mp4'] = fs.readFileSync(path.join(dir, 'ok.webm'));
    const pic = 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%229%22/>'; rows = [{ row: 2, message: 'v', show: true, order: 1, img: '', video: 'assets/media/up-x.mp4', stills: ['assets/media/up-x-1.jpg'] }, { row: 3, message: 'Pic', show: true, order: 2, img: pic }];
    const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }); await c.addInitScript(r => localStorage.setItem('tt:release', JSON.stringify(r)), read('sw.js').match(/tour-timer-v\d+/)[0]); const p = await c.newPage(); await p.goto(`${base}/tv.html?at=22:00`);
    await p.waitForTimeout(4000); assert.strictEqual(await p.locator('.tv-pic:visible').count(), 1); assert.ok(!/undefined/.test(await p.innerHTML('#tv-media'))); siteDelay = false; await p.waitForFunction(() => { const v = document.querySelector('.tv-vid video'); return v && v.currentTime > 0.3; }, null, { timeout: 75000 }); await c.close(); });
  await test('not connected yet, or an older server: no video button, everything else works', async () => { reset(); connected = false; const { c, p } = await admin('111111'); assert.strictEqual(await p.locator('text=Add a video').count(), 0); assert.ok(/cannot be added here yet/.test(await p.textContent('#admin'))); assert.strictEqual(await p.locator('[role=tab]').count(), 4); await c.close();
    old = true; const o = await admin('111111'); assert.strictEqual(await o.p.locator('text=Add a video').count(), 0); assert.strictEqual(await o.p.locator('text=On the TV now').count(), 0); await o.p.click('text=Add a message or picture'); await o.p.fill('#m-msg', 'Hello'); await o.p.click('[data-form=mediaitem] .btn.primary'); await o.p.waitForSelector('text=Saved.'); assert.strictEqual(rows[0].message, 'Hello'); await o.p.click('[data-tab=settings]'); await o.p.waitForSelector('[name=showMedia]'); old = false; await o.c.close(); });
  await browser.close(); server.close(); console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
