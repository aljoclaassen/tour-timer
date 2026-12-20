/* Tour Timer, simple phone: one screen for the start point. Pick the day's pattern, tap a name, change the time if needed, start.
   Loaded by simple.html before app.js. It reuses app.js for syncing and saving (dispatch, queue, phoneState), so it works without signal.
   No codes: tapping a name is all it takes, and the change log records the name tapped. */

const sp = { guide: null, slot: null, guests: '', lookOpen: false, leftOpen: false, leftAt: '', timeDraft: '', moreOpen: false };   // the last name tapped, a time chosen before anyone is on the tour, and the optional guest count

function renderSimple(el) {
  const s = phoneState(), t = now(), date = dayKey(t), v = simpleView(s, date, t), pat = currentPattern(s, date);
  const slot = v.tour ? v.slot : (sp.slot || v.slot);
  const guide = v.tour ? v.tour.guideId : null;
  const focusId = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
  const patBtn = k => `<button type="button" class="btn" id="sp-pat-${k}" data-sact="pattern" data-v="${k}" aria-pressed="${pat === k}">${PATTERNS[k]}</button>`;
  const nameBtn = g => `<button type="button" class="btn sp-name" id="sp-g-${g.id}" data-sact="guide" data-v="${g.id}" aria-pressed="${guide === g.id}"><span class="sp-dot" aria-hidden="true">${esc(g.name.charAt(0).toUpperCase())}</span><span>${esc(g.name)}</span></button>`;
  const pats = `<div class="sp-pats" role="group" aria-labelledby="sp-pat-lbl">${['hourly', 'half', 'busy'].map(patBtn).join('')}</div>`;
  const step = (n, text, done) => `<li class="${done ? 'done' : ''}"><span class="sp-n" aria-hidden="true">${done ? '✓' : n}</span>${text}</li>`;
  const who = guide ? `With <strong>${esc(guideName(guide))}</strong>` : slot ? 'Nobody yet' : 'No tour time set';
  el.innerHTML = `<div class="ph-head"><h2>Tour timer</h2>${netPill()}</div>${envTag()}
    <p class="sp-meta">${fmtDate(date)} · <span class="num">${fmtTime(t)}</span></p>
    ${pat ? '' : `<div class="stack sp-first"><span class="sp-lbl" id="sp-pat-lbl">First, choose today's tour times</span>${pats}</div>`}
    <ol class="sp-steps" aria-label="How to start a tour">
      ${step(1, 'Tap your name', !!guide)}${step(2, 'Count guests (optional)', false)}${step(3, 'Tap Start now when you leave', false)}</ol>
    <div class="sp-next" aria-live="polite">
      <span class="sp-lbl">Next tour</span>
      <span class="sp-time num" id="sp-time-show">${slot || '--:--'}</span>
      <span id="sp-who">${who}</span>
    </div>
    <div class="stack"><span class="sp-lbl" id="sp-who-lbl">${slot ? `1. Tap your name to take the ${esc(slot)} tour` : '1. Tap your name'}</span>
      <div class="sp-names" role="group" aria-labelledby="sp-who-lbl">${CONFIG.guides.map(nameBtn).join('')}</div></div>
    <div class="field"><label class="sp-lbl" for="sp-guests">2. Guests (optional)</label>
      <input id="sp-guests" type="number" inputmode="numeric" min="0" max="${CONFIG.maxGuests}" value="${esc(sp.guests)}"></div>
    ${lastStartHtml(s, date, t)}
    <details class="sp-more"${sp.moreOpen ? ' open' : ''}><summary>More: change the time, cancel, already left, tour times, TV</summary>
      <div class="stack">
        <div class="field"><label class="sp-lbl" for="sp-time">Change the time</label>
          <div class="row-flex"><input id="sp-time" type="time" value="${esc(sp.timeDraft || slot || '')}"><button type="button" class="btn" id="sp-settime" data-sact="settime">Set time</button></div>
          <span class="hint">Latest possible: ${CONFIG.latestTour}.</span></div>
        ${v.tour ? `<div class="field"><span class="sp-lbl">Already left without tapping Start?</span>
          <div class="row-flex"><input id="sp-left" type="time" max="${fmtTime(t)}" value="${esc(sp.leftAt)}" aria-label="Time the tour left">
            <button type="button" class="btn" id="sp-startat" data-sact="startat">Start at this time</button></div>
          <span class="hint">Up to ${CONFIG.startBackMin / 60} hours back. The TV's join time counts from it.</span></div>
          <button type="button" class="btn" id="sp-cancel" data-sact="cancel">Cancel the ${esc(v.tour.slot)} tour</button>` : ''}
        ${pat ? `<div class="stack"><span class="sp-lbl" id="sp-pat-lbl">Today's tour times</span>${pats}</div>` : ''}
        ${lookHtml(s)}
      </div></details>
    <div class="sp-bar"><button type="button" class="btn primary sp-start" id="sp-start" data-sact="start"${v.tour ? '' : ' disabled'}>${v.tour ? `3. Start now · ${esc(v.tour.slot)} with ${esc(guideName(v.tour.guideId))}` : 'Tap your name first'}</button></div>`;
  if (focusId) { const f = document.getElementById(focusId); if (f) f.focus(); }
}
// The latest tour started on this day within undoStartMin, so a start made by mistake can be taken back.
function lastStarted(s, date, t) {
  return s.tours.filter(x => x.date === date && x.status === 'running' && x.start && t - x.start <= CONFIG.undoStartMin * MIN)
    .sort((a, b) => b.start - a.start)[0] || null;
}
function lastStartHtml(s, date, t) {
  const x = lastStarted(s, date, t);
  if (!x) return '';
  return `<div class="sp-last"><span class="small">Left at <strong class="num">${fmtTime(x.start)}</strong>: ${esc(tourLabel(x))} with ${esc(guideName(x.guideId))}</span>
    <button type="button" class="btn small" id="sp-unstart" data-sact="unstart" data-id="${esc(x.id)}">Undo start</button></div>`;
}
// TV screen look, tucked away at the bottom so it is not tapped by accident. Saved like any other change, so it works without signal.
function lookHtml(s) {
  const st = s.settings || {}, cur = s.look || { theme: st.tvTheme || CONFIG.tvTheme, bright: st.tvTheme ? !!st.tvBright : !!CONFIG.tvBright };
  const b = (id, label, on, theme, bright) => `<button type="button" class="btn small" id="${id}" data-sact="look" data-theme="${theme}" data-bright="${bright}" aria-pressed="${on}">${label}</button>`;
  return `<div class="stack sp-look"><span class="sp-lbl">TV screen</span>
    <div class="row-flex">${b('sp-look-light', 'Light', cur.theme !== 'dark', 'light', cur.bright)}${b('sp-look-dark', 'Dark', cur.theme === 'dark', 'dark', cur.bright)}
      ${b('sp-look-bright', cur.bright ? 'Bright: on' : 'Bright: off', cur.bright, cur.theme === 'dark' ? 'dark' : 'light', !cur.bright)}</div>
    <span class="hint">Changes the TV within a minute. Bright makes the type heavier for sun or glare.</span></div>`;
}

document.addEventListener('input', e => { if (e.target.id === 'sp-guests') sp.guests = e.target.value; if (e.target.id === 'sp-left') sp.leftAt = e.target.value; if (e.target.id === 'sp-time') sp.timeDraft = e.target.value; });
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('sp-more')) sp.moreOpen = e.target.open; }, true);

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-sact]');
  if (!b || typeof renderSimple !== 'function') return;
  const s = phoneState(), t = now(), date = dayKey(t), v = simpleView(s, date, t), act = b.dataset.sact;
  const actor = (v.tour && v.tour.guideId) || sp.guide || 'admin';
  if (act === 'look') { sp.moreOpen = true; dispatch({ type: 'look', actor: sp.guide || 'admin', theme: b.dataset.theme, bright: b.dataset.bright === 'true' }); toast('TV look saved. The TV changes within a minute.'); return; }
  if (act === 'pattern') { dispatch({ type: 'pattern', actor: sp.guide || 'admin', date, pattern: b.dataset.v }); return; }
  if (act === 'guide') {
    const id = b.dataset.v; sp.guide = id;
    if (v.tour) {
      if (v.tour.guideId === id) { renderSimple(document.getElementById('phone')); return; }
      const was = guideName(v.tour.guideId);
      dispatch({ type: 'assign', actor: id, tourId: v.tour.id, to: id });
      toast(`The ${v.tour.slot} tour is now ${guideName(id)}'s (was ${was}). Tap ${was} to change it back.`);
      return;
    }
    const slot = sp.slot || v.slot;
    if (!slot) { toast('Set a time first.'); return; }
    sp.slot = null;
    dispatch({ type: 'claim', actor: id, tourId: newId('t'), date, slot });
    toast(`${guideName(id)} has the ${slot} tour. Tap Start now when you leave.`);
    return;
  }
  if (act === 'settime') {
    const val = document.getElementById('sp-time').value;
    if (!HM_RE.test(val)) { toast('Enter a time, for example 10:45.'); return; }
    if (val > CONFIG.latestTour) { toast(`The latest tour time is ${CONFIG.latestTour}.`); return; }
    if (v.tour) {
      if (val === v.tour.slot) return;
      const other = slotTour(s, date, val);
      if (other) { toast(`${val} is already ${guideName(other.guideId)}'s tour. Choose another time, or change that tour first.`); return; }
      sp.timeDraft = '';
      dispatch({ type: 'retime', actor, tourId: v.tour.id, slot: val });
      toast(`The tour is now at ${val}.`);
    } else { sp.slot = val; sp.timeDraft = ''; renderSimple(document.getElementById('phone')); }
    return;
  }
  if (act === 'unstart') {
    const x = s.tours.find(y => y.id === b.dataset.id);
    if (!x || x.status !== 'running') return;
    if (!confirm(`Undo the start of the ${tourLabel(x)}? It goes back to waiting at its time, with ${guideName(x.guideId)}.`)) return;
    dispatch({ type: 'unstart', actor: x.guideId, tourId: x.id });
    toast('Start undone. Change the time, the guide, or cancel the tour if needed.');
    return;
  }
  if (act === 'cancel') {
    if (!v.tour) return;
    if (!confirm(`Cancel the ${v.tour.slot} tour with ${guideName(v.tour.guideId)}? The time and the guide are free again.`)) return;
    dispatch({ type: 'cancel', actor: v.tour.guideId, tourId: v.tour.id });
    sp.guide = null; sp.moreOpen = false;
    toast('Tour cancelled. The time and the guide are free again.');
    return;
  }
  if (act === 'start' || act === 'startat') {
    if (!v.tour) return;
    let when = t;
    if (act === 'startat') {
      const val = document.getElementById('sp-left').value;
      if (!HM_RE.test(val)) { toast('Enter the time the tour left, for example 09:32.'); return; }
      when = at(date, val);
      if (when > t) { toast('That time has not happened yet. Use Start now.'); return; }
      if (t - when > CONFIG.startBackMin * MIN) { toast(`That is more than ${CONFIG.startBackMin / 60} hours ago. Ask the admin to correct it.`); return; }
    }
    const op = { type: 'start', actor: v.tour.guideId, tourId: v.tour.id, time: when, startFrom: 'start' };
    const g = sp.guests.trim();
    if (g !== '') { const n = Number(g); if (!Number.isInteger(n) || n < 0 || n > CONFIG.maxGuests) { toast(`Guests must be a whole number from 0 to ${CONFIG.maxGuests}.`); return; } op.pub = n; }
    sp.guests = ''; sp.leftAt = ''; sp.moreOpen = false;
    dispatch(op);
    toast(`Started at ${fmtTime(when)} with ${guideName(v.tour.guideId)}.`);
  }
});
