// Releases reach the screens: a stand-in web server with GitHub Pages' 10-minute cache rule, and the real service worker.
// Needs Playwright:  NODE_PATH=/opt/npm-tools/node_modules node tests/update.test.js
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
let release = 1;
const server = http.createServer((req, res) => {
  if (req.method === 'POST') { req.resume(); res.setHeader('content-type', 'application/json'); return res.end('{"ok":false}'); }
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  let body = fs.readFileSync(f);
  if (f.endsWith('config.js')) body = body + `\nCONFIG.apiUrl = '/api'; window.RELEASE = ${release};\n`;
  if (f.endsWith('sw.js')) body = String(body).replace(/tour-timer-v\d+/, `test-v${release}`);
  res.setHeader('cache-control', 'max-age=600'); res.setHeader('content-type', types[path.extname(f)] || 'text/plain'); res.end(body);
});
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
(async () => {
  await new Promise(r => server.listen(0, r)); const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const open = async page => { release = 1; const context = await browser.newContext(), p = await context.newPage(); await p.goto(`${base}/${page}`);
    await p.waitForFunction(() => navigator.serviceWorker.controller); await p.reload(); await p.waitForFunction(() => window.RELEASE === 1 && navigator.serviceWorker.controller); return { context, p }; };
  await test('one normal reload straight after a release shows the new version', async () => {
    const { context, p } = await open('admin.html'); release = 2; await p.reload(); await p.waitForFunction(() => window.RELEASE === 2, null, { timeout: 15000 }); await context.close(); });
  await test('a phone someone is using is not reloaded', async () => {
    const { context, p } = await open('simple.html'); await p.mouse.click(5, 5); release = 2;
    await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); const c = new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); await reg.update(); await c; });
    await p.waitForTimeout(1500); assert.strictEqual(await p.evaluate(() => window.RELEASE), 1); await context.close(); });
  await test('the TV reloads itself when it finds a new release', async () => {
    const { context, p } = await open('tv.html'); release = 2; await p.evaluate(() => checkForUpdate());
    await p.waitForFunction(() => window.RELEASE === 2, null, { timeout: 15000 }); await context.close(); });
  await test('a TV browser without service workers also updates itself, once, and then stays put', async () => {
    release = 1; const context = await browser.newContext({ serviceWorkers: 'block' }), p = await context.newPage(); let loads = 0; p.on('load', () => loads++);
    await p.goto(`${base}/tv.html`); await p.waitForFunction(() => localStorage.getItem('tt:release') !== null, null, { timeout: 15000 }); await p.waitForTimeout(1500);
    release = 2; loads = 0; await p.evaluate(() => { refreshTvIfNew(); });
    await p.waitForFunction(() => window.RELEASE === 2, null, { timeout: 15000 }); await p.waitForTimeout(7000);
    assert.strictEqual(loads, 1, 'reloaded ' + loads + ' times'); await context.close(); });
  await test('without signal the page still opens from the saved copy', async () => {
    const { context, p } = await open('simple.html'); await context.setOffline(true); await p.reload();
    assert.strictEqual(await p.evaluate(() => window.RELEASE), 1); await context.close(); });
  await browser.close(); server.close(); console.log(`\n${passed} passed`);
})().catch(e => { console.error(e); process.exit(1); });
