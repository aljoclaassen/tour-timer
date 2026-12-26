/* Tour Timer: Google Sheet, Gmail and Drive connections, the web address the pages call, and the Tour Timer menu.
   Files in this project: Core.gs (a copy of assets/core.js), Api.gs, Code.gs. Set the project time zone to Johannesburg. */

const TABS = {
  ops: { name: 'Ops', head: ['Seq', 'Received', 'Day', 'Uid', 'Type', 'Actor', 'Change'] },
  guides: { name: 'Guides', head: ['Id', 'Name', 'Code', 'Active', 'Photo'] },
  settings: { name: 'Settings', head: ['Setting', 'Value', 'What it does'] },
  promo: { name: 'Promo', head: ['Message', 'Show', 'From', 'Until', 'Order', 'Image', 'Strip', 'Video', 'Stills'] },
  tours: { name: 'Tours', head: CSV_HEAD_LABELS() },
  log: { name: 'Change log', head: ['Date', 'Logged', 'Synced', 'Who', 'Action', 'Detail'] },
};
function CSV_HEAD_LABELS() { return ['date', 'slot', 'type', 'linked_slot', 'split', 'status', 'guide', 'public_guests', 'booked_guests', 'booked_group', 'self_guided', 'start_point', 'departure', 'return', 'duration_min', 'gathering_min', 'reason']; }

const SETTING_NOTES = {
  tourTimes: 'Scheduled tour times, comma separated, HH:MM. Admin can change these on the admin page.',
  joinWindowMin: 'Minutes the TV shows "you can still join" after a tour leaves (5 to 30).',
  autoSendTime: 'Time the daily report sends itself, HH:MM.',
  reportEmail: 'Where the daily report goes. Use an organisational address once live.',
  adminCode: 'Code for the admin page and phone overrides. 6 or more characters. Keep it private.',
  mediaCode: 'Opens only the TV media part of the admin page, for someone who stands in. Make one from the Tour Timer menu. Empty means off.',
  phoneKey: 'Secret part of the phone links. Use the menu to make a new one if a phone is lost.',
  salt: 'Used to protect guide codes on the phones. Do not change.',
  tvTheme: 'No longer used: each TV theme is always light or always dark.',
  tvScheme: 'TV theme: sun (Sun disc) or forest (Forest and mustard). Changed from the phone (More, TV theme).',
  tvBright: 'No longer used: the TV type is always bold.',
  showMedia: 'Yes shows the media panel (slides) on the TV; No hides it. The admin page can change this.',
  showPhotos: 'Yes shows guide photos or initial circles on the TV; No hides them. The admin page can change this.',
  pagesUrl: 'Address of the pages on GitHub Pages, for example https://yourname.github.io/tour-timer',
};
const SAMPLE_GUIDES = [['g1', 'Thandi', '2481', 'Yes'], ['g2', 'Pieter', '3702', 'Yes'], ['g3', 'Lerato', '5196', 'Yes'], ['g4', 'Sam', '6043', 'Yes']];
const SAMPLE_PROMO = [];
const REPORT_FOLDER = 'Tour Timer reports';
const SITE_REPO = 'aljoclaassen/tour-timer', SITE_BRANCH = 'main';   // where the pages and the TV videos live; public, so not a secret

// ---------- web address ----------
function doGet() { return json({ ok: true, app: 'Tour Timer', serverTime: Date.now() }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e && e.postData ? e.postData.contents : ''); } catch (err) { return json({ ok: false, error: 'The request could not be read.' }); }
  return json(apiHandle(req, sheetStore()));
}
const json = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);

// ---------- the Sheet as the store ----------
function sheetStore() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), tz = Session.getScriptTimeZone();
  const tab = key => ss.getSheetByName(TABS[key].name);
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const asDay = v => v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v);
  const asText = v => v instanceof Date ? Utilities.formatDate(v, tz, 'HH:mm') : String(v).trim();
  let settingsMemo = null;

  const rowsToOps = rows => rows.filter(r => r[0] !== '' && r[6]).map(r => {
    const op = JSON.parse(r[6]); op.seq = Number(r[0]); return op;
  });
  const readOps = (startRow) => {
    const sh = tab('ops'), last = sh.getLastRow();
    if (last < startRow) return [];
    return sh.getRange(startRow, 1, last - startRow + 1, 7).getValues();
  };
  const todayStartRow = () => Number(props.getProperty(`firstRow:${dayKey(Date.now())}`)) || 0;

  return {
    now: () => Date.now(),
    settings() {
      if (settingsMemo) return settingsMemo;
      const map = {};
      tab('settings').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) map[String(r[0]).trim()] = r[1]; });
      const times = asText(map.tourTimes || '').split(/[,\s]+/).filter(Boolean).map(t => t.length === 4 ? `0${t}` : t).sort();
      settingsMemo = {
        tourTimes: times.length ? times : CONFIG.tourTimes, joinWindowMin: Number(map.joinWindowMin) || CONFIG.joinWindowMin,
        autoSendTime: asText(map.autoSendTime || CONFIG.autoSendTime), reportEmail: String(map.reportEmail || '').trim(),
        adminCode: String(map.adminCode || '').trim(), mediaCode: String(map.mediaCode || '').trim(), phoneKey: String(map.phoneKey || '').trim(), salt: String(map.salt || '').trim(),
        pagesUrl: String(map.pagesUrl || '').trim().replace(/\/+$/, ''),
        tvTheme: ['light', 'dark'].includes(String(map.tvTheme || '').trim()) ? String(map.tvTheme).trim() : '', tvBright: String(map.tvBright || 'No').trim().toLowerCase() === 'yes',
        tvScheme: ['sun', 'forest'].includes(String(map.tvScheme || '').trim()) ? String(map.tvScheme).trim() : '',
        showMedia: String(map.showMedia || 'No').trim().toLowerCase() === 'yes', showPhotos: String(map.showPhotos || 'No').trim().toLowerCase() === 'yes',
      };
      return settingsMemo;
    },
    saveSettings(n) {
      const sh = tab('settings'), rows = sh.getDataRange().getValues();
      const set = (key, value) => { const i = rows.findIndex(r => String(r[0]).trim() === key); if (i > 0) sh.getRange(i + 1, 2).setValue(value); else sh.appendRow([key, value, SETTING_NOTES[key] || '']); };
      set('tourTimes', n.tourTimes.join(', ')); set('joinWindowMin', n.joinWindowMin); set('autoSendTime', n.autoSendTime); set('reportEmail', n.reportEmail);
      set('showMedia', n.showMedia ? 'Yes' : 'No'); set('showPhotos', n.showPhotos ? 'Yes' : 'No');
      settingsMemo = null;
    },
    guides() {
      return tab('guides').getDataRange().getValues().slice(1).filter(r => r[0] && r[1])
        .map(r => ({ id: String(r[0]).trim(), name: String(r[1]).trim(), code: String(r[2]).trim(), active: String(r[3]).trim().toLowerCase() !== 'no' }));
    },
    opsForDays(from, to) {
      return rowsToOps(readOps(2).filter(r => { const d = asDay(r[2]); return d >= from && d <= to; }));
    },
    opsSince(day, since) {
      const first = todayStartRow();
      if (day !== dayKey(Date.now())) return this.opsForDays(day, day).filter(op => op.seq > since);
      if (!first) return [];
      return rowsToOps(readOps(first).filter(r => asDay(r[2]) === day && Number(r[0]) > since));
    },
    uidsSince() {
      const sh = tab('ops'), last = sh.getLastRow(), seen = {};
      if (last < 2) return seen;
      const start = Math.max(2, last - 3000);
      sh.getRange(start, 4, last - start + 1, 1).getValues().forEach(r => { if (r[0]) seen[r[0]] = true; });
      return seen;
    },
    append(ops) {
      const sh = tab('ops');
      let seq = Number(props.getProperty('nextSeq')) || 1;
      const rows = ops.map(op => [seq++, new Date(), op.day, op.uid, op.type, op.actor, JSON.stringify(op)]);
      const start = sh.getLastRow() + 1;
      sh.getRange(start, 3, rows.length, 1).setNumberFormat('@');
      sh.getRange(start, 1, rows.length, 7).setValues(rows);
      props.setProperty('nextSeq', String(seq));
      const key = `firstRow:${dayKey(Date.now())}`;
      if (!props.getProperty(key)) props.setProperty(key, String(start));
    },
    withLock(fn) {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return fn(); } finally { lock.releaseLock(); }
    },
    // ---- TV messages, slides and guide photos (Promo tab columns A to F, Guides tab column E) ----
    saveLook(theme, bright, scheme) {
      const sh = tab('settings'), rows = sh.getDataRange().getValues();
      const set = (key, value) => { const i = rows.findIndex(r => String(r[0]).trim() === key); if (i > 0) sh.getRange(i + 1, 2).setValue(value); else sh.appendRow([key, value, SETTING_NOTES[key] || '']); };
      set('tvTheme', theme); set('tvBright', bright ? 'Yes' : 'No'); if (scheme) set('tvScheme', scheme);
      settingsMemo = null;
    },
    promoRows() {
      const sh = tab('promo');
      if (!sh || sh.getLastRow() < 2) return [];
      return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().map((r, i) => ({
        row: i + 2, message: String(r[0]).trim(), show: String(r[1]).trim().toLowerCase() === 'yes',
        from: r[2] ? asDay(r[2]) : '', until: r[3] ? asDay(r[3]) : '', order: Number(r[4]) || 99, img: String(r[5] || ''),
        replace: String(r[6] || '').trim().toLowerCase() === 'replace', video: String(r[7] || '').trim(), stills: String(r[8] || '').split(/[,\s]+/).filter(Boolean) }));
    },
    // Messages for the TV's bottom strip: rows without a picture. A row still holding a [PLACEHOLDER] is never shown.
    // replace: true means the message stands in for the tour banner; otherwise it takes its turn after it.
    promo(day) {
      return this.promoRows().filter(x => x.show && x.message && !x.img && !x.video && !/^\[[^\]]*\]$/.test(x.message))
        .filter(x => (!x.from || x.from <= day) && (!x.until || x.until >= day))
        .sort((a, b) => a.order - b.order).map(x => ({ text: x.message.slice(0, 120), replace: x.replace }));
    },
    mediaVersion() { return props.getProperty('mediaV') || '0'; },
    guidePhotos() {
      const sh = tab('guides'), out = {};
      if (!sh || sh.getLastRow() < 2) return out;
      sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(r => { if (r[0] && r[1] && String(r[3]).trim().toLowerCase() !== 'no' && r[4]) out[String(r[0]).trim()] = String(r[4]); });
      return out;
    },
    media(day) {
      const slides = this.promoRows().filter(x => x.show && (x.img || x.video) && (!x.from || x.from <= day) && (!x.until || x.until >= day))
        .sort((a, b) => a.order - b.order).map(x => ({ id: x.row, caption: x.message.slice(0, 120), img: x.img, ...(x.video ? { video: x.video, stills: x.stills } : {}) }));
      return { slides, photos: this.guidePhotos() };
    },
    mediaAdmin() {
      const photos = {};
      const sh = tab('guides');
      if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(r => { if (r[0]) photos[String(r[0]).trim()] = String(r[4] || ''); });
      return { items: this.promoRows(), guides: this.guides().map(g => ({ id: g.id, name: g.name, active: g.active, img: photos[g.id] || '' })) };
    },
    promoSave(it) {
      const sh = tab('promo');
      if (String(sh.getRange(1, 6).getValue()).trim() !== 'Image') sh.getRange(1, 6).setValue('Image').setFontWeight('bold');
      const row = it.row || sh.getLastRow() + 1;
      sh.getRange(row, 3, 1, 2).setNumberFormat('@');
      sh.getRange(row, 1, 1, 5).setValues([[it.message, it.show ? 'Yes' : 'No', it.from, it.until, it.order]]);
      if (it.img !== undefined) sh.getRange(row, 6).setValue(it.img);
      if (String(sh.getRange(1, 7).getValue()).trim() !== 'Strip') sh.getRange(1, 7).setValue('Strip').setFontWeight('bold');
      sh.getRange(row, 7).setValue(it.replace ? 'Replace' : 'Rotate');
      if (it.video) {
        if (String(sh.getRange(1, 8).getValue()).trim() !== 'Video') sh.getRange(1, 8, 1, 2).setValues([['Video', 'Stills']]).setFontWeight('bold');
        sh.getRange(row, 8, 1, 2).setValues([[it.video, it.stills.join(', ')]]);
      }
      props.setProperty('mediaV', String(Date.now()));
    },
    promoDelete(row) { tab('promo').deleteRow(row); props.setProperty('mediaV', String(Date.now())); },
    photoSave(guideId, img) {
      const sh = tab('guides');
      if (String(sh.getRange(1, 5).getValue()).trim() !== 'Photo') sh.getRange(1, 5).setValue('Photo').setFontWeight('bold');
      const rows = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
      const i = rows.findIndex(r => String(r[0]).trim() === guideId);
      if (i < 1) throw new Error('That guide is not in the Guides tab.');
      sh.getRange(i + 1, 5).setValue(img);
      props.setProperty('mediaV', String(Date.now()));
    },
    newToken: () => Utilities.getUuid().replace(/-/g, ''),
    tokenPut(token, hours, role) { cache.put(`adm:${token}`, role, Math.min(21600, hours * 3600)); },
    // '1' is a sign-in from before there were two codes: those were always the admin code.
    tokenRole(token) { const r = /^[a-f0-9]{32}$/.test(token) ? cache.get(`adm:${token}`) : ''; return r === '1' ? 'admin' : r === 'admin' || r === 'media' ? r : ''; },
    canVideo: () => !!props.getProperty('githubKey'),
    videoStore: (files, note) => siteCommit(files, [], note),
    videoRemove: paths => siteCommit([], paths.filter(p => /^assets\/media\/up-[\w-]+\.(mp4|jpg)$/.test(p)), 'media: remove a TV video'),
    sendReport(day, files, st, s) {
      const pdf = Utilities.newBlob(files.html, 'text/html', `tour-report-${day}.html`).getAs('application/pdf').setName(`tour-report-${day}.pdf`);
      const csv = Utilities.newBlob(files.csv, 'text/csv', `tour-report-${day}.csv`);
      MailApp.sendEmail({ to: st.reportEmail, subject: files.subject, htmlBody: files.html, attachments: [csv, pdf], name: 'Tour Timer' });
      const folder = reportFolder(day);
      [`tour-report-${day}.csv`, `tour-report-${day}.pdf`].forEach(name => { const it = folder.getFilesByName(name); while (it.hasNext()) it.next().setTrashed(true); });
      folder.createFile(csv); folder.createFile(pdf);
      writeDayViews(day, s);
    },
  };
}

// ---------- GitHub: saving a TV video with the site's own files ----------
// Uses a key that may only change this one repository. It is kept in the script's private properties, never in the Sheet or the code.
function github(path, method, body, key) {
  const r = UrlFetchApp.fetch(`https://api.github.com/repos/${SITE_REPO}${path}`, githubRequest(method, body, key)), code = r.getResponseCode();
  if (code >= 300) { const e = new Error(githubProblem(code)); e.code = code; throw e; }
  return JSON.parse(r.getContentText() || '{}');
}
function githubRequest(method, body, key) {
  const o = { method: method || 'get', muteHttpExceptions: true, headers: { Authorization: `Bearer ${key || PropertiesService.getScriptProperties().getProperty('githubKey')}`, Accept: 'application/vnd.github+json' } };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  return o;
}
function githubProblem(code) {
  if (code === 401) return 'GitHub did not accept the key. It may have expired: make a new one and use Connect video upload in the Tour Timer menu.';
  if (code === 403 || code === 404) return 'The GitHub key is not allowed to save files to this site. It needs Contents: Read and write.';
  return `GitHub could not save the video (answer ${code}). Try again in a few minutes.`;
}
// Adds and removes files in one step, so the site is rebuilt once. Only ever touches assets/media/.
function siteCommit(files, remove, note) {
  if (!files.length && !remove.length) return;
  if (![...files.map(f => f.path), ...remove].every(p => /^assets\/media\/[\w.-]+$/.test(p))) throw new Error('Only files in assets/media can be changed.');
  const blobs = files.map(f => github('/git/blobs', 'post', { content: f.data, encoding: 'base64' }).sha);
  const tree = [...files.map((f, i) => ({ path: f.path, mode: '100644', type: 'blob', sha: blobs[i] })), ...remove.map(path => ({ path, mode: '100644', type: 'blob', sha: null }))];
  for (let attempt = 1; ; attempt++) {
    const head = github(`/git/ref/heads/${SITE_BRANCH}`).object.sha, base = github(`/git/commits/${head}`).tree.sha;
    const next = github('/git/trees', 'post', { base_tree: base, tree }).sha, who = { name: 'Tour Timer admin page', email: 'tour-timer@users.noreply.github.com' };
    const commit = github('/git/commits', 'post', { message: note, tree: next, parents: [head], author: who, committer: who }).sha;
    try { github(`/git/refs/heads/${SITE_BRANCH}`, 'patch', { sha: commit }); return; }
    catch (e) { if (e.code !== 422 || attempt >= 3) throw e; }   // someone else saved at the same moment: build on their change
  }
}
// Menu: paste the key once. It is checked before it is kept.
function connectVideoUpload() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const a = ui.prompt('Connect video upload', 'Paste the GitHub key here and click OK. It is checked, then kept in the script, not in this Sheet.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const key = a.getResponseText().trim();
  if (!/^(github_pat_|ghp_)\w{20,}$/.test(key)) return ui.alert('That does not look like a GitHub key', 'A key starts with github_pat_. Copy it again from GitHub and try once more. Nothing was changed.', ui.ButtonSet.OK);
  try {
    github('/git/blobs', 'post', { content: 'Tour Timer key check', encoding: 'utf-8' }, key);   // a loose scrap of text: proves the key may save, and changes nothing on the site
  } catch (e) { return ui.alert('The key did not work', `${e.message}\n\nNothing was changed.`, ui.ButtonSet.OK); }
  props.setProperty('githubKey', key);
  ui.alert('Video upload is connected', 'The key works and is saved. You can close the GitHub page now.', ui.ButtonSet.OK);
}
// Menu: a code for someone who stands in. It opens only the TV media part of the admin page.
function newMediaCode() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Make a new media code?', 'It opens only the TV media part of the admin page: messages, pictures, videos and guide photos. An earlier media code stops working.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.settings.name), rows = sh.getDataRange().getValues(), value = k => { const r = rows.find(x => String(x[0]).trim() === k); return r ? String(r[1]).trim() : ''; };
  let code; do { code = randomDigits(6); } while (code === value('adminCode'));
  const i = rows.findIndex(r => String(r[0]).trim() === 'mediaCode');
  if (i > 0) sh.getRange(i + 1, 2).setValue(code); else sh.appendRow(['mediaCode', code, SETTING_NOTES.mediaCode]);
  ui.alert('Media code', `The new media code is ${code}.\n\nIt is also in the Settings tab. Give it only to the person standing in, and make a new one when they are done.`, ui.ButtonSet.OK);
}

// Reports are filed in Drive as Tour Timer reports / year / month.
function reportFolder(day) {
  const [y, m] = day.split('-');
  const sub = (parent, name) => { const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name); return it.hasNext() ? it.next() : (parent ? parent.createFolder(name) : DriveApp.createFolder(name)); };
  return sub(sub(sub(null, REPORT_FOLDER), y), `${m} ${MONTHS[Number(m) - 1]}`);
}

// Rewrites one day's rows in the readable Tours and Change log tabs.
function writeDayViews(day, s) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), tz = Session.getScriptTimeZone();
  const v = dayViewRows(s, day);
  [[TABS.tours, v.tours], [TABS.log, v.changes]].forEach(([def, rows]) => {
    const sh = ss.getSheetByName(def.name);
    const all = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, def.head.length).getValues() : [];
    const keep = all.filter(r => (r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0])) !== day);
    const out = keep.concat(rows).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    if (all.length) sh.getRange(2, 1, all.length, def.head.length).clearContent();
    if (out.length) { sh.getRange(2, 1, out.length, def.head.length).setNumberFormat('@').setValues(out); }
  });
}

// ---------- the daily trigger ----------
function autoReport() {
  const res = apiAutoReport(sheetStore());
  if (!res.ok) console.warn(`Daily report not sent: ${res.error}`);
}

// ---------- menu ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tour Timer')
    .addItem('1. Set up this Sheet', 'setupSheet')
    .addItem('2. Turn on the daily report', 'installTriggers')
    .addItem('Show the TV, phone and admin links', 'showLinks')
    .addSeparator()
    .addItem('Send today’s report now', 'sendReportNow')
    .addItem('Load two weeks of sample history', 'loadSampleHistory')
    .addItem('Remove the sample history', 'removeSampleHistory')
    .addItem('Make a new phone link (lost phone)', 'newPhoneKey')
    .addSeparator()
    .addItem('Make a media code (stand-in)', 'newMediaCode')
    .addItem('Connect video upload', 'connectVideoUpload')
    .addToUi();
}

function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), ui = SpreadsheetApp.getUi();
  Object.keys(TABS).forEach(key => {
    const def = TABS[key];
    let sh = ss.getSheetByName(def.name);
    if (!sh) sh = ss.insertSheet(def.name);
    if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, def.head.length).setValues([def.head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  });
  const ops = ss.getSheetByName(TABS.ops.name);
  ops.getRange('C:C').setNumberFormat('@');
  if (!ops.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) ops.protect().setDescription('Tour Timer data: do not edit or delete rows').setWarningOnly(true);
  const guides = ss.getSheetByName(TABS.guides.name);
  guides.getRange('A:C').setNumberFormat('@');
  if (guides.getLastRow() < 2) guides.getRange(2, 1, SAMPLE_GUIDES.length, 4).setValues(SAMPLE_GUIDES);
  const promo = ss.getSheetByName(TABS.promo.name);
  if (promo.getLastRow() < 2 && SAMPLE_PROMO.length) promo.getRange(2, 1, SAMPLE_PROMO.length, 5).setValues(SAMPLE_PROMO);
  const settings = ss.getSheetByName(TABS.settings.name);
  settings.getRange('B:B').setNumberFormat('@');
  const have = settings.getDataRange().getValues().map(r => String(r[0]).trim());
  const defaults = { tourTimes: CONFIG.tourTimes.join(', '), joinWindowMin: String(CONFIG.joinWindowMin), autoSendTime: CONFIG.autoSendTime,
    reportEmail: Session.getActiveUser().getEmail() || '', adminCode: randomDigits(6), phoneKey: randomKey(24), salt: randomKey(16), pagesUrl: '', showMedia: 'No', showPhotos: 'No' };
  Object.keys(defaults).filter(k => !have.includes(k)).forEach(k => settings.appendRow([k, defaults[k], SETTING_NOTES[k]]));
  ['Tours', 'Change log'].forEach(n => ss.getSheetByName(n).getRange('A:A').setNumberFormat('@'));
  const blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
  const tz = Session.getScriptTimeZone();
  ui.alert('Tour Timer is set up',
    `Tabs created: Ops, Guides, Settings, Promo, Tours, Change log.\n\nThe admin code is in the Settings tab. The four guides are sample names with sample codes: change them in the Guides tab when you go live.\n\n${tz === 'Africa/Johannesburg' ? 'Time zone: Johannesburg. Good.' : `Warning: the script time zone is ${tz}. Set it to (GMT+02:00) Johannesburg in Project Settings, or tour times will be wrong.`}\n\nNext: Tour Timer menu > 2. Turn on the daily report.`, ui.ButtonSet.OK);
}

function installTriggers() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'autoReport').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('autoReport').timeBased().everyMinutes(15).create();
  const st = sheetStore().settings();
  SpreadsheetApp.getUi().alert('Daily report is on', `The report sends itself once a day at or soon after ${st.autoSendTime} to ${st.reportEmail || '(no address set: add one in Settings)'}.`, SpreadsheetApp.getUi().ButtonSet.OK);
}

function showLinks() {
  const st = sheetStore().settings(), ui = SpreadsheetApp.getUi();
  if (!st.pagesUrl) { ui.alert('Add the pages address first', 'Put your GitHub Pages address in the pagesUrl row of the Settings tab, then try again.', ui.ButtonSet.OK); return; }
  const key = encodeURIComponent(st.phoneKey), b = st.pagesUrl;
  const links = [['TV', `${b}/tv.html`], ['Start point phone', `${b}/phone.html?key=${key}#start`], ['End point phone', `${b}/phone.html?key=${key}#end`], ['Admin', `${b}/admin.html`]];
  const html = HtmlService.createHtmlOutput(`<div style="font-family:Arial,sans-serif;font-size:13px">${links.map(([n, u]) => `<p><b>${n}</b><br><input style="width:100%" readonly value="${u}" onclick="this.select()"></p>`).join('')}
    <p>Open each link on its device and bookmark it, or add it to the home screen. The phone links contain a secret key: don't share them outside the team.</p></div>`).setWidth(560).setHeight(360);
  ui.showModalDialog(html, 'Tour Timer links');
}

function sendReportNow() {
  const store = sheetStore(); loadGuides(store);
  const res = sendDailyReport(store, dayKey(Date.now()), false);
  SpreadsheetApp.getUi().alert(res.ok ? `Report sent to ${res.sentTo}.` : res.error);
}

function loadSampleHistory() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Load sample history?', 'This adds two weeks of made-up tours before today, using the guides in the Guides tab, so the admin report has something to show. Use it on a test Sheet only.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const store = sheetStore(); loadGuides(store);
  if (CONFIG.guides.length < 2) { ui.alert('Add at least two active guides in the Guides tab first.'); return; }
  const existing = store.uidsSince();
  if (existing['sample-1']) { ui.alert('Sample history is already loaded.'); return; }
  const ops = sampleOps(dayKey(Date.now()));
  store.withLock(() => store.append(ops));
  ui.alert(`Loaded ${ops.length} sample changes.`);
}

function removeSampleHistory() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Remove the sample history?', 'This deletes only the made-up sample rows from the Ops tab.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.ops.name);
  sheetStore().withLock(() => {
    const vals = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues() : [];
    const keep = vals.filter(r => !String(r[3]).startsWith('sample-'));
    if (vals.length) sh.getRange(2, 1, vals.length, 7).clearContent();
    if (keep.length) sh.getRange(2, 1, keep.length, 7).setValues(keep);
    // Today's first row moves when rows above it are removed.
    const props = PropertiesService.getScriptProperties(), today = dayKey(Date.now());
    const i = keep.findIndex(r => r[1] instanceof Date && dayKey(r[1].getTime()) === today);
    if (i >= 0) props.setProperty(`firstRow:${today}`, String(i + 2)); else props.deleteProperty(`firstRow:${today}`);
    ui.alert(`Removed ${vals.length - keep.length} sample rows.`);
  });
}

function newPhoneKey() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Make a new phone link?', 'Both phones stop working until they open the new links. Use this if a phone is lost or a link was shared.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TABS.settings.name), rows = sh.getDataRange().getValues();
  const i = rows.findIndex(r => String(r[0]).trim() === 'phoneKey');
  sh.getRange(i + 1, 2).setValue(randomKey(24));
  showLinks();
}

function randomKey(n) { const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function randomDigits(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }
