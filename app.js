// Slice 2: Done button + saving to localStorage.

const MINI_COUNT = 3;                       // exercises in a mini session
const LOCALE = "en-GB";                      // language for all dates (try "en-US" for Dec 13 style)
const STORAGE_KEY = "gymbuddy.log";
const GOAL_KEY = "gymbuddy.goal";
const DRAFT_KEY = "gymbuddy.draft";         // today's weights/reps, before the session is logged
const POINTS = { mini: 10, full: 30 };      // a full session counts 3x a mini. Change freely!

const state = {
  mode: "mini",                             // "mini" or "full"
  openDates: new Set(),                     // Log rows that are expanded (by date), kept across re-renders
  savedDate: null,                          // Log row that was just saved, to show "Saved." once
  view: "today",                            // "today", "log", "exercises", "history" or "settings"
  settingsFrom: "today",                    // the view Settings' Back button returns to
  historyFrom: "today",                     // the view History's Back button returns to
};

// ---------- Saving and loading ----------
// The log is a LIST of entries, e.g.
// { date: "2026-12-13", sessionId: "legs", mode: "mini",
//   planned: ["goblet-squat", "lunge", "plank"],                        // exercise ids for that mode
//   results: { "goblet-squat": { done: true, sets: [ ... ] } } }       // draft results, planned ids only
// Older entries (and missed days added from the Log tab) have only date, sessionId and mode.
function loadLog() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (e) {
    return [];   // nothing saved yet, or the data was unreadable
  }
}

function saveLog(log) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
  } catch (e) {
    alert("Could not save your workout. Is private browsing turned on?");
  }
}

// ---------- Goal ----------
function loadGoalId() {
  try {
    return localStorage.getItem(GOAL_KEY) || "fitness";
  } catch (e) {
    return "fitness";
  }
}

function saveGoalId(id) {
  try {
    localStorage.setItem(GOAL_KEY, id);
  } catch (e) { /* not critical: we just fall back to the default goal */ }
}

function currentGoal() {
  return GOALS.find(g => g.id === loadGoalId()) || GOALS[0];
}

function schemeText() {
  const g = currentGoal();
  return `${g.sets[state.mode]} sets of ${g.reps} reps, rest ${g.rest}`;
}

// Any date as "YYYY-MM-DD" in YOUR timezone (used as the unique key for a day).
function dateKey(d) {
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayKey() {
  return dateKey(new Date());
}

// Count consecutive days with a logged session, going backwards from today.
// If today isn't logged yet, the streak is still alive: we start from yesterday.
function calcStreak(log) {
  const days = new Set(log.map(entry => entry.date));
  const d = new Date();
  if (!days.has(dateKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(dateKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);   // step back one calendar day
  }
  return streak;
}

// ---------- Draft: today's weights and reps ----------
// Saved under DRAFT_KEY so a page refresh doesn't lose anything. Looks like:
// { date: "2026-12-13",
//   results: { "goblet-squat": { done: true, sets: [ { type: "normal", weight: 20, reps: 10, seconds: null } ] } } }
// "sets" is a LIST even though the screen shows one set for now,
// so we can add more sets later without changing this format.
// Every set's "type" is "normal" for now; other kinds (warm-up, drop set...) come later.
function loadDraft() {
  let draft = null;
  try {
    draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
  } catch (e) { /* unreadable: start fresh below */ }
  // No draft, or it's from another day? Then start a new, empty one for today.
  if (!draft || draft.date !== todayKey() || !draft.results) {
    draft = { date: todayKey(), results: {} };
  }
  return draft;
}

function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (e) { /* not critical: values just won't survive a refresh */ }
}

// The result for one exercise. If nothing is saved yet, an empty, not-done one.
function getResult(draft, exerciseId) {
  const result = draft.results[exerciseId] ||
    { done: false, sets: [{ type: "normal", weight: null, reps: null, seconds: null }] };
  // Drafts saved before the rename used "locked" and had no set "type": upgrade them.
  if ("locked" in result) {
    result.done = Boolean(result.locked);
    delete result.locked;
  }
  result.sets.forEach(set => { if (!set.type) set.type = "normal"; });
  return result;
}

// Turn what was typed into a number, or null if it's empty or not a number.
// Accepts a comma too ("22,5"), because many phone keypads show one.
function toNumber(text) {
  const cleaned = String(text).trim().replace(",", ".");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

// Which fields an exercise needs, based on its "track" type.
function fieldsFor(track) {
  if (track === "weight") return ["weight", "reps"];
  if (track === "time") return ["seconds"];
  return ["reps"];   // "reps"
}

// Text and keypad for each field. "decimal" shows a keypad WITH a dot/comma
// (for 22.5 kg), "numeric" shows only digits.
const FIELD_INFO = {
  weight:  { label: "Weight (kg)", inputmode: "decimal" },
  reps:    { label: "Reps",        inputmode: "numeric" },
  seconds: { label: "Seconds",     inputmode: "numeric" },
};

// True when every field this exercise needs has a number above 0.
function isComplete(exerciseId, set) {
  return fieldsFor(findExercise(exerciseId).track).every(field => set[field] > 0);
}

function tickButton(exerciseId) {
  return document.querySelector(`button[data-action="tick"][data-id="${exerciseId}"]`);
}

// ---------- History: what you did for an exercise on earlier days ----------
// Returns every logged result for one exercise, NEWEST FIRST, like:
//   [ { date: "2026-12-04", sets: [ { type: "normal", weight: 20, reps: 10, seconds: null } ] }, ... ]
// Only entries where the exercise was ticked "done" count; skipped or
// half-typed exercises are left out. Old entries without "results" are skipped too.
function getExerciseHistory(exerciseId) {
  return loadLog()
    .filter(entry => entry.results && entry.results[exerciseId] && entry.results[exerciseId].done)
    .sort((a, b) => b.date.localeCompare(a.date))   // "YYYY-MM-DD" sorts correctly as text
    .map(entry => ({ date: entry.date, sets: entry.results[exerciseId].sets }));
}

// The first set from the most recent time this exercise was done, or null.
function lastSet(exerciseId) {
  const last = getExerciseHistory(exerciseId)[0];
  return last && last.sets && last.sets[0] ? { date: last.date, set: last.sets[0] } : null;
}

// "Last time: 20 kg × 10 (Fri 4 Dec)" under an exercise, or nothing without history.
function lastTimeHtml(ex) {
  const last = lastSet(ex.id);
  if (!last) return "";
  const s = last.set;
  let text = `${s.reps} reps`;
  if (ex.track === "weight") text = `${s.weight} kg × ${s.reps}`;
  if (ex.track === "time") text = `${s.seconds} sec`;
  const day = parseDateKey(last.date)
    .toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" });
  return `<span class="last-time">Last time: ${text} (${day})</span>`;
}

// Autofill: if this exercise has nothing in today's draft yet, the numbers to
// show from last time (first set), or null. These are only SHOWN, not saved:
// they go into the draft when you edit a field or tick the exercise.
function prefillFor(exerciseId, result) {
  if (result.done) return null;
  const fields = fieldsFor(findExercise(exerciseId).track);
  if (fields.some(field => result.sets[0][field] !== null)) return null;   // never overwrite the draft
  const last = lastSet(exerciseId);
  return last ? last.set : null;
}

// Called on every keystroke: store the typed value right away,
// so it survives switching Mini/Full and a page refresh.
// We store EVERY field of the exercise as it is on screen, so prefilled
// numbers in the other fields become real values the moment you edit one.
// We don't redraw the list here (that would kick the cursor out of the field),
// we only switch the tick button on or off.
function updateDraftValue(exerciseId) {
  const draft = loadDraft();
  const result = getResult(draft, exerciseId);
  if (result.done) return;   // read-only while ticked
  document.querySelectorAll(`input[data-id="${exerciseId}"][data-field]`).forEach(input => {
    result.sets[0][input.dataset.field] = toNumber(input.value);
    input.classList.remove("prefilled");   // edited: no longer shown lighter
  });
  draft.results[exerciseId] = result;
  saveDraft(draft);
  const tick = tickButton(exerciseId);
  if (tick) tick.disabled = !isComplete(exerciseId, result.sets[0]);
}

// The tick button: mark done (inputs become read-only), or untick to edit again.
// Ticking only works when every needed field is filled in.
function toggleDone(exerciseId) {
  const draft = loadDraft();
  const result = getResult(draft, exerciseId);
  // Ticking a prefilled exercise: last time's numbers become today's.
  const prefill = prefillFor(exerciseId, result);
  if (prefill) {
    fieldsFor(findExercise(exerciseId).track)
      .forEach(field => { result.sets[0][field] = prefill[field] ?? null; });
  }
  if (!result.done && !isComplete(exerciseId, result.sets[0])) return;
  result.done = !result.done;
  draft.results[exerciseId] = result;
  saveDraft(draft);
  render();
  // The list was redrawn, so put focus back on the same tick button.
  const tick = tickButton(exerciseId);
  if (tick) tick.focus();
}

// The HTML under one exercise: its input fields plus one tick button.
// When done, the inputs are read-only and dimmed.
// Prefilled values (from last time) get the "prefilled" class: shown lighter.
function trackerHtml(ex, draft) {
  const result = getResult(draft, ex.id);
  const done = result.done;
  const prefill = prefillFor(ex.id, result);
  const set = prefill || result.sets[0];   // what to show in the fields

  const inputs = fieldsFor(ex.track).map(field => {
    const value = set[field] ?? null;
    const cls = prefill && value !== null ? ` class="prefilled"` : "";
    return `
    <label class="field">${FIELD_INFO[field].label}
      <input type="text" inputmode="${FIELD_INFO[field].inputmode}" autocomplete="off"${cls}
             data-id="${ex.id}" data-field="${field}" ${done ? "readonly" : ""}
             value="${value === null ? "" : value}">
    </label>`;
  }).join("");

  // A prefilled exercise counts as filled in, so it can be ticked in one tap.
  const disabled = !done && !isComplete(ex.id, set);
  return `<div class="tracker${done ? " is-done" : ""}">
    ${inputs}
    <button class="btn-tick" data-action="tick" data-id="${ex.id}"
            aria-pressed="${done}" aria-label="${ex.name} done" ${disabled ? "disabled" : ""}>✓</button>
  </div>`;
}

function todaysEntry() {
  return loadLog().find(entry => entry.date === todayKey());
}

// The exercise ids planned for a session in a mode: mini is the first MINI_COUNT.
function plannedIds(session, mode) {
  return mode === "mini" ? session.exercises.slice(0, MINI_COUNT) : session.exercises;
}

// How many of these exercise ids are ticked in a results object.
function countDone(ids, results) {
  return ids.filter(id => results && results[id] && results[id].done).length;
}

// Share of planned exercises that were ticked, 0 to 1.
// Entries without "planned" (from before this feature) count as complete.
function completion(entry) {
  if (!entry.planned) return 1;
  if (entry.planned.length === 0) return 0;
  return countDone(entry.planned, entry.results) / entry.planned.length;
}

// Points are DERIVED from mode and completion every time, never stored.
function entryPoints(entry) {
  return Math.round(POINTS[entry.mode] * completion(entry));
}

function markDone() {
  if (todaysEntry()) return;   // already logged today, so do nothing
  const session = getTodaysSession();
  const planned = plannedIds(session, state.mode);
  const draft = loadDraft();
  if (countDone(planned, draft.results) === 0) return;   // need at least one tick
  // Keep only the results of exercises planned for this mode.
  const results = {};
  planned.forEach(id => {
    if (draft.results[id]) results[id] = getResult(draft, id);
  });
  const log = loadLog();
  log.push({ date: todayKey(), sessionId: session.id, mode: state.mode, planned, results });
  saveLog(log);
  try {
    localStorage.removeItem(DRAFT_KEY);   // today's draft is now in the log
  } catch (e) { /* not critical */ }
  render();
}

// ---------- Picking today's workout ----------
function sessionForDate(date) {
  const localMs = date.getTime() - date.getTimezoneOffset() * 60000;
  const dayNumber = Math.floor(localMs / 86400000);
  return SESSIONS[dayNumber % SESSIONS.length];
}

function getTodaysSession() {
  return sessionForDate(new Date());
}

function findExercise(id) {
  return EXERCISES.find(ex => ex.id === id);
}

// ---------- Log: edit, delete, add a missed day ----------
const cap = word => word.charAt(0).toUpperCase() + word.slice(1);

// "2026-12-13" -> a Date at local midnight. (new Date("2026-12-13") would
// be read as UTC and can land on the wrong day, so we build it ourselves.)
function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Switch an entry between mini and full. If the entry has a "planned" list,
// recompute it for the new mode; existing results are kept as they are.
function switchMode(date) {
  const log = loadLog().map(e => {
    if (e.date !== date) return e;
    const mode = e.mode === "mini" ? "full" : "mini";
    const session = SESSIONS.find(s => s.id === e.sessionId);
    if (!e.planned || !session) return { ...e, mode };
    return { ...e, mode, planned: plannedIds(session, mode) };
  });
  saveLog(log);
  render();
}

function deleteEntry(date) {
  saveLog(loadLog().filter(e => e.date !== date));
  render();
}

// Yesterday up to 3 days ago, skipping days that are already logged.
function missedDayOptions() {
  const logged = new Set(loadLog().map(e => e.date));
  const options = [];
  for (let offset = 1; offset <= 3; offset++) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    if (!logged.has(dateKey(d))) {
      options.push({
        key: dateKey(d),
        label: offset === 1 ? "Yesterday" : d.toLocaleDateString(LOCALE, { weekday: "long" })
      });
    }
  }
  return options;
}

function addMissedDay() {
  const key = document.getElementById("missed-day").value;
  const mode = document.getElementById("missed-mode").value;
  if (!key || loadLog().some(e => e.date === key)) return;
  const log = loadLog();
  log.push({ date: key, sessionId: sessionForDate(parseDateKey(key)).id, mode });
  saveLog(log);
  render();
}

// ---------- Log: expandable details and editing numbers ----------
// The numbers of one set as text: "20 kg x 10", "12 reps" or "45 sec".
function setText(track, set) {
  if (track === "weight") return `${set.weight} kg x ${set.reps}`;
  if (track === "time") return `${set.seconds} sec`;
  return `${set.reps} reps`;
}

// The details under a log row: every planned exercise in order, with its
// numbers (ticked) or "skipped" (not ticked). Ticked ones get edit fields.
// The edit inputs use data-edit-* attributes, NOT data-id/data-field, so the
// Today screen's code (which searches the whole page for those) never sees them.
function logDetailsHtml(entry) {
  if (!entry.results) return `<p class="log-note">No numbers recorded</p>`;
  let editable = false;
  const rows = (entry.planned || []).map(id => {
    const ex = findExercise(id);
    const name = ex ? ex.name : id;
    const result = entry.results[id];
    const set = result && result.done && result.sets && result.sets[0];
    const title = ex ? exerciseNameButton(ex) : `<strong>${name}</strong>`;
    if (!set) return `<div class="log-ex">${title}<span>skipped</span></div>`;
    if (!ex) return `<div class="log-ex"><strong>${name}</strong><span>done</span></div>`;
    editable = true;
    const inputs = fieldsFor(ex.track).map(field => `
      <label class="field">${FIELD_INFO[field].label}
        <input type="text" inputmode="${FIELD_INFO[field].inputmode}" autocomplete="off"
               data-edit-date="${entry.date}" data-edit-id="${id}" data-edit-field="${field}"
               value="${set[field] ?? ""}">
      </label>`).join("");
    return `<div class="log-ex">
      ${title}<span>${setText(ex.track, set)}</span>
      <div class="log-edit">${inputs}</div>
    </div>`;
  }).join("");
  const saved = state.savedDate === entry.date ? "Saved." : "";
  const save = editable
    ? `<button class="btn-save" data-action="save" data-date="${entry.date}">Save numbers</button>
       <p class="log-msg" role="status">${saved}</p>`
    : "";
  return rows + save;
}

// Open or close one log row. Done directly on the page (no re-render),
// so numbers you're typing in another open row aren't lost.
function toggleLogRow(date) {
  const li = document.querySelector(`#log-list li[data-date="${date}"]`);
  if (!li) return;
  const open = !state.openDates.has(date);
  if (open) state.openDates.add(date); else state.openDates.delete(date);
  li.querySelector(".log-details").hidden = !open;
  li.querySelector(".log-summary").setAttribute("aria-expanded", String(open));
}

// Save the edited numbers of one log entry. Every field must hold a number
// above 0 (same rule as ticking on the Today screen): no empty, no negative.
// A comma is fine ("20,5"): toNumber turns it into a dot.
function saveEntryNumbers(date) {
  const li = document.querySelector(`#log-list li[data-date="${date}"]`);
  if (!li) return;
  const inputs = [...li.querySelectorAll("input[data-edit-field]")];
  const values = inputs.map(input => {
    const n = toNumber(input.value);
    const ok = n !== null && n > 0;
    input.setAttribute("aria-invalid", String(!ok));
    return { id: input.dataset.editId, field: input.dataset.editField, n, ok, input };
  });
  const bad = values.find(v => !v.ok);
  if (bad) {
    li.querySelector(".log-msg").textContent = "Each field needs a number above 0. Nothing was saved.";
    bad.input.focus();
    return;
  }
  const log = loadLog();
  const entry = log.find(e => e.date === date);
  if (!entry || !entry.results) return;
  values.forEach(v => {
    const result = entry.results[v.id];
    if (result && result.done && result.sets && result.sets[0]) result.sets[0][v.field] = v.n;
  });
  saveLog(log);
  state.savedDate = date;
  render();
  const btn = document.querySelector(`#log-list button[data-action="save"][data-date="${date}"]`);
  if (btn) btn.focus();   // the list was redrawn, so put focus back on Save
}

function renderLog() {
  const log = loadLog().sort((a, b) => b.date.localeCompare(a.date));   // newest first

  document.getElementById("log-list").innerHTML = log.length === 0
    ? "<li><span>No sessions yet. Log your first one on the Today tab.</span></li>"
    : log.map(entry => {
        const session = SESSIONS.find(s => s.id === entry.sessionId);
        const day = parseDateKey(entry.date)
          .toLocaleDateString(LOCALE, { weekday: "short", month: "short", day: "numeric" });
        const pts = entryPoints(entry);
        const pct = completion(entry);
        const pctText = pct < 1 ? `, ${Math.round(pct * 100)}%` : "";   // only for partial sessions
        const other = entry.mode === "mini" ? "full" : "mini";
        const open = state.openDates.has(entry.date);
        return `<li data-date="${entry.date}">
          <button class="log-summary" data-action="toggle" data-date="${entry.date}"
                  aria-expanded="${open}" aria-controls="details-${entry.date}">
            <strong>${day}</strong>
            <span>${session ? session.name : entry.sessionId}, ${entry.mode}${pctText}, ${pts} ${pts === 1 ? "point" : "points"}</span>
          </button>
          <div class="log-details" id="details-${entry.date}" ${open ? "" : "hidden"}>${logDetailsHtml(entry)}</div>
          <div class="row-actions">
            <button data-action="switch" data-date="${entry.date}">Switch to ${other}</button>
            <button data-action="delete" data-date="${entry.date}">Delete</button>
          </div>
        </li>`;
      }).join("");
  state.savedDate = null;   // "Saved." is shown once, then gone on the next redraw

  const options = missedDayOptions();
  document.getElementById("missed-day").innerHTML =
    options.map(o => `<option value="${o.key}">${o.label}</option>`).join("");
  document.getElementById("missed-note").textContent =
    options.length ? "Forgot to log? You can add the last 3 days."
                   : "Nothing to add: your last 3 days are already logged.";
  document.getElementById("missed-form").hidden = options.length === 0;
}

// ---------- History screen: one exercise over time ----------
const HISTORY_CHART_MAX = 20;   // the chart shows at most this many sessions

// The number that decides which set is "best": weight, reps or seconds.
// (fieldsFor lists the main field first: "weight", "reps" or "seconds".)
function mainField(track) {
  return fieldsFor(track)[0];
}

// The best set in a list of sets, or null if none has a number.
// "weight": heaviest (more reps wins a tie). "reps": most reps. "time": longest.
// Works on any number of sets, so it keeps working once a day can have several.
function summarizeSets(sets, track) {
  const field = mainField(track);
  const valid = (sets || []).filter(set => set && set[field] > 0);
  if (valid.length === 0) return null;
  return valid.reduce((best, set) => {
    if (set[field] > best[field]) return set;
    if (track === "weight" && set[field] === best[field] && (set.reps || 0) > (best.reps || 0)) return set;
    return best;
  });
}

// "Fri 4 Dec" style, the same as on the Log tab.
function historyDay(key) {
  return parseDateKey(key).toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" });
}

// A small line chart (plain SVG): one point per session, oldest on the left,
// using the best weight / reps / seconds of that session.
function historyChartHtml(ex, history) {
  const field = mainField(ex.track);
  const unit = { weight: "kg", reps: "reps", seconds: "sec" }[field];
  const points = history.slice(0, HISTORY_CHART_MAX).reverse()   // history is newest first
    .map(h => ({ date: h.date, best: summarizeSets(h.sets, ex.track) }))
    .filter(p => p.best)
    .map(p => ({ date: p.date, value: p.best[field] }));
  if (points.length < 2) return `<p class="history-note">Log this exercise at least twice to see a chart.</p>`;

  // Drawing area inside a 320 x 160 box; the viewBox makes it scale to any width.
  const W = 320, H = 160, left = 58, right = 14, top = 14, bottom = 30;
  const values = points.map(p => p.value);
  const min = Math.min(...values), max = Math.max(...values);
  const x = i => left + i * (W - left - right) / (points.length - 1);
  // All values equal? Then draw a flat line in the middle (and avoid dividing by 0).
  const y = v => max === min ? top + (H - top - bottom) / 2
                             : top + (max - v) / (max - min) * (H - top - bottom);
  const r = n => Math.round(n * 10) / 10;   // shorter numbers in the SVG
  const shortDay = key => parseDateKey(key).toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
  const first = points[0], last = points[points.length - 1];

  const valueLabels = (max === min ? [max] : [max, min]).map(v => `
    <line class="chart-grid" x1="${left}" x2="${W - right}" y1="${r(y(v))}" y2="${r(y(v))}"/>
    <text class="chart-label" x="${left - 8}" y="${r(y(v)) + 4}" text-anchor="end">${v} ${unit}</text>`).join("");
  const line = points.map((p, i) => `${r(x(i))},${r(y(p.value))}`).join(" ");
  const dots = points.map((p, i) => `<circle class="chart-dot" cx="${r(x(i))}" cy="${r(y(p.value))}" r="3.5"/>`).join("");
  const label = `Progress chart of best ${field === "seconds" ? "time" : field} per session, ` +
    `${points.length} sessions from ${shortDay(first.date)} to ${shortDay(last.date)}. ` +
    `First ${first.value} ${unit}, latest ${last.value} ${unit}, lowest ${min} ${unit}, highest ${max} ${unit}.`;

  return `<svg class="history-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    ${valueLabels}
    <polyline class="chart-line" points="${line}"/>
    ${dots}
    <text class="chart-label" x="${left}" y="${H - 10}" text-anchor="start">${shortDay(first.date)}</text>
    <text class="chart-label" x="${W - right}" y="${H - 10}" text-anchor="end">${shortDay(last.date)}</text>
  </svg>`;
}

// Fill the History screen for one exercise and show it.
// "opener" is the button that was tapped, to put focus back on it after Back.
function openHistory(exerciseId, opener) {
  const ex = findExercise(exerciseId);
  if (!ex) return;
  if (state.view !== "history") {
    state.historyFrom = state.view;          // where Back goes
    state.historyScroll = window.scrollY;    // and where it was scrolled to
  }
  state.historyOpener = opener || null;

  const history = getExerciseHistory(exerciseId);
  document.getElementById("history-name").textContent = ex.name;
  document.getElementById("history-muscle").textContent = ex.muscle;

  let body = `<p class="history-note">No history yet. Finish a workout with this exercise to start.</p>`;
  if (history.length > 0) {
    const best = summarizeSets(history.flatMap(h => h.sets || []), ex.track);
    const latest = summarizeSets(history[0].sets, ex.track);
    const rows = history.map(h => {
      const set = summarizeSets(h.sets, ex.track);
      return `<li><strong>${historyDay(h.date)}</strong><span>${set ? setText(ex.track, set) : "done"}</span></li>`;
    }).join("");
    body = `
      ${best ? `<p class="history-summary">Best: <strong>${setText(ex.track, best)}</strong></p>` : ""}
      ${latest ? `<p class="history-summary">Latest: <strong>${setText(ex.track, latest)}</strong></p>` : ""}
      ${historyChartHtml(ex, history)}
      <h2>Past sessions</h2>
      <ul id="history-list">${rows}</ul>`;
  }
  document.getElementById("history-body").innerHTML = body;

  showView("history");
  window.scrollTo(0, 0);
  document.getElementById("history-name").focus();
}

// Back: return to the view the History screen was opened from, at the same spot.
function closeHistory() {
  showView(state.historyFrom || "today");
  window.scrollTo(0, state.historyScroll || 0);
  const opener = state.historyOpener;
  if (opener && document.body.contains(opener)) opener.focus({ preventScroll: true });
}

// The exercise name as a button that opens its History screen.
function exerciseNameButton(ex) {
  return `<button class="ex-name" data-action="history" data-id="${ex.id}"
            aria-label="${ex.name}, show history">${ex.name}<span class="ex-hint" aria-hidden="true">History ›</span></button>`;
}

// ---------- Exercises tab: every exercise, grouped by session ----------
// Groups in SESSIONS order; any exercise that is in no session goes into "Other".
// Each exercise appears once (in the first session that lists it).
// Built from EXERCISES and SESSIONS, so a new line in exercises.js shows up by itself.
function exerciseGroups() {
  const seen = new Set();
  const groups = SESSIONS.map(session => ({
    name: session.name,
    exercises: session.exercises
      .filter(id => !seen.has(id) && findExercise(id))
      .map(id => { seen.add(id); return findExercise(id); }),
  }));
  groups.push({ name: "Other", exercises: EXERCISES.filter(ex => !seen.has(ex.id)) });
  return groups.filter(group => group.exercises.length > 0);
}

// "Last: 22.5 kg x 10" from the most recent session, or "Not logged yet".
function lastText(ex) {
  const latest = getExerciseHistory(ex.id)[0];
  const best = latest && summarizeSets(latest.sets, ex.track);
  return best ? `Last: ${setText(ex.track, best)}` : "Not logged yet";
}

function renderExercises() {
  document.getElementById("exercise-groups").innerHTML = exerciseGroups().map((group, i) => `
    <div class="ex-group">
      <h2 id="ex-group-${i}">${group.name}</h2>
      <ul aria-labelledby="ex-group-${i}">${group.exercises.map(ex => `
        <li data-search="${`${ex.name} ${ex.muscle}`.toLowerCase()}">
          <button class="ex-row" data-action="history" data-id="${ex.id}">
            <strong>${ex.name}</strong>
            <span>${ex.muscle}</span>
            <span class="ex-last">${lastText(ex)}</span>
          </button>
        </li>`).join("")}
      </ul>
    </div>`).join("");
  filterExercises();   // keep the current search applied after a redraw
}

// Hide rows that don't match the search, and groups left empty.
// Done on the page (no redraw), so typing in the search box is never interrupted.
function filterExercises() {
  const query = document.getElementById("exercise-search").value.trim().toLowerCase();
  let shown = 0;
  document.querySelectorAll("#exercise-groups .ex-group").forEach(group => {
    let inGroup = 0;
    group.querySelectorAll("li[data-search]").forEach(li => {
      const match = li.dataset.search.includes(query);
      li.hidden = !match;
      if (match) inGroup++;
    });
    group.hidden = inGroup === 0;
    shown += inGroup;
  });
  document.getElementById("exercise-empty").hidden = shown > 0;
}

function showView(name) {
  state.view = name;
  document.getElementById("view-today").hidden = name !== "today";
  document.getElementById("view-log").hidden = name !== "log";
  document.getElementById("view-exercises").hidden = name !== "exercises";
  document.getElementById("view-history").hidden = name !== "history";
  document.getElementById("view-settings").hidden = name !== "settings";
  // The tab bar stays visible; on History and Settings the tab you came from stays highlighted.
  let tab = name;
  if (name === "history") tab = state.historyFrom;
  if (name === "settings") tab = state.settingsFrom;
  document.getElementById("tab-today").classList.toggle("active", tab === "today");
  document.getElementById("tab-log").classList.toggle("active", tab === "log");
  document.getElementById("tab-exercises").classList.toggle("active", tab === "exercises");
  ["today", "log", "exercises"].forEach(t => {
    const btn = document.getElementById(`tab-${t}`);
    if (tab === t) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
  });
}

// ---------- Settings screen ----------
// Opened from the gear button; Back returns to the view it was opened from.
function openSettings() {
  if (state.view !== "settings") {
    // From History, Back goes to the tab History was opened from.
    state.settingsFrom = state.view === "history" ? state.historyFrom : state.view;
    state.settingsScroll = state.view === "history" ? 0 : window.scrollY;
  }
  showView("settings");
  window.scrollTo(0, 0);
  document.getElementById("settings-title").focus();
}

function closeSettings() {
  showView(state.settingsFrom || "today");
  window.scrollTo(0, state.settingsScroll || 0);
  document.getElementById("btn-settings").focus({ preventScroll: true });
}

// ---------- Drawing the page ----------
function render() {
  const session = getTodaysSession();
  const ids = plannedIds(session, state.mode);

  document.getElementById("date").textContent =
    new Date().toLocaleDateString(LOCALE, { weekday: "long", month: "long", day: "numeric" });
  document.getElementById("session-name").textContent = session.name;
  document.getElementById("scheme").textContent = schemeText();
  document.getElementById("goal").value = currentGoal().id;

  const draft = loadDraft();
  document.getElementById("exercise-list").innerHTML = ids
    .map(findExercise)
    .map(ex => `<li class="today-ex${getResult(draft, ex.id).done ? " is-done" : ""}">${exerciseNameButton(ex)}<span>${ex.muscle}</span>${lastTimeHtml(ex)}${trackerHtml(ex, draft)}</li>`)
    .join("");

  document.getElementById("btn-mini").classList.toggle("active", state.mode === "mini");
  document.getElementById("btn-full").classList.toggle("active", state.mode === "full");

  // Done button state
  const entry = todaysEntry();
  const doneBtn = document.getElementById("btn-done");
  // Enabled once at least one exercise of the current mode is ticked.
  const ticked = countDone(ids, draft.results);
  doneBtn.disabled = Boolean(entry) || ticked === 0;
  doneBtn.textContent = entry ? "Done for today" : `Finish workout, ${ticked} of ${ids.length}`;
  document.getElementById("status").textContent =
    entry ? `You logged a ${entry.mode} session. Need to change it? Open the Log tab.` : "";

  const log = loadLog();

  const streak = calcStreak(log);
  let streakText = "No streak yet. Log today to start one.";
  if (streak > 0) {
    streakText = `${streak}-day streak` + (entry ? "" : ". Log today to keep it alive.");
  }
  document.getElementById("streak").textContent = streakText;

  // Points are calculated from each entry's mode and completion every time (not stored),
  // so if you change POINTS above, your whole history updates automatically.
  const points = log.reduce((sum, entry) => sum + entryPoints(entry), 0);
  const sessions = log.length === 1 ? "1 session" : `${log.length} sessions`;
  document.getElementById("total").textContent = `${sessions}, ${points} points`;

  renderLog();
  renderExercises();
}

document.getElementById("btn-mini").addEventListener("click", () => { state.mode = "mini"; render(); });
document.getElementById("btn-full").addEventListener("click", () => { state.mode = "full"; render(); });
document.getElementById("btn-done").addEventListener("click", markDone);

// Fill the goal dropdown from the GOALS data, then react when it changes.
document.getElementById("goal").innerHTML =
  GOALS.map(g => `<option value="${g.id}">${g.name}</option>`).join("");
document.getElementById("goal").addEventListener("change", e => {
  saveGoalId(e.target.value);
  render();
});

document.getElementById("tab-today").addEventListener("click", () => showView("today"));
document.getElementById("tab-log").addEventListener("click", () => showView("log"));
document.getElementById("tab-exercises").addEventListener("click", () => showView("exercises"));
document.getElementById("exercise-search").addEventListener("input", filterExercises);
document.getElementById("exercise-groups").addEventListener("click", e => {
  const btn = e.target.closest("button[data-action='history']");
  if (btn) openHistory(btn.dataset.id, btn);
});
document.getElementById("btn-missed").addEventListener("click", addMissedDay);
document.getElementById("btn-history-back").addEventListener("click", closeHistory);
document.getElementById("btn-settings").addEventListener("click", openSettings);
document.getElementById("btn-settings-back").addEventListener("click", closeSettings);

// One listener on the whole list handles every row's buttons ("event delegation").
document.getElementById("log-list").addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) {
    // Tapping the row itself (not the edit form or the buttons) also opens/closes it.
    const li = e.target.closest("li[data-date]");
    if (li && !e.target.closest(".log-details, .row-actions")) toggleLogRow(li.dataset.date);
    return;
  }
  if (btn.dataset.action === "toggle") toggleLogRow(btn.dataset.date);
  if (btn.dataset.action === "history") openHistory(btn.dataset.id, btn);
  if (btn.dataset.action === "save") saveEntryNumbers(btn.dataset.date);
  if (btn.dataset.action === "switch") switchMode(btn.dataset.date);
  if (btn.dataset.action === "delete" && confirm("Delete this session?")) deleteEntry(btn.dataset.date);
});
// Enter (or "Go" on a phone keypad) in a log edit field = Save for that entry.
document.getElementById("log-list").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset.editField) saveEntryNumbers(e.target.dataset.editDate);
});

// Same trick for the exercise list: save each keystroke, and handle the tick buttons.
const exerciseList = document.getElementById("exercise-list");
exerciseList.addEventListener("input", e => {
  if (e.target.dataset.field) updateDraftValue(e.target.dataset.id);
});
exerciseList.addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.action === "tick") toggleDone(btn.dataset.id);
  if (btn.dataset.action === "history") openHistory(btn.dataset.id, btn);
});
// Pressing Enter (or "Go" on a phone keypad) in an editable field = tick,
// if everything is filled in. Enter in a read-only field does nothing.
exerciseList.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset.field && !e.target.readOnly) toggleDone(e.target.dataset.id);
});

render();
