/* Tour Timer API: what the TV, phones and admin page can ask the server for.
   This file has no Google services in it, so it can be tested on its own. Code.gs connects it to the Sheet, Gmail and Drive.
   Needs Core.gs (a copy of assets/core.js). */

const API = {
  maxOpsPerSync: 100,
  pastDaysAllowed: 3,          // a phone without signal can still sync changes up to this old
  offlineAfterMs: 60 * 1000,   // a change that reaches the server later than this is marked as synced late
  tokenHours: 6,               // admin sign-in lasts this long (Google's cache keeps it 6 hours at most)
  maxRangeDays: 366,
};

const RE = {
  uid: /^[A-Za-z0-9_-]{6,64}$/,
  id: /^[A-Za-z0-9_-]{1,64}$/,
  day: /^\d{4}-\d{2}-\d{2}$/,
  hm: /^([01]\d|2[0-3]):[0-5]\d$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};

// Routes one request. Every answer is { ok: true, ... } or { ok: false, error }.
function apiHandle(req, store) {
  try {
    if (!req || typeof req !== 'object') return fail('The request was empty.');
    loadGuides(store);
    if (req.action === 'tv') return apiTv(store);
    if (req.action === 'media') return apiMedia(store);
    if (req.action === 'phone') return apiPhone(req, store);
    if (req.action === 'admin') return apiAdmin(req, store);
    if (req.action === 'ping') return { ok: true, app: 'Tour Timer', serverTime: store.now() };
    return fail('Unknown request.');
  } catch (e) {
    return fail(`Something went wrong on the server: ${e && e.message ? e.message : e}`);
  }
}

const fail = (error, extra) => Object.assign({ ok: false, error }, extra || {});

// ---------- shared ----------
function loadGuides(store) {
  CONFIG.guides = store.guides().filter(g => g.active).map(g => ({ id: g.id, name: g.name }));
}

function publicSettings(st) {
  return { tourTimes: st.tourTimes, joinWindowMin: st.joinWindowMin, autoSendTime: st.autoSendTime, showMedia: !!st.showMedia, showPhotos: !!st.showPhotos, tvTheme: st.tvTheme || '', tvBright: !!st.tvBright, tvScheme: st.tvScheme || '' };
}

function todayKey(store) { return dayKey(store.now()); }

function stateFor(store, from, to) {
  return buildState(store.opsForDays(from, to), store.settings());
}

// ---------- TV: status only, no counts, groups, reasons or codes ----------
function apiTv(store) {
  const today = todayKey(store), st = store.settings();
  const s = buildState(store.opsSince(today, 0), st);
  const tours = s.tours.filter(t => t.date === today).map(t => ({
    id: t.id, date: t.date, slot: t.slot, type: t.type, status: t.status, guideId: t.guideId, start: t.start, plannedAt: t.plannedAt,
    walkIns: t.walkIns, startFrom: t.startFrom, splitId: t.splitId, splitLabel: t.splitLabel, relatedSlot: t.relatedSlot, movedFrom: t.movedFrom, full: t.full }));
  return { ok: true, serverTime: store.now(), settings: publicSettings(st), guides: CONFIG.guides, tours, promo: store.promo(today), patterns: s.patterns[today] || [], dayEnd: !!s.dayEnd[today], mediaV: `${today}-${store.mediaVersion()}` };
}

// The TV asks for pictures only when mediaV changes: slides for the media panel and a small photo for each guide who has one.
function apiMedia(store) {
  const m = store.media(todayKey(store));
  return { ok: true, slides: m.slides, photos: m.photos };
}

// ---------- phones: send queued changes, get today's changes back ----------
function apiPhone(req, store) {
  const st = store.settings();
  if (!st.phoneKey || req.key !== st.phoneKey) return fail('This phone link is not valid. Ask the admin for the current phone link.', { code: 'bad-key' });
  const today = todayKey(store), since = Number(req.since) || 0;
  const incoming = Array.isArray(req.ops) ? req.ops.slice(0, API.maxOpsPerSync) : [];
  const accepted = [], rejected = [];
  if (incoming.length) {
    store.withLock(() => {
      const seen = store.uidsSince(addDays(today, -API.pastDaysAllowed));
      const clean = [];
      incoming.forEach(op => {
        if (op && seen[op.uid]) { accepted.push(op.uid); return; } // a retry of a change the server already has
        const err = validateOp(op, store.now(), false);
        if (err) { rejected.push({ uid: op && op.uid, error: err }); return; }
        const c = cleanOp(op);
        if (store.now() - c.ts > API.offlineAfterMs) c.syncedAt = store.now();
        seen[c.uid] = true; clean.push(c); accepted.push(c.uid);
      });
      if (clean.length) store.append(clean);
      // The TV look chosen on the phone is kept in the Settings tab, so it lasts from day to day.
      const look = clean.filter(c => c.type === 'look').pop();
      if (look && store.saveLook) store.saveLook(look.theme, !!look.bright, look.scheme);
    });
  }
  const ops = store.opsSince(today, since);
  const guides = store.guides().filter(g => g.active).map(g => ({ id: g.id, name: g.name, hash: codeHash(st.salt, g.code) }));
  return { ok: true, serverTime: store.now(), day: today, accepted, rejected, ops, settings: publicSettings(st), guides,
    salt: st.salt, adminHash: codeHash(st.salt, st.adminCode) };
}

// Field rules for each change a phone can send. Anything not listed is dropped.
const FIELD = {
  uid: v => RE.uid.test(v), type: v => typeof v === 'string', ts: v => typeof v === 'number', actor: v => typeof v === 'string', day: v => RE.day.test(v),
  tourId: v => RE.id.test(v), newId: v => RE.id.test(v), date: v => RE.day.test(v), slot: v => RE.hm.test(v),
  relatedSlot: v => v === null || RE.hm.test(v), pub: v => isCount(v), booked: v => isCount(v), selfGuided: v => isCount(v),
  group: v => isText(v, 80), reason: v => isText(v, 300), kind: v => v in CONFIG.kinds, startFrom: v => v in CONFIG.points,
  endAt: v => v in CONFIG.points, pattern: v => v in PATTERNS, theme: v => v === 'light' || v === 'dark', scheme: v => v in TV_SCHEMES, on: v => typeof v === 'boolean', bright: v => typeof v === 'boolean', mode: v => v in CONFIG.points, tourType: v => CONFIG.extraTypes.includes(v),
  time: v => typeof v === 'number', start: v => typeof v === 'number', end: v => v === null || typeof v === 'number', plannedAt: v => typeof v === 'number',
  pending: v => typeof v === 'boolean', value: v => typeof v === 'boolean', override: v => typeof v === 'boolean',
  to: v => isGuide(v), guideId: v => isGuide(v), order: v => Array.isArray(v) && v.length <= 30 && v.every(isGuide),
};
const OP_FIELDS = {
  claim: ['tourId', 'date', 'slot'],
  createExtra: ['tourId', 'date', 'tourType', 'relatedSlot', 'group', 'reason', 'plannedAt', 'startFrom', 'kind', 'guideId'],
  counts: ['tourId', 'kind', 'pub', 'booked', 'selfGuided', 'group'],
  split: ['tourId', 'newId', 'to', 'pub', 'booked', 'startFrom'],
  walkins: ['tourId', 'value'],
  start: ['tourId', 'time', 'reason', 'pending', 'startFrom', 'kind', 'pub', 'booked', 'group'],
  details: ['tourId', 'kind', 'pub', 'booked', 'group', 'selfGuided', 'reason'],
  end: ['tourId', 'time', 'endAt', 'kind', 'pub', 'booked', 'group', 'selfGuided', 'reason'],
  noTour: ['tourId', 'date', 'slot', 'reason', 'selfGuided'],
  handover: ['tourId', 'to', 'override', 'reason'],
  correct: ['tourId', 'start', 'end', 'kind', 'pub', 'booked', 'group', 'selfGuided', 'reason'],
  order: ['date', 'order'],
  mode: ['mode'],
  pattern: ['date', 'pattern'],
  assign: ['tourId', 'to'],
  retime: ['tourId', 'slot'],
  look: ['theme', 'bright', 'scheme'],
  unstart: ['tourId'],
  cancel: ['tourId'],
  dayend: ['date', 'on'],
  full: ['tourId'],
};
const REQUIRED = { claim: ['tourId', 'date', 'slot'], createExtra: ['tourId', 'date', 'tourType', 'plannedAt'], counts: ['tourId'],
  split: ['tourId', 'newId', 'to', 'pub', 'booked'], walkins: ['tourId', 'value'], start: ['tourId', 'time'], details: ['tourId'],
  end: ['tourId', 'time'], noTour: ['tourId', 'date', 'reason'], handover: ['tourId', 'to'], correct: ['tourId', 'reason'],
  order: ['date', 'order'], mode: ['mode'], pattern: ['date', 'pattern'], assign: ['tourId', 'to'], retime: ['tourId', 'slot'], look: ['theme'], unstart: ['tourId'], cancel: ['tourId'], dayend: ['date', 'on'], full: ['tourId'] };

function isCount(v) { return Number.isInteger(v) && v >= 0 && v <= CONFIG.maxGuests; }
function isText(v, max) { return typeof v === 'string' && v.length <= max; }
function isGuide(v) { return CONFIG.guides.some(g => g.id === v); }

function validateOp(op, nowMs, fromAdmin) {
  if (!op || typeof op !== 'object') return 'The change was empty.';
  if (!RE.uid.test(op.uid || '')) return 'The change had no valid id.';
  const fields = OP_FIELDS[op.type];
  if (!fields) return `"${op.type}" is not a change a phone can send.`;
  if (typeof op.ts !== 'number' || op.ts < nowMs - API.pastDaysAllowed * 24 * 3600000 || op.ts > nowMs + 2 * MIN) return 'The change has a time outside the allowed window. Check the phone clock.';
  if (!RE.day.test(op.day || '')) return 'The change had no valid date.';
  if (!(isGuide(op.actor) || (op.actor === 'admin' && (fromAdmin || op.type === 'handover' || op.type === 'mode' || op.type === 'pattern' || op.type === 'look' || op.type === 'dayend')))) return 'The change named a guide who is not in the Guides tab.';
  for (const k of REQUIRED[op.type]) if (op[k] === undefined || op[k] === null || op[k] === '') return `The change is missing ${k}.`;
  for (const k of fields) if (op[k] !== undefined && op[k] !== null && !FIELD[k](op[k])) return `The change has an invalid ${k}.`;
  for (const k of ['time', 'start', 'end', 'plannedAt']) if (typeof op[k] === 'number' && (op[k] < nowMs - (API.pastDaysAllowed + 1) * 24 * 3600000 || op[k] > nowMs + 24 * 3600000)) return `The change has an invalid ${k}.`;
  if (op.type === 'start' && (op.time > op.ts + 2 * MIN || op.time < op.ts - CONFIG.startBackMin * MIN)) return `A start time must be now or up to ${CONFIG.startBackMin / 60} hours earlier.`;
  if ((op.type === 'claim' || op.type === 'retime') && op.slot > CONFIG.latestTour) return `A tour cannot be set for later than ${CONFIG.latestTour}.`;
  if (op.type === 'createExtra' && op.plannedAt > at(op.date, CONFIG.latestTour)) return `A tour cannot be set for later than ${CONFIG.latestTour}.`;
  return '';
}

function cleanOp(op) {
  const c = { uid: op.uid, type: op.type, ts: op.ts, actor: op.actor, day: op.day };
  OP_FIELDS[op.type].forEach(k => { if (op[k] !== undefined) c[k] = typeof op[k] === 'string' ? op[k].trim() : op[k]; });
  return c;
}

// ---------- admin ----------
const MEDIA_OPS = ['mediaList', 'promoSave', 'promoDelete', 'photoSave', 'videoAdd', 'tvSwitch'];
let adminRole = 'admin';
function apiAdmin(req, store) {
  const st = store.settings();
  if (req.op === 'signin') {
    const code = String(req.code || '').trim();
    const signedIn = role => { const token = store.newToken(); store.tokenPut(token, API.tokenHours, role); return { ok: true, token, role }; };
    if (st.mediaCode && st.mediaCode !== st.adminCode && code === String(st.mediaCode)) return signedIn('media');
    if (!st.adminCode || code !== String(st.adminCode)) return fail("That admin code isn't right. Try again.");
    return signedIn('admin');
  }
  const role = req.token ? store.tokenRole(req.token) : '';
  if (!role) return fail('Your admin session has ended. Sign in again.', { code: 'signed-out' });
  // The media code opens only what is on the TV: no reports, no change log, no settings.
  if (role !== 'admin' && !MEDIA_OPS.includes(req.op)) return fail('This needs the admin code. The media code only changes what is on the TV.');
  adminRole = role;
  const today = todayKey(store);
  if (req.op === 'data') {
    const from = req.from, to = req.to;
    if (!RE.day.test(from || '') || !RE.day.test(to || '') || from > to) return fail('Choose a valid date range.');
    if (daysIn(from, to).length > API.maxRangeDays) return fail('Choose a range of one year or less.');
    const ops = store.opsForDays(from < today ? from : today, to > today ? to : today);
    return { ok: true, serverTime: store.now(), today, ops, settings: { ...publicSettings(st), reportEmail: st.reportEmail }, guides: CONFIG.guides };
  }
  if (req.op === 'settings') return adminSettings(req.settings || {}, store, st, today);
  if (req.op === 'mediaList') return mediaAnswer(store);
  if (req.op === 'videoAdd') return adminVideoAdd(req.item || {}, store, today);
  if (req.op === 'tvSwitch') return adminTvSwitch(req.key, req.on, store, st, today);
  if (req.op === 'promoSave') return adminPromoSave(req.item || {}, store, today);
  if (req.op === 'promoDelete') return adminPromoDelete(req.row, store, today);
  if (req.op === 'photoSave') return adminPhotoSave(req.guideId, req.img, store, today);
  if (req.op === 'closeDay') {
    const day = req.date || today;
    if (!RE.day.test(day) || day > today) return fail('Choose today or an earlier day.');
    return sendDailyReport(store, day, false);
  }
  return fail('Unknown admin request.');
}

function adminSettings(n, store, old, today) {
  const times = Array.isArray(n.tourTimes) ? [...new Set(n.tourTimes)].sort() : [];
  if (!times.length || times.length > 24 || !times.every(t => RE.hm.test(t))) return fail('Add at least one tour time, each as HH:MM.');
  if (times.some(t => t > CONFIG.latestTour)) return fail(`Tour times cannot be later than ${CONFIG.latestTour}.`);
  const join = Number(n.joinWindowMin);
  if (!Number.isInteger(join) || join < CONFIG.joinWindowLimits[0] || join > CONFIG.joinWindowLimits[1]) return fail(`Set the join window between ${CONFIG.joinWindowLimits[0]} and ${CONFIG.joinWindowLimits[1]} minutes.`);
  if (!RE.hm.test(n.autoSendTime || '')) return fail('Enter the automatic report time as HH:MM.');
  const email = String(n.reportEmail || '').trim();
  if (!RE.email.test(email)) return fail('Enter a valid email address, for example tours@example.org.');
  const parts = [];
  if (times.join() !== old.tourTimes.join()) parts.push(`tour times ${old.tourTimes.join(', ')} → ${times.join(', ')}`);
  if (join !== old.joinWindowMin) parts.push(`join window ${old.joinWindowMin} → ${join} min`);
  if (n.autoSendTime !== old.autoSendTime) parts.push(`report time ${old.autoSendTime} → ${n.autoSendTime}`);
  if (email !== old.reportEmail) parts.push(`report email ${old.reportEmail || 'not set'} → ${email}`);
  const showMedia = n.showMedia === undefined ? !!old.showMedia : !!n.showMedia, showPhotos = n.showPhotos === undefined ? !!old.showPhotos : !!n.showPhotos;
  if (showMedia !== !!old.showMedia) parts.push(`TV media panel ${showMedia ? 'on' : 'off'}`);
  if (showPhotos !== !!old.showPhotos) parts.push(`TV guide photos ${showPhotos ? 'on' : 'off'}`);
  if (!parts.length) return { ok: true, changed: false, settings: { ...publicSettings(old), reportEmail: old.reportEmail } };
  store.withLock(() => {
    store.saveSettings({ tourTimes: times, joinWindowMin: join, autoSendTime: n.autoSendTime, reportEmail: email, showMedia, showPhotos });
    store.append([{ uid: `set${store.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: 'settings', ts: store.now(), actor: 'admin', day: today, detail: parts.join('; ') }]);
  });
  const st = store.settings();
  return { ok: true, changed: true, settings: { ...publicSettings(st), reportEmail: st.reportEmail } };
}

// ---------- admin: TV messages, slides and guide photos ----------
// Pictures are small JPEGs made by the admin page and kept as text in one Sheet cell (a cell holds 50,000 characters).
// Videos are too big for a cell: they are saved with the site's own files on GitHub, and the Promo tab keeps only where they are.
const MEDIA = { maxImageChars: 48000, maxMessage: 120, maxVideoChars: 14000000, maxStillChars: 400000, maxStills: 8 };   // 14 million characters is about 10 MB
const mediaAnswer = store => { const st = store.settings(); return Object.assign({ ok: true, tv: { showMedia: !!st.showMedia, showPhotos: !!st.showPhotos }, canVideo: store.canVideo() }, store.mediaAdmin()); };
function imageError(img) {
  if (typeof img !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(img)) return 'The picture could not be read. Choose a JPEG or PNG photo.';
  if (img.length > MEDIA.maxImageChars) return 'That picture is too large. Choose a smaller one.';
  return '';
}
function mediaLog(store, today, detail) {
  store.append([{ uid: `med${store.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: 'settings', ts: store.now(), actor: 'admin', day: today, detail: detail + (adminRole === 'media' ? ' (with the media code)' : '') }]);
}
function adminPromoSave(it, store, today) {
  const message = String(it.message || '').trim(), from = String(it.from || ''), until = String(it.until || '');
  const order = it.order === '' || it.order == null ? 50 : Number(it.order);
  if (it.img !== undefined && it.img !== '') { const e = imageError(it.img); if (e) return fail(e); }
  const old = it.row ? store.mediaAdmin().items.find(x => x.row === it.row) : null;
  const hasImage = it.img ? true : it.img === undefined && !!(old && old.img), isVideo = !!(old && old.video);
  if (isVideo && it.img) return fail('This item is a video. Add the picture as a new item.');
  if (!message && !hasImage && !isVideo) return fail('Type a message, or add a picture.');
  if (message.length > MEDIA.maxMessage) return fail(`Keep the message to ${MEDIA.maxMessage} characters or fewer, so it fits on the TV.`);
  if ((from && !RE.day.test(from)) || (until && !RE.day.test(until))) return fail('Dates must look like 2026-12-24.');
  if (from && until && from > until) return fail('The "until" date must be on or after the "from" date.');
  if (!Number.isInteger(order) || order < 1 || order > 99) return fail('Order must be a whole number from 1 to 99.');
  if (it.row != null && !old) return fail('That item no longer exists. Refresh the page.');
  const item = { row: it.row || 0, message, show: it.show !== false && it.show !== 'No', from, until, order, img: it.img, replace: it.replace === true };
  store.withLock(() => { store.promoSave(item); mediaLog(store, today, `${it.row ? 'Changed' : 'Added'} TV ${isVideo ? 'video' : hasImage ? 'slide' : 'message'}: ${message.slice(0, 60) || '(no name)'}`); });
  return mediaAnswer(store);
}
function adminPromoDelete(row, store, today) {
  const found = store.mediaAdmin().items.find(x => x.row === row);
  if (!found) return fail('That item no longer exists. Refresh the page.');
  store.withLock(() => { store.promoDelete(row); mediaLog(store, today, `Removed TV ${found.video ? 'video' : found.img ? 'slide' : 'message'}: ${found.message.slice(0, 60) || '(no name)'}`); });
  if (found.video) { try { store.videoRemove([found.video, ...found.stills]); } catch (e) { /* off the TV already; the file can be tidied up later */ } }
  return mediaAnswer(store);
}
function adminPhotoSave(guideId, img, store, today) {
  const g = store.guides().find(x => x.id === guideId);
  if (!g) return fail('That guide is not in the Guides tab.');
  if (img !== '') { const e = imageError(img); if (e) return fail(e); }
  store.withLock(() => { store.photoSave(guideId, img); mediaLog(store, today, `${img ? 'Added or changed' : 'Removed'} the photo for ${g.name}`); });
  return mediaAnswer(store);
}
// A video from the admin page: an MP4 and a few stills taken from it, both as base64 text.
function isMp4(b64) {   // an MP4 has the letters "ftyp" in bytes 5 to 8
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', bytes = [];
  for (let i = 0; i < 12; i += 4) { const n = [0, 1, 2, 3].reduce((a, k) => a * 64 + Math.max(0, abc.indexOf(b64.charAt(i + k))), 0); bytes.push(n >> 16 & 255, n >> 8 & 255, n & 255); }
  return String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp';
}
function adminVideoAdd(it, store, today) {
  if (!store.canVideo()) return fail('Video upload is not connected yet. In the Sheet: Tour Timer menu, Connect video upload.');
  const name = String(it.message || '').trim(), from = String(it.from || ''), until = String(it.until || ''), order = it.order === '' || it.order == null ? 50 : Number(it.order);
  if (!name) return fail('Give the video a name, so you can find it in the list.');
  if (name.length > MEDIA.maxMessage) return fail(`Keep the name to ${MEDIA.maxMessage} characters or fewer.`);
  if ((from && !RE.day.test(from)) || (until && !RE.day.test(until))) return fail('Dates must look like 2026-12-24.');
  if (from && until && from > until) return fail('The "until" date must be on or after the "from" date.');
  if (!Number.isInteger(order) || order < 1 || order > 99) return fail('Order must be a whole number from 1 to 99.');
  const b64 = v => typeof v === 'string' && v.length > 16 && v.length % 4 === 0 && /^[A-Za-z0-9+\/]+=*$/.test(v);
  if (!b64(it.data) || !isMp4(it.data)) return fail('That file is not an MP4 video.');
  if (it.data.length > MEDIA.maxVideoChars) return fail('That video is too large. Keep it under 10 MB.');
  const stills = Array.isArray(it.stills) ? it.stills : [];
  if (!stills.length || stills.length > MEDIA.maxStills || !stills.every(x => b64(x) && x.length <= MEDIA.maxStillChars && x.indexOf('/9j/') === 0)) return fail('The still pictures could not be read. Choose the video again.');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'video', base = `assets/media/up-${store.now().toString(36)}-${slug}`;
  const video = `${base}.mp4`, pics = stills.map((x, i) => `${base}-${i + 1}.jpg`);
  store.videoStore([{ path: video, data: it.data }, ...stills.map((x, i) => ({ path: pics[i], data: x }))], `media: add TV video ${slug}`);
  store.withLock(() => { store.promoSave({ row: 0, message: name, show: it.show !== false, from, until, order, img: '', replace: false, video, stills: pics }); mediaLog(store, today, `Added TV video: ${name.slice(0, 60)}`); });
  return mediaAnswer(store);
}
function adminTvSwitch(key, on, store, st, today) {
  if (!['showMedia', 'showPhotos'].includes(key)) return fail('Unknown switch.');
  if (!!st[key] !== !!on) store.withLock(() => { store.saveSettings(Object.assign({}, st, { [key]: !!on })); mediaLog(store, today, `${key === 'showMedia' ? 'TV media panel' : 'TV guide photos'} ${on ? 'on' : 'off'}`); });
  return mediaAnswer(store);
}

// ---------- daily report ----------
// Runs from the 15-minute trigger: sends today's report once, at or after the report time.
function apiAutoReport(store) {
  loadGuides(store);
  const st = store.settings(), today = todayKey(store);
  if (store.now() < at(today, st.autoSendTime)) return { ok: true, sent: false, why: 'Not report time yet.' };
  const s = stateFor(store, today, today);
  if (s.closedDays[today]) return { ok: true, sent: false, why: 'Already sent today.' };
  return sendDailyReport(store, today, true);
}

function sendDailyReport(store, day, auto) {
  const st = store.settings();
  if (!RE.email.test(st.reportEmail || '')) return fail('Set a report email address in Settings first.');
  const s = stateFor(store, day, day);
  const files = reportFiles(s, day, st, store.now());
  store.sendReport(day, files, st, s);
  store.withLock(() => store.append([{ uid: `close${store.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: 'closeDay', ts: store.now(), actor: 'admin', day, date: day, auto: !!auto }]));
  return { ok: true, sent: true, sentTo: st.reportEmail, day };
}

// The email body, the PDF and the CSV for one day.
function reportFiles(s, day, st, nowMs) {
  // A report sent early counts only the slots that have already passed.
  const r = computeReport(s, day, day, day === dayKey(nowMs) ? nowMs : at(day, '23:59'));
  const e = v => esc(v);
  const row = cells => `<tr>${cells.map((c, i) => `<td style="padding:6px 10px;border-bottom:1px solid #d2d2d2;${i && typeof c === 'number' ? 'text-align:right;' : ''}">${c}</td>`).join('')}</tr>`;
  const head = cells => `<tr>${cells.map(c => `<th style="padding:6px 10px;border-bottom:2px solid #000;text-align:left;color:#605c62;font-weight:600">${c}</th>`).join('')}</tr>`;
  const table = (h, rows) => rows.length ? `<table style="border-collapse:collapse;width:100%;font-size:13px;margin:6px 0 18px">${head(h)}${rows.join('')}</table>` : '<p style="color:#605c62">None.</p>';
  const tile = (label, value, sub) => `<td style="padding:10px 12px;border:1px solid #d2d2d2;vertical-align:top"><div style="font-size:12px;color:#605c62">${label}</div><div style="font-size:22px;font-weight:600">${value}</div>${sub ? `<div style="font-size:12px;color:#605c62">${sub}</div>` : ''}</td>`;
  const typeCell = x => x.status === 'no-tour' ? 'No tour' : e(x.type) + (x.splitLabel ? ` ${x.splitLabel}` : '') + (x.relatedSlot ? ` (${x.relatedSlot})` : '');
  const html = `<meta charset="utf-8"><div style="font-family:'Gill Sans Nova','Gill Sans MT','Gill Sans',Arial,sans-serif;color:#000;max-width:760px">
  <div style="background:#ecba47;padding:14px 18px;margin-bottom:16px"><div style="font-size:13px">Cango Wildlife · Tour Timer</div>
  <div style="font-size:22px;font-weight:600">Daily tour report, ${fmtDate(day)}</div></div>
  ${r.pending.length ? `<p style="background:#fbefd6;padding:10px 12px">${r.pending.length} tour${r.pending.length > 1 ? 's' : ''} still need details and ${r.pending.length > 1 ? 'are' : 'is'} not in these figures: ${r.pending.map(x => `${e(tourLabel(x))} (${e(guideName(x.guideId))})`).join(', ')}.</p>` : ''}
  <table style="border-collapse:separate;border-spacing:6px;width:100%;margin:0 -6px 12px"><tr>
    ${tile('Tours run', r.run.length)}${tile('Guests on tour', r.guests, `${r.pub} public · ${r.booked} booked`)}${tile('Average group', fmtNum(r.avgGroup) || 'None')}${tile('Average tour length', fmtMinutes(r.avgDur) || 'None')}
  </tr><tr>
    ${tile('Average gathering time', fmtMinutes(r.avgGather) || 'None', 'First guest to departure')}${tile('Chose self-guided', r.self, 'Not in tour averages')}${tile('No-tour slots', r.noTour.length)}${tile('Slots not logged', r.unlogged.length)}
  </tr></table>
  <h3 style="font-size:16px;margin:8px 0">Booked groups</h3>
  ${table(['Group or company', 'Departed', 'Booked guests', 'Public added', 'Guide'], r.groups.map(g => row([`<b>${e(g.group)}</b>${g.split ? ' · split over two tours' : ''}`, `${fmtTime(g.start)}${g.slot ? ` (${g.slot} slot)` : ''}`, g.booked, g.pub, e(g.guides.join(' and '))])))}
  <h3 style="font-size:16px;margin:8px 0">By guide</h3>
  ${table(['Guide', 'Tours', 'Guests', 'Average length'], r.byGuide.map(g => row([e(g.name), g.tours, g.guests, fmtMinutes(g.avg)])))}
  <h3 style="font-size:16px;margin:8px 0">Exceptions and reasons</h3>
  ${table(['Time', 'Type', 'Guide', 'Guests', 'Reason'], r.unlogged.map(u => row([u.slot, 'Not logged', '', '', 'Nobody recorded this slot']))
    .concat(r.exceptions.map(x => row([x.status === 'no-tour' ? x.slot || '' : fmtTime(x.start), typeCell(x), x.guideId ? e(guideName(x.guideId)) : '', x.status === 'no-tour' ? '' : guestsOf(x), e(x.reason)]))))}
  <p style="font-size:12px;color:#605c62;margin-top:18px">The CSV attached has every tour. Sent ${fmtTime(nowMs)} to ${e(st.reportEmail)}. Guide names are personal information: keep this report inside the organisation.</p></div>`;
  return { subject: `Tour report ${fmtDate(day)}: ${r.run.length} tours, ${r.guests} guests`, html, csv: csvFor(s, day, day) };
}

// Rows for the readable Tours and Change log tabs.
function dayViewRows(s, day) {
  const tours = csvRows(s, day, day).map(r => r.map(csvSafe));
  const changes = s.changes.filter(c => dayKey(c.ts) === day).sort((a, b) => a.ts - b.ts)
    .map(c => [day, fmtTime(c.ts), c.syncedAt ? fmtTime(c.syncedAt) : '', guideName(c.actor), c.action, csvSafe(c.detail)]);
  return { tours, changes };
}
