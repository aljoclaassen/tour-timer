// Checks the tour-pattern rules. Run with: node tests/patterns.test.js
// It loads the real assets/core.js and platform/apps-script/Api.gs, so a pass means the live rules pass.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'assets/core.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'platform/apps-script/Api.gs'), 'utf8')
  + '\n;this.t = { CONFIG, patternTimes, dayTimes, buildState, freshServer, validateOp, at, tvStatus, computeReport, PATTERNS, slotTour };';
const ctx = vm.createContext({ console }); vm.runInContext(code, ctx);
const T = ctx.t;
T.CONFIG.guides = [{ id: 'g1', name: 'Thandi' }];
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('PASS', name); } catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; } };
const day = '2026-12-18', ms = (hm) => T.at(day, hm);
const patternOp = (pattern, hm, n) => ({ uid: 'p' + n + 'xxxxxx', type: 'pattern', ts: ms(hm), actor: 'g1', day, date: day, pattern, seq: n });

test('hourly runs on the half hour from 08:30 to 16:30', () =>
  assert.deepStrictEqual([...T.patternTimes('hourly')], ['08:30','09:30','10:30','11:30','12:30','13:30','14:30','15:30','16:30']));
test('half-hourly runs every 30 minutes from 08:30 to 16:30', () => {
  const t = T.patternTimes('half'); assert.strictEqual(t[0], '08:30'); assert.strictEqual(t[1], '09:00'); assert.strictEqual(t.at(-1), '16:30'); assert.strictEqual(t.length, 17); });
test('busy has no preset times', () => assert.strictEqual(T.patternTimes('busy').length, 0));
test('a day with no pattern uses the Settings times', () => {
  const s = T.buildState([], null); assert.deepStrictEqual([...T.dayTimes(s, day)], [...s.settings.tourTimes]); });
test('setting half-hourly at 07:00 gives the half-hourly day', () => {
  const s = T.buildState([patternOp('half', '07:00', 1)], null); assert.strictEqual(T.dayTimes(s, day).length, 17); });
test('switching to busy at 11:00 keeps the times already past and drops the rest', () => {
  const s = T.buildState([patternOp('hourly', '07:00', 1), patternOp('busy', '11:00', 2)], null);
  assert.deepStrictEqual([...T.dayTimes(s, day)], ['08:30', '09:30', '10:30']); });
test('switching hourly to half-hourly at 12:00 keeps 08:30 to 11:30 hourly, then every half hour', () => {
  const s = T.buildState([patternOp('hourly', '07:00', 1), patternOp('half', '12:00', 2)], null);
  const t = [...T.dayTimes(s, day)]; assert.deepStrictEqual(t.slice(0, 4), ['08:30', '09:30', '10:30', '11:30']); assert.ok(t.includes('12:00') && t.includes('12:30') && !t.includes('11:00')); });
test('a time passed before a switch to busy is not reported as missed', () => {
  const s = T.buildState([patternOp('hourly', '07:00', 1), patternOp('busy', '11:00', 2)], null);
  const r = T.computeReport(s, day, day, ms('17:00')); assert.strictEqual(r.unlogged.length, 3); // only 08:30, 09:30, 10:30, which really were slots
  const later = T.dayTimes(s, day).includes('11:30'); assert.strictEqual(later, false); });
test('choosing the same pattern twice records one change', () => {
  const s = T.buildState([patternOp('half', '07:00', 1), patternOp('half', '07:05', 2)], null); assert.strictEqual(s.patterns[day].length, 1); });
test('the TV status uses the pattern: next tour after 09:10 on half-hourly is 09:30', () => {
  const s = T.buildState([patternOp('half', '07:00', 1)], null); assert.strictEqual(T.tvStatus(s, ms('09:10')).next, '09:30'); });
test('the TV status in busy mode has no next preset tour', () => {
  const s = T.buildState([patternOp('busy', '07:00', 1)], null); assert.strictEqual(T.tvStatus(s, ms('09:10')).next, undefined); });
const send = (op) => T.validateOp(Object.assign({ uid: 'abcdef1', ts: Date.now(), actor: 'g1', day: '2026-12-18' }, op), Date.now(), false);
test('a pattern change from a guide is accepted', () => assert.strictEqual(send({ type: 'pattern', date: day, pattern: 'busy' }), ''));
test('an unknown pattern is refused', () => assert.ok(send({ type: 'pattern', date: day, pattern: 'weekly' }).includes('invalid')));
test('an extra tour at 19:00 is accepted', () => {
  const op = { type: 'createExtra', tourId: 'x1', date: day, tourType: 'Extra', plannedAt: ms('19:00') };
  assert.strictEqual(T.validateOp(Object.assign({ uid: 'abcdef2', ts: ms('18:00'), actor: 'g1', day }, op), ms('18:30'), false), ''); });
test('an extra tour at 19:01 is refused', () => {
  const op = { type: 'createExtra', tourId: 'x1', date: day, tourType: 'Extra', plannedAt: ms('19:01') };
  assert.ok(T.validateOp(Object.assign({ uid: 'abcdef3', ts: ms('18:00'), actor: 'g1', day }, op), ms('18:30'), false).includes('19:00')); });
test('a claim for 19:30 is refused by the server', () => assert.ok(send({ type: 'claim', tourId: 'c1', date: day, slot: '19:30' }).includes('19:00')));
test('a retime to 19:30 is refused by the server', () => assert.ok(send({ type: 'retime', tourId: 'c1', slot: '19:30' }).includes('19:00')));
test('a custom time set by hand counts as a tour time that day', () => {
  const s = T.buildState([patternOp('busy', '07:00', 1), { uid: 'c1xxxxxx', type: 'claim', ts: ms('09:00'), actor: 'g1', day, date: day, slot: '11:20', tourId: 'c1', seq: 2 }], null);
  assert.deepStrictEqual([...T.dayTimes(s, day)], ['11:20']); });
test('moving the hourly 10:30 tour to 10:45 removes 10:30, so the TV and phone both show 10:45; 11:30 stays', () => {
  const s = T.buildState([patternOp('hourly', '07:00', 1), { uid: 'c2xxxxxx', type: 'claim', ts: ms('10:05'), actor: 'g1', day, date: day, slot: '10:30', tourId: 'c2', seq: 2 },
    { uid: 'r2xxxxxx', type: 'retime', ts: ms('10:06'), actor: 'g1', day, tourId: 'c2', slot: '10:45', seq: 3 }], null);
  const times = [...T.dayTimes(s, day)]; assert.ok(!times.includes('10:30') && times.includes('10:45') && times.includes('11:30'));
  assert.strictEqual(T.tvStatus(s, ms('10:10')).next, '10:45'); });
test('the pattern-only times leave out a time set by hand', () => {
  const s = T.buildState([patternOp('hourly', '07:00', 1), { uid: 'c4xxxxxx', type: 'claim', ts: ms('10:05'), actor: 'g1', day, date: day, slot: '10:45', tourId: 'c4', seq: 2 }], null);
  assert.ok(!T.dayTimes(s, day, false).includes('10:45') && T.dayTimes(s, day).includes('10:45')); });
test('a TV look change from the phone is accepted, and a made-up look is refused', () => {
  assert.strictEqual(send({ type: 'look', theme: 'dark', bright: true }), '');
  assert.ok(send({ type: 'look', theme: 'pink' }) !== '');
  assert.strictEqual(send({ type: 'look', theme: 'dark', scheme: 'forest' }), ''); assert.ok(send({ type: 'look', theme: 'light', scheme: 'earth' }) !== ''); });
test('a tour that left early gives its time back: moved to 15:30, started 14:41, the next tour can use 15:30', () => {
  const ops = [patternOp('hourly', '08:00', 1),
    { uid: 'c5xxxxxx', type: 'claim', ts: ms('12:00'), actor: 'g1', day, date: day, slot: '12:30', tourId: 'c5', seq: 2 },
    { uid: 'r5xxxxxx', type: 'retime', ts: ms('12:01'), actor: 'g1', day, tourId: 'c5', slot: '15:30', seq: 3 },
    { uid: 's5xxxxxx', type: 'start', ts: ms('14:41'), actor: 'g1', day, tourId: 'c5', time: ms('14:41'), startFrom: 'start', seq: 4 },
    { uid: 'c6xxxxxx', type: 'claim', ts: ms('14:42'), actor: 'g1', day, date: day, slot: '16:30', tourId: 'c6', seq: 5 },
    { uid: 'r6xxxxxx', type: 'retime', ts: ms('14:43'), actor: 'g1', day, tourId: 'c6', slot: '15:30', seq: 6 }];
  const s = T.buildState(ops, null);
  assert.strictEqual(s.tours.find(t => t.id === 'c6').slot, '15:30');
  assert.strictEqual(T.slotTour(s, day, '15:30').id, 'c6'); });
test('a tour that left on time keeps its time, so the time cannot be used twice', () => {
  const ops = [patternOp('hourly', '08:00', 1),
    { uid: 'c7xxxxxx', type: 'claim', ts: ms('10:00'), actor: 'g1', day, date: day, slot: '10:30', tourId: 'c7', seq: 2 },
    { uid: 's7xxxxxx', type: 'start', ts: ms('10:25'), actor: 'g1', day, tourId: 'c7', time: ms('10:25'), startFrom: 'start', seq: 3 }];
  assert.strictEqual(T.slotTour(T.buildState(ops, null), day, '10:30').id, 'c7'); });
test('undo start: a 09:30 tour started by accident at 09:20 goes back to waiting at 09:30 with the same guide', () => {
  const ops = [patternOp('hourly', '08:00', 1),
    { uid: 'c8xxxxxx', type: 'claim', ts: ms('09:10'), actor: 'g1', day, date: day, slot: '09:30', tourId: 'c8', seq: 2 },
    { uid: 's8xxxxxx', type: 'start', ts: ms('09:20'), actor: 'g1', day, tourId: 'c8', time: ms('09:20'), startFrom: 'start', seq: 3 },
    { uid: 'u8xxxxxx', type: 'unstart', ts: ms('09:21'), actor: 'g1', day, tourId: 'c8', seq: 4 }];
  const s = T.buildState(ops, null), t = s.tours.find(x => x.id === 'c8');
  assert.strictEqual(t.status, 'gathering'); assert.strictEqual(t.start, null); assert.strictEqual(t.slot, '09:30'); assert.strictEqual(t.guideId, 'g1');
  assert.ok(s.changes.some(c => c.action === 'Undid start')); });
test('cancel: the tour is removed, so its time and guide are free; a tour that left cannot be cancelled', () => {
  const ops = [patternOp('hourly', '08:00', 1),
    { uid: 'c9xxxxxx', type: 'claim', ts: ms('09:10'), actor: 'g1', day, date: day, slot: '09:30', tourId: 'c9', seq: 2 },
    { uid: 'x9xxxxxx', type: 'cancel', ts: ms('09:11'), actor: 'g1', day, tourId: 'c9', seq: 3 },
    { uid: 'ca1xxxxx', type: 'claim', ts: ms('09:12'), actor: 'g2', day, date: day, slot: '09:30', tourId: 'ca', seq: 4 },
    { uid: 'sa1xxxxx', type: 'start', ts: ms('09:30'), actor: 'g2', day, tourId: 'ca', time: ms('09:30'), startFrom: 'start', seq: 5 },
    { uid: 'xa1xxxxx', type: 'cancel', ts: ms('09:31'), actor: 'g2', day, tourId: 'ca', seq: 6 }];
  const s = T.buildState(ops, null);
  assert.ok(!s.tours.some(x => x.id === 'c9')); assert.strictEqual(T.slotTour(s, day, '09:30').id, 'ca');
  assert.ok(s.tours.find(x => x.id === 'ca').status === 'running'); });
test('the server accepts undo start and cancel from the phone', () => {
  assert.strictEqual(send({ type: 'unstart', tourId: 'abc' }), ''); assert.strictEqual(send({ type: 'cancel', tourId: 'abc' }), ''); });
test('a start time entered by hand: 30 minutes back is accepted; in the future or 3 hours back is refused', () => {
  const n = Date.now();
  assert.strictEqual(send({ type: 'start', tourId: 'abc', time: n - 30 * 60000 }), '');
  assert.ok(/up to 2 hours/.test(send({ type: 'start', tourId: 'abc', time: n + 10 * 60000 })));
  assert.ok(/up to 2 hours/.test(send({ type: 'start', tourId: 'abc', time: n - 180 * 60000 }))); });
test('nobody took the 10:30: at 10:29 the TV calls it, at 10:31 it shows the 11:30 with a countdown, not "starting now"', () => {
  const s = T.buildState([patternOp('hourly', '08:00', 1)], null);
  assert.strictEqual(T.tvStatus(s, ms('10:29')).called, '10:30');
  const st = T.tvStatus(s, ms('10:31')); assert.strictEqual(st.called, undefined); assert.strictEqual(st.next, '11:30'); });
test('a guide who took the 10:30 but has not left yet: the TV still says it is starting', () => {
  const s = T.buildState([patternOp('hourly', '08:00', 1), { uid: 'cbxxxxxx', type: 'claim', ts: ms('10:20'), actor: 'g1', day, date: day, slot: '10:30', tourId: 'cb', seq: 2 }], null);
  assert.strictEqual(T.tvStatus(s, ms('10:33')).called, '10:30'); });
test('the day is over only when a guide says so: no times left is not "no more tours"; dayend marks it; taking a tour undoes it', () => {
  const late = [patternOp('hourly', '08:00', 1)];
  assert.strictEqual(T.tvStatus(T.buildState(late, null), ms('17:30')).dayEnded, false);
  const ended = late.concat([{ uid: 'deaxxxxx', type: 'dayend', ts: ms('16:40'), actor: 'g1', day, date: day, on: true, seq: 2 }]);
  assert.strictEqual(T.tvStatus(T.buildState(ended, null), ms('17:30')).dayEnded, true);
  const again = ended.concat([{ uid: 'ccaxxxxx', type: 'claim', ts: ms('16:45'), actor: 'g1', day, date: day, slot: '17:30', tourId: 'cc', seq: 3 }]);
  assert.strictEqual(T.tvStatus(T.buildState(again, null), ms('17:00')).dayEnded, false); });
test('tour full: the join countdown stops (no joining tour) and the TV knows the tour is full', () => {
  const ops = [patternOp('hourly', '08:00', 1),
    { uid: 'cdaxxxxx', type: 'claim', ts: ms('10:20'), actor: 'g1', day, date: day, slot: '10:30', tourId: 'cd', seq: 2 },
    { uid: 'sdaxxxxx', type: 'start', ts: ms('10:30'), actor: 'g1', day, tourId: 'cd', time: ms('10:30'), startFrom: 'start', walkIns: true, seq: 3 }];
  assert.strictEqual(T.tvStatus(T.buildState(ops, null), ms('10:35')).joining.id, 'cd');
  const full = ops.concat([{ uid: 'fdaxxxxx', type: 'full', ts: ms('10:33'), actor: 'g1', day, tourId: 'cd', seq: 4 }]);
  const st = T.tvStatus(T.buildState(full, null), ms('10:35'));
  assert.strictEqual(st.joining, undefined); assert.strictEqual(st.full.id, 'cd'); });
test('the server accepts dayend and full, and refuses a dayend that is not yes or no', () => {
  assert.strictEqual(send({ type: 'dayend', date: day, on: true }), ''); assert.strictEqual(send({ type: 'full', tourId: 'abc' }), '');
  assert.ok(send({ type: 'dayend', date: day, on: 'maybe' }) !== ''); });
console.log(`\n${passed} passed`);
