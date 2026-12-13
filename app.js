// Slice 2: Done button + saving to localStorage.

const MINI_COUNT = 3;                       // exercises in a mini session
const LOCALE = "en-GB";                      // language for all dates (try "en-US" for Dec 13 style)
const STORAGE_KEY = "gymbuddy.log";
const GOAL_KEY = "gymbuddy.goal";
const DRAFT_KEY = "gymbuddy.draft";         // today's weights/reps, before the session is logged
const POINTS = { mini: 1, full: 3 };        // a full session counts 3x a mini. Change freely!

const state = { mode: "mini" };             // "mini" or "full"

// ---------- Saving and loading ----------
// The log is a LIST of entries, e.g. { date: "2026-12-13", sessionId: "legs", mode: "mini" }.
// Later we can add weights and reps to each entry without breaking old ones.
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

// Called on every keystroke: store the typed value right away,
// so it survives switching Mini/Full and a page refresh.
// We don't redraw the list here (that would kick the cursor out of the field),
// we only switch the tick button on or off.
function updateDraftValue(exerciseId, field, text) {
  const draft = loadDraft();
  const result = getResult(draft, exerciseId);
  if (result.done) return;   // read-only while ticked
  result.sets[0][field] = toNumber(text);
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
function trackerHtml(ex, draft) {
  const result = getResult(draft, ex.id);
  const set = result.sets[0];
  const done = result.done;

  const inputs = fieldsFor(ex.track).map(field => `
    <label class="field">${FIELD_INFO[field].label}
      <input type="text" inputmode="${FIELD_INFO[field].inputmode}" autocomplete="off"
             data-id="${ex.id}" data-field="${field}" ${done ? "readonly" : ""}
             value="${set[field] === null ? "" : set[field]}">
    </label>`).join("");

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

function markDone() {
  if (todaysEntry()) return;   // already logged today, so do nothing
  const log = loadLog();
  log.push({ date: todayKey(), sessionId: getTodaysSession().id, mode: state.mode });
  saveLog(log);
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

function switchMode(date) {
  const log = loadLog().map(e =>
    e.date === date ? { ...e, mode: e.mode === "mini" ? "full" : "mini" } : e);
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

function renderLog() {
  const log = loadLog().sort((a, b) => b.date.localeCompare(a.date));   // newest first

  document.getElementById("log-list").innerHTML = log.length === 0
    ? "<li><span>No sessions yet. Log your first one on the Today tab.</span></li>"
    : log.map(entry => {
        const session = SESSIONS.find(s => s.id === entry.sessionId);
        const day = parseDateKey(entry.date)
          .toLocaleDateString(LOCALE, { weekday: "short", month: "short", day: "numeric" });
        const pts = POINTS[entry.mode];
        const other = entry.mode === "mini" ? "full" : "mini";
        return `<li>
          <strong>${day}</strong>
          <span>${session ? session.name : entry.sessionId}, ${entry.mode}, ${pts} ${pts === 1 ? "point" : "points"}</span>
          <div class="row-actions">
            <button data-action="switch" data-date="${entry.date}">Switch to ${other}</button>
            <button data-action="delete" data-date="${entry.date}">Delete</button>
          </div>
        </li>`;
      }).join("");

  const options = missedDayOptions();
  document.getElementById("missed-day").innerHTML =
    options.map(o => `<option value="${o.key}">${o.label}</option>`).join("");
  document.getElementById("missed-note").textContent =
    options.length ? "Forgot to log? You can add the last 3 days."
                   : "Nothing to add: your last 3 days are already logged.";
  document.getElementById("missed-form").hidden = options.length === 0;
}

function showView(name) {
  document.getElementById("view-today").hidden = name !== "today";
  document.getElementById("view-log").hidden = name !== "log";
  document.getElementById("tab-today").classList.toggle("active", name === "today");
  document.getElementById("tab-log").classList.toggle("active", name === "log");
}

// ---------- Drawing the page ----------
function render() {
  const session = getTodaysSession();
  const ids = state.mode === "mini" ? session.exercises.slice(0, MINI_COUNT) : session.exercises;

  document.getElementById("date").textContent =
    new Date().toLocaleDateString(LOCALE, { weekday: "long", month: "long", day: "numeric" });
  document.getElementById("session-name").textContent = session.name;
  document.getElementById("scheme").textContent = schemeText();
  document.getElementById("goal").value = currentGoal().id;

  const draft = loadDraft();
  document.getElementById("exercise-list").innerHTML = ids
    .map(findExercise)
    .map(ex => `<li><strong>${ex.name}</strong><span>${ex.muscle}</span>${trackerHtml(ex, draft)}</li>`)
    .join("");

  document.getElementById("btn-mini").classList.toggle("active", state.mode === "mini");
  document.getElementById("btn-full").classList.toggle("active", state.mode === "full");

  // Done button state
  const entry = todaysEntry();
  const doneBtn = document.getElementById("btn-done");
  doneBtn.disabled = Boolean(entry);
  doneBtn.textContent = entry ? "Done for today" : "Mark as done";
  document.getElementById("status").textContent =
    entry ? `You logged a ${entry.mode} session. Need to change it? Open the Log tab.` : "";

  const log = loadLog();

  const streak = calcStreak(log);
  let streakText = "No streak yet. Log today to start one.";
  if (streak > 0) {
    streakText = `${streak}-day streak` + (entry ? "" : ". Log today to keep it alive.");
  }
  document.getElementById("streak").textContent = streakText;

  // Points are calculated from each entry's mode every time (not stored),
  // so if you change POINTS above, your whole history updates automatically.
  const points = log.reduce((sum, entry) => sum + POINTS[entry.mode], 0);
  const sessions = log.length === 1 ? "1 session" : `${log.length} sessions`;
  document.getElementById("total").textContent = `${sessions}, ${points} points`;

  renderLog();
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
document.getElementById("btn-missed").addEventListener("click", addMissedDay);

// One listener on the whole list handles every row's buttons ("event delegation").
document.getElementById("log-list").addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.action === "switch") switchMode(btn.dataset.date);
  if (btn.dataset.action === "delete" && confirm("Delete this session?")) deleteEntry(btn.dataset.date);
});

// Same trick for the exercise list: save each keystroke, and handle the tick buttons.
const exerciseList = document.getElementById("exercise-list");
exerciseList.addEventListener("input", e => {
  if (e.target.dataset.field) updateDraftValue(e.target.dataset.id, e.target.dataset.field, e.target.value);
});
exerciseList.addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.dataset.action === "tick") toggleDone(btn.dataset.id);
});
// Pressing Enter (or "Go" on a phone keypad) in an editable field = tick,
// if everything is filled in. Enter in a read-only field does nothing.
exerciseList.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset.field && !e.target.readOnly) toggleDone(e.target.dataset.id);
});

render();
