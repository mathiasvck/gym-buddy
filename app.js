// Slice 2: Done button + saving to localStorage.

const MINI_COUNT = 3;                       // exercises in a mini session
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
function getTodaysSession() {
  const now = new Date();
  const localMs = now.getTime() - now.getTimezoneOffset() * 60000;
  const dayNumber = Math.floor(localMs / 86400000);
  return SESSIONS[dayNumber % SESSIONS.length];
}

function findExercise(id) {
  return EXERCISES.find(ex => ex.id === id);
}

// ---------- Drawing the page ----------
function render() {
  const session = getTodaysSession();
  const ids = state.mode === "mini" ? session.exercises.slice(0, MINI_COUNT) : session.exercises;

  document.getElementById("date").textContent =
    new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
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
    entry ? `You logged a ${entry.mode} session. Come back tomorrow.` : "";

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

render();
