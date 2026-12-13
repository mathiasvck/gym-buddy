// Slice 2: Done button + saving to localStorage.

const MINI_COUNT = 3;                       // exercises in a mini session
const LOCALE = "en-GB";                      // language for all dates (try "en-US" for Dec 13 style)
const STORAGE_KEY = "gymbuddy.log";
const GOAL_KEY = "gymbuddy.goal";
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

  document.getElementById("exercise-list").innerHTML = ids
    .map(findExercise)
    .map(ex => `<li><strong>${ex.name}</strong><span>${ex.muscle}</span></li>`)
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

render();
