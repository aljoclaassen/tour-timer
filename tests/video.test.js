// Short videos in the TV's media slot, in a real browser (Chromium), with dummy clips made by ffmpeg.
// NODE_PATH=/opt/npm-tools/node_modules node tests/video.test.js
process.env.TZ = 'Africa/Johannesburg';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), assert = require('assert'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttv-'));
const clip = (name, src, sec) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `${src}=s=640x360:r=25:d=${sec}`, '-c:v', 'libvpx', '-b:v', '500k', path.join(dir, name)]);
clip('a.webm', 'testsrc2', 3); clip('b.webm', 'testsrc', 2); fs.writeFileSync(path.join(dir, 'broken.webm'), 'not a video');
const PIC = 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%229%22><rect width=%2216%22 height=%229%22 fill=%22teal%22/></svg>';
for (const [n, c] of [[1, 'navy'], [2, 'olive']]) fs.writeFileSync(path.join(dir, `s${n}.jpg`), `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="${c}"/></svg>`);
let pats = [], videos = [], slides = [], on = true, init = null, scheme = 'sun', hits = {}, tours = [];
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.webm': 'video/webm', '.jpg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') { let b = ''; q.on('data', d => b += d); q.on('end', () => { const a = JSON.parse(b).action; r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify(a === 'media' ? { ok: true, slides, photos: {} } : { ok: true, guides: [{ id: 'g1', name: 'Thandi' }], tours, promo: [], patterns: pats, dayEnd: false, mediaV: 'v1',
      settings: { tourTimes: ['08:30', '09:30', '10:30'], joinWindowMin: 15, autoSendTime: '17:00', showMedia: on, showPhotos: true, tvScheme: scheme } })); }); return; }
  const media = p.startsWith('/assets/media/'), f = media ? path.join(dir, path.basename(p)) : path.join(root, p);
  if (media) hits[path.basename(p)] = (hits[path.basename(p)] || 0) + 1;
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  let body = fs.readFileSync(f); if (p.endsWith('config.js')) body = Buffer.concat([body, Buffer.from(`\nCONFIG.apiUrl='/api'; CONFIG.slideSec=2; CONFIG.tvVideos=${JSON.stringify(videos)};\n`)]);
  r.setHeader('content-type', types[path.extname(f)] || 'text/plain'); r.end(body); });
const RELEASE = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/tour-timer-v\d+/)[0];
let passed = 0;
const test = async (name, fn) => { hits = {}; try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
const V = n => `assets/media/${n}`;
(async () => {
  await new Promise(r => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
  const open = async (at, ctx) => { const context = ctx || await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    // A TV that already has this release, so its one self-reload after an update does not interrupt the checks.
    await context.addInitScript(r => localStorage.setItem('tt:release', JSON.stringify(r)), RELEASE); if (init) await context.addInitScript(init); const p = await context.newPage(); await p.goto(`${base}/tv.html?at=${at}`); await p.waitForSelector('#tv-main p'); return { context, p }; };
  const playing = p => p.waitForFunction(() => { const v = document.querySelector('.tv-vid video'); return v && !v.paused && v.currentTime > 0.2; }, null, { timeout: 12000 });
  const see = p => p.evaluate(() => { const v = document.querySelector('.tv-vid video'), pic = document.querySelector('.tv-vid-pic'); return v && !v.closest('.tv-vid').hidden ? 'video:' + Math.round(v.duration) : pic && !pic.hidden ? 'picture' : 'other'; });

  await test('one video plays by itself, silent, and repeats', async () => { videos = [V('a.webm')]; slides = [];
    const { context, p } = await open('09:00'); await playing(p);
    const m = await p.evaluate(() => { const v = document.querySelector('.tv-vid video'); window.loops = 0; let last = 0; setInterval(() => { if (v.currentTime < last) window.loops++; last = v.currentTime; }, 50); return { muted: v.muted, loop: v.loop }; });
    assert.deepStrictEqual(m, { muted: true, loop: true }); await p.waitForTimeout(7000); assert.ok(await p.evaluate(() => window.loops) >= 2, 'did not repeat'); await context.close(); });
  await test('two videos and a picture take turns, each video in full', async () => { videos = [V('a.webm'), V('b.webm')]; slides = [{ id: 2, caption: 'Lunch', img: PIC }];
    const { context, p } = await open('09:00'); await playing(p); await p.waitForTimeout(1500); const seen = [];
    for (let i = 0; i < 100; i++) { const s = await see(p); if (seen[seen.length - 1] !== s) seen.push(s); await p.waitForTimeout(150); }
    const t = seen.join(' > '); assert.ok(/video:3 > video:2 > picture > video:3/.test(t) || /video:2 > picture > video:3 > video:2/.test(t), t); await context.close(); });
  await test('the whole picture shows on every screen, on both themes, and the timer is not covered', async () => { videos = [V('a.webm')]; slides = [];
    for (scheme of ['sun', 'forest']) for (const [at, layout] of [['09:00', 'idle'], ['09:18', 'approach']]) {
      const { context, p } = await open(at); await playing(p); await p.waitForTimeout(400);
      const m = await p.evaluate(() => { const b = e => e.getBoundingClientRect(), v = document.querySelector('.tv-vid video'), s = b(v), t = b(document.getElementById('tv-main')); return { l: document.getElementById('tv').dataset.s, fit: getComputedStyle(v).objectFit, w: Math.round(s.width), h: Math.round(s.height), over: s.right > t.left, slot: Math.round(b(document.querySelector('.tv-body')).height) }; });
      assert.strictEqual(m.l, layout); assert.strictEqual(m.fit, 'contain'); assert.ok(!m.over && m.h <= m.slot, JSON.stringify(m)); await p.screenshot({ path: path.join(__dirname, `tv-video-${layout}-${scheme}.png`) }); await context.close(); } scheme = 'sun'; });
  await test('it rests while the timer has the whole screen, and starts from the beginning afterwards', async () => { videos = [V('a.webm')];
    const { context, p } = await open('09:34'); await playing(p);
    const d = await p.evaluate(() => ({ date: dayKey(now()), start: now() - 2 * 60000 }));   // the 09:30 leaves: guests can still join
    tours = [{ id: 't1', date: d.date, slot: '09:30', guideId: 'g1', status: 'running', type: 'Scheduled', start: d.start, end: null, pub: 4, booked: 0, walkIns: true, startFrom: 'start' }];
    await p.evaluate(() => syncTv()); await p.waitForTimeout(1500);
    assert.strictEqual(await p.evaluate(() => document.getElementById('tv').dataset.s), 'departed'); assert.ok(await p.evaluate(() => document.querySelector('.tv-vid video').paused), 'still playing behind the timer');
    tours = []; await p.evaluate(() => syncTv()); await p.waitForFunction(() => { const v = document.querySelector('.tv-vid video'); return !v.paused && v.currentTime < 1; }, null, { timeout: 4000 }); await context.close(); });
  await test('downloaded once: a reload and a lost connection both use the TV\'s own copy', async () => { videos = [V('a.webm')];
    const { context, p } = await open('09:00'); await playing(p); await p.waitForTimeout(5000); await p.reload(); await playing(p); assert.strictEqual(hits['a.webm'], 1, 'downloads: ' + hits['a.webm']);
    await context.route(u => u.pathname.startsWith('/assets/media/'), r => r.abort()); await p.reload(); await playing(p);
    assert.deepStrictEqual(await p.evaluate(async () => (await (await caches.open('tt-media')).keys()).length), 1); await context.close(); });
  await test('a new video replaces the old copy', async () => { videos = [V('a.webm')]; const { context, p } = await open('09:00'); await playing(p); videos = [V('b.webm')]; await p.reload(); await playing(p); await p.waitForTimeout(500);
    assert.deepStrictEqual(await p.evaluate(async () => (await (await caches.open('tt-media')).keys()).map(k => k.url.split('/').pop())), ['b.webm']); await context.close(); });
  await test('a broken or missing video never leaves the slot stuck: the rest carries on', async () => { videos = [V('broken.webm'), V('missing.webm')]; slides = [{ id: 2, caption: 'Lunch', img: PIC }];
    const { context, p } = await open('09:00'); await p.waitForTimeout(5000); assert.ok(await p.locator('.tv-pic:visible').count(), 'picture not showing'); assert.ok(await p.locator('#tv-main .t-xl').count(), 'timer gone'); await context.close();
    videos = [V('broken.webm'), V('b.webm')]; slides = []; const b = await open('09:00'); await playing(b.p); await b.context.close(); });
  await test('switched off: nothing plays and nothing is downloaded', async () => { on = false; videos = [V('a.webm')]; const { context, p } = await open('09:00'); await p.waitForTimeout(2500);
    assert.strictEqual(hits['a.webm'], undefined); assert.strictEqual(await p.locator('video').count(), 0); on = true; await context.close(); });
  await test('every half hour: the video stays large until the call; hourly: it makes way 15 minutes before; media off: the timer grows as before', async () => { videos = [V('a.webm')]; slides = [];
    const state = async (pattern, at, media = true) => { on = media; pats = [{ ts: Date.now() - 6 * 3600000, pattern }]; const { context, p } = await open(at); if (media) await playing(p); await p.waitForTimeout(500);
      const r = await p.evaluate(() => [document.getElementById('tv').dataset.s, Math.round(document.getElementById('tv-media').getBoundingClientRect().width / innerWidth * 100)]); if (pattern === 'half' && media) await p.screenshot({ path: path.join(__dirname, 'tv-video-half.png') }); await context.close(); return r; };
    const half = await state('half', '09:22'), hour = await state('hourly', '09:22'), off = await state('half', '09:22', false); on = true; pats = [];
    assert.ok(half[0] === 'idle' && half[1] > 50, 'half: ' + half); assert.ok(hour[0] === 'approach' && hour[1] < 40, 'hourly: ' + hour); assert.strictEqual(off[0], 'approach'); });
  await test('an offer with an end date shows on its last day and is gone the day after', async () => { slides = [];
    const day = n => { const d = new Date(Date.now() + n * 86400000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(d); };
    videos = [{ file: V('a.webm'), until: day(0) }]; let o = await open('09:00'); await playing(o.p); await o.context.close(); hits = {};
    videos = [{ file: V('a.webm'), until: day(-1) }]; o = await open('09:00'); await o.p.waitForTimeout(2500); assert.strictEqual(await o.p.locator('video').count(), 0); assert.strictEqual(hits['a.webm'], undefined); await o.context.close(); });
  const stillSeen = p => p.evaluate(() => { const e = document.querySelector('.tv-still'); return e && !e.hidden && !e.closest('.tv-vid').hidden ? e.style.backgroundImage : ''; });
  await test('a TV that cannot play a saved copy plays the file directly, and remembers that', async () => { slides = []; videos = [{ file: V('a.webm'), stills: [V('s1.jpg'), V('s2.jpg')] }];
    init = () => { URL.createObjectURL = () => 'blob:http://not-supported/1'; };
    const { context, p } = await open('09:00'); await playing(p); await p.waitForTimeout(1500); assert.ok(!(await p.evaluate(() => document.querySelector('.tv-vid video').src)).startsWith('blob:')); assert.strictEqual(await stillSeen(p), '', 'stills still cover the video');
    await p.reload(); await playing(p); assert.strictEqual(await p.evaluate(() => tvVid.note), '', 'tried the saved copy again'); init = null; await context.close(); });
  await test('a TV that silently never starts a saved copy also moves on to the direct file', async () => {
    init = () => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return this.src.startsWith('blob:') ? new Promise(() => {}) : play.call(this); }; Object.defineProperty(HTMLMediaElement.prototype, 'autoplay', { set() {}, get() { return false; } }); const sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function (k, v) { if (k !== 'autoplay') sa.call(this, k, v); }; };
    const { context, p } = await open('09:00'); await p.waitForTimeout(3000); assert.ok(/s\d.jpg/.test(await stillSeen(p)), 'slot empty while waiting'); await p.waitForFunction(() => { const v = document.querySelector('.tv-vid video'); return v && v.currentTime > 0.2; }, null, { timeout: 20000 }); init = null; await context.close(); });
  await test('a TV that cannot play video at all shows the stills in turn, then the slides', async () => { slides = [{ id: 2, caption: 'Lunch', img: PIC }];
    init = () => { HTMLMediaElement.prototype.play = function () { this.dispatchEvent(new Event('error')); return Promise.reject(new Error('no')); }; };
    const { context, p } = await open('09:00'); const seen = new Set(); for (let i = 0; i < 28; i++) { const s = await stillSeen(p); seen.add(s ? s.match(/s\d/)[0] : await p.locator('.tv-pic:visible').count() ? 'slide' : 'EMPTY'); await p.waitForTimeout(500); }
    assert.ok(seen.has('s1') && seen.has('s2') && seen.has('slide'), [...seen].join()); init = null; slides = []; await context.close(); });
  await test('?check=1 says what the player is doing', async () => { const { context, p } = await open('09:00&check=1'); await playing(p); await p.waitForTimeout(1200); const t = await p.textContent('#tv-check'); assert.ok(/Way copy/.test(t) && /playing/.test(t) && /Media panel on/.test(t), t); await context.close(); });
  await test('bottom strip: every message stays on one row, in any font, and nothing above it moves', async () => { videos = []; slides = []; const { context, p } = await open('09:00'); await p.waitForTimeout(800);
    for (const font of ['', 'Verdana, DejaVu Sans, sans-serif']) { const m = await p.evaluate(f => { if (f) document.getElementById('tv-ticker').style.fontFamily = f; const e = document.getElementById('tv-ticker'), b = s => Math.round(document.querySelector(s).getBoundingClientRect().height * 10) / 10;
      return [...Object.values(TV_BANNERS), 'Christmas lunch at the BOA Cafe today from 12:00 to 15:00. Book at the front desk before 11:00, limited seats available ok'].map(t => { e.textContent = t; fitTicker(); return { t: t.slice(0, 20), cut: e.scrollWidth > e.clientWidth, strip: b('.tv-foot'), body: b('.tv-body'), size: parseFloat(getComputedStyle(e).fontSize) / parseFloat(getComputedStyle(e).getPropertyValue('--fit')) }; }); }, font);
      assert.ok(m.every(x => !x.cut), 'cut off: ' + JSON.stringify(m.find(x => x.cut))); assert.strictEqual(new Set(m.map(x => x.strip + '/' + x.body)).size, 1, 'the screen moves: ' + JSON.stringify(m)); assert.ok(m[0].strip > 40, 'strip not showing');
      const small = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.tv-main .tv-eyebrow')).fontSize)); if (!font) assert.ok(Math.abs(small - m[0].size - 4 / 3) < 0.2, `${small} ${m[0].size}`); }
    await p.evaluate(() => { document.getElementById('tv-ticker').style.fontFamily = ''; renderTicker = () => {}; document.getElementById('tv-ticker').textContent = TV_BANNERS.varying; fitTicker(); }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(__dirname, 'tv-strip.png') }); await context.close(); });
  await browser.close(); server.close(); console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
