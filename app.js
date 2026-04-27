// =================================================================
// THE RESET — 21-day tracker for "Three Changes That Move the Needle"
// =================================================================

const STORAGE_KEY = "the-reset:v1";
const TOTAL_DAYS = 21;

// ---- STATE ------------------------------------------------------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed.startDate) return defaultState();
    return parsed;
  } catch (e) {
    return defaultState();
  }
}
function defaultState() {
  return {
    startDate: todayISO(),
    entries: {}, // { 'YYYY-MM-DD': entryObj }
  };
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// ---- DATE HELPERS ----------------------------------------------
function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function isoToDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function dateToISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function daysBetween(isoA, isoB) {
  const a = isoToDate(isoA);
  const b = isoToDate(isoB);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}
function formatHero(iso) {
  const d = isoToDate(iso);
  const opts = { weekday: "long", month: "long", day: "numeric" };
  return d.toLocaleDateString("en-US", opts);
}
function formatShort(iso) {
  const d = isoToDate(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ---- ENTRY MODEL -----------------------------------------------
function blankEntry() {
  return {
    phoneDeepWork: false,
    phoneFreeBedtime: false,
    gt1: "", gt2: "", gt3: "",
    sleepHours: "",
    movementMinutes: "",
    bedtimeConsistent: "",
    mood: 5, focus: 5, sleepQuality: 5,
    notes: "",
    saved: false,
  };
}
function getEntry(iso) {
  return { ...blankEntry(), ...(state.entries[iso] || {}) };
}
function entryCompletionScore(e) {
  // 0-3 score: how many habit cards were "fully done"
  let score = 0;
  if (e.phoneDeepWork && e.phoneFreeBedtime) score++;
  if (e.gt1.trim() && e.gt2.trim() && e.gt3.trim()) score++;
  // Sleep & movement: hours filled in AND movement filled in counts
  if (
    e.sleepHours !== "" && Number(e.sleepHours) > 0 &&
    e.movementMinutes !== "" && Number(e.movementMinutes) >= 10
  ) score++;
  return score;
}
function entryHasAnything(e) {
  return e.phoneDeepWork || e.phoneFreeBedtime ||
    e.gt1.trim() || e.gt2.trim() || e.gt3.trim() ||
    e.sleepHours !== "" || e.movementMinutes !== "" ||
    e.bedtimeConsistent !== "" || e.notes.trim();
}

// ---- DOM REFERENCES --------------------------------------------
const $ = (id) => document.getElementById(id);
const els = {
  // top bar
  dayCount: $("dayCount"),
  streakCount: $("streakCount"),
  // tabs
  tabs: document.querySelectorAll(".tab"),
  views: {
    today: $("view-today"),
    history: $("view-history"),
    insights: $("view-insights"),
  },
  // today
  heroDate: $("heroDate"),
  todayEyebrow: $("todayEyebrow"),
  phoneDeepWork: $("phoneDeepWork"),
  phoneFreeBedtime: $("phoneFreeBedtime"),
  phoneProgress: $("phoneProgress"),
  gt1: $("gt1"), gt2: $("gt2"), gt3: $("gt3"),
  gratitudeProgress: $("gratitudeProgress"),
  sleepHours: $("sleepHours"),
  movementMinutes: $("movementMinutes"),
  bedtimeConsistent: $("bedtimeConsistent"),
  sleepProgress: $("sleepProgress"),
  mood: $("mood"), moodVal: $("moodVal"),
  focus: $("focus"), focusVal: $("focusVal"),
  sleepQuality: $("sleepQuality"), sleepQualVal: $("sleepQualVal"),
  notes: $("notes"),
  saveBtn: $("saveBtn"),
  saveStatus: $("saveStatus"),
  // history
  heatmap: $("heatmap"),
  historyList: $("historyList"),
  // insights
  statDaysLogged: $("statDaysLogged"),
  statStreak: $("statStreak"),
  statMood: $("statMood"),
  statFocus: $("statFocus"),
  statSleep: $("statSleep"),
  statSleepHrs: $("statSleepHrs"),
  keystoneText: $("keystoneText"),
  keystoneBars: $("keystoneBars"),
  exportBtn: $("exportBtn"),
  resetBtn: $("resetBtn"),
};

// ---- TAB SWITCHING ---------------------------------------------
els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.tab;
    els.tabs.forEach(t => t.classList.toggle("active", t === tab));
    Object.entries(els.views).forEach(([key, view]) => {
      view.classList.toggle("active", key === target);
    });
    if (target === "history") renderHistory();
    if (target === "insights") renderInsights();
  });
});

// ---- TODAY VIEW: load entry into form --------------------------
function loadTodayIntoForm() {
  const today = todayISO();
  const e = getEntry(today);
  els.phoneDeepWork.checked = e.phoneDeepWork;
  els.phoneFreeBedtime.checked = e.phoneFreeBedtime;
  els.gt1.value = e.gt1;
  els.gt2.value = e.gt2;
  els.gt3.value = e.gt3;
  els.sleepHours.value = e.sleepHours;
  els.movementMinutes.value = e.movementMinutes;
  els.bedtimeConsistent.value = e.bedtimeConsistent;
  els.mood.value = e.mood;
  els.focus.value = e.focus;
  els.sleepQuality.value = e.sleepQuality;
  els.notes.value = e.notes;
  els.moodVal.textContent = e.mood;
  els.focusVal.textContent = e.focus;
  els.sleepQualVal.textContent = e.sleepQuality;
  updateProgressMeters();
}

// ---- READ FORM INTO ENTRY OBJECT -------------------------------
function readFormToEntry() {
  return {
    phoneDeepWork: els.phoneDeepWork.checked,
    phoneFreeBedtime: els.phoneFreeBedtime.checked,
    gt1: els.gt1.value,
    gt2: els.gt2.value,
    gt3: els.gt3.value,
    sleepHours: els.sleepHours.value,
    movementMinutes: els.movementMinutes.value,
    bedtimeConsistent: els.bedtimeConsistent.value,
    mood: Number(els.mood.value),
    focus: Number(els.focus.value),
    sleepQuality: Number(els.sleepQuality.value),
    notes: els.notes.value,
    saved: true,
  };
}

// ---- PROGRESS METERS / CARD STATE ------------------------------
function updateProgressMeters() {
  const entry = readFormToEntry();
  // phone
  const phoneCount = (entry.phoneDeepWork ? 1 : 0) + (entry.phoneFreeBedtime ? 1 : 0);
  els.phoneProgress.textContent = `${phoneCount} / 2`;
  document.querySelector('[data-habit="phone"]').classList.toggle("complete", phoneCount === 2);
  // gratitude
  const gratCount = [entry.gt1, entry.gt2, entry.gt3].filter(s => s.trim().length > 0).length;
  els.gratitudeProgress.textContent = `${gratCount} / 3`;
  document.querySelector('[data-habit="gratitude"]').classList.toggle("complete", gratCount === 3);
  // sleep
  let sleepCount = 0;
  if (entry.sleepHours !== "" && Number(entry.sleepHours) > 0) sleepCount++;
  if (entry.movementMinutes !== "" && Number(entry.movementMinutes) > 0) sleepCount++;
  if (entry.bedtimeConsistent !== "") sleepCount++;
  els.sleepProgress.textContent = `${sleepCount} / 3`;
  document.querySelector('[data-habit="sleep"]').classList.toggle("complete", sleepCount === 3);
}

// ---- LIVE FORM LISTENERS ---------------------------------------
[
  els.phoneDeepWork, els.phoneFreeBedtime,
  els.gt1, els.gt2, els.gt3,
  els.sleepHours, els.movementMinutes, els.bedtimeConsistent,
  els.notes,
].forEach(el => {
  el.addEventListener("input", updateProgressMeters);
  el.addEventListener("change", updateProgressMeters);
});

[
  ["mood", "moodVal"],
  ["focus", "focusVal"],
  ["sleepQuality", "sleepQualVal"],
].forEach(([id, valId]) => {
  els[id].addEventListener("input", () => {
    els[valId].textContent = els[id].value;
  });
});

// ---- SAVE TODAY -------------------------------------------------
els.saveBtn.addEventListener("click", () => {
  const today = todayISO();
  state.entries[today] = readFormToEntry();
  saveState();
  flashStatus("Saved.");
  refreshTopBar();
});

function flashStatus(msg) {
  els.saveStatus.textContent = msg;
  els.saveStatus.classList.add("show");
  setTimeout(() => els.saveStatus.classList.remove("show"), 2200);
}

// ---- TOP BAR (day count + streak) -------------------------------
function refreshTopBar() {
  const today = todayISO();
  const dayNum = Math.min(daysBetween(state.startDate, today) + 1, TOTAL_DAYS);
  els.dayCount.textContent = Math.max(1, dayNum);

  // Streak: consecutive saved days ending today (or yesterday if today not saved yet)
  let streak = 0;
  let cursor = today;
  while (true) {
    const e = state.entries[cursor];
    if (e && entryHasAnything(e)) {
      streak++;
      const d = isoToDate(cursor);
      d.setDate(d.getDate() - 1);
      cursor = dateToISO(d);
    } else {
      // If today has no entry yet, look backward starting from yesterday
      if (cursor === today && streak === 0) {
        const d = isoToDate(today);
        d.setDate(d.getDate() - 1);
        cursor = dateToISO(d);
        // continue; but only if there's an entry there
        if (!state.entries[cursor] || !entryHasAnything(state.entries[cursor])) break;
      } else {
        break;
      }
    }
  }
  els.streakCount.textContent = streak;
}

// ---- HISTORY VIEW (heatmap + list) ------------------------------
function renderHistory() {
  // Heatmap: 21 cells starting from startDate
  els.heatmap.innerHTML = "";
  const today = todayISO();
  const start = isoToDate(state.startDate);
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = dateToISO(d);
    const cell = document.createElement("div");
    cell.className = "cell";
    const isFuture = iso > today;
    const isToday = iso === today;
    if (isFuture) cell.classList.add("future");
    if (isToday) cell.classList.add("today");

    const e = state.entries[iso];
    const score = e ? entryCompletionScore(e) : 0;
    cell.dataset.completion = String(score);
    cell.textContent = i + 1;

    // tooltip
    const tip = document.createElement("span");
    tip.className = "cell-tip";
    if (e && entryHasAnything(e)) {
      tip.textContent = `${formatShort(iso)} · ${score}/3 habits`;
    } else if (isFuture) {
      tip.textContent = formatShort(iso) + " · upcoming";
    } else {
      tip.textContent = formatShort(iso) + " · no entry";
    }
    cell.appendChild(tip);
    els.heatmap.appendChild(cell);
  }

  // History list (most recent first)
  const isos = Object.keys(state.entries)
    .filter(iso => entryHasAnything(state.entries[iso]))
    .sort()
    .reverse();

  if (isos.length === 0) {
    els.historyList.innerHTML = `<p class="empty-state">No days logged yet. Start with today.</p>`;
    return;
  }

  els.historyList.innerHTML = "";
  isos.forEach(iso => {
    const e = state.entries[iso];
    const score = entryCompletionScore(e);
    const goodPick = [e.gt1, e.gt2, e.gt3].filter(s => s && s.trim()).slice(0, 1)[0] || "";

    const div = document.createElement("div");
    div.className = "history-entry";

    const habitParts = [];
    const phoneN = (e.phoneDeepWork ? 1 : 0) + (e.phoneFreeBedtime ? 1 : 0);
    habitParts.push(`<strong>Phone</strong> ${phoneN}/2`);
    const gratN = [e.gt1, e.gt2, e.gt3].filter(s => s && s.trim()).length;
    habitParts.push(`<strong>Gratitude</strong> ${gratN}/3`);
    if (e.sleepHours) habitParts.push(`<strong>Slept</strong> ${e.sleepHours}h`);
    if (e.movementMinutes) habitParts.push(`<strong>Moved</strong> ${e.movementMinutes}m`);

    div.innerHTML = `
      <div class="history-date">${formatShort(iso)}</div>
      <div>
        <div class="history-summary">${habitParts.join(" · ")}</div>
        ${goodPick ? `<div class="history-good">"${escapeHtml(goodPick.trim())}"</div>` : ""}
      </div>
      <div class="history-score">
        <span><b>${e.mood}</b>mood</span>
        <span><b>${e.focus}</b>focus</span>
        <span><b>${e.sleepQuality}</b>sleep</span>
      </div>
    `;
    els.historyList.appendChild(div);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// ---- INSIGHTS VIEW ---------------------------------------------
function renderInsights() {
  const entries = Object.values(state.entries).filter(entryHasAnything);
  els.statDaysLogged.textContent = entries.length;
  els.statStreak.textContent = els.streakCount.textContent;

  if (entries.length === 0) {
    els.statMood.textContent = "—";
    els.statFocus.textContent = "—";
    els.statSleep.textContent = "—";
    els.statSleepHrs.textContent = "—";
    els.keystoneText.textContent = "Log a few days to surface your strongest habit.";
    els.keystoneBars.innerHTML = "";
    return;
  }

  const avg = (key) => {
    const vals = entries.map(e => Number(e[key])).filter(n => !isNaN(n) && n > 0);
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };

  const mood = avg("mood");
  const focus = avg("focus");
  const sleep = avg("sleepQuality");
  const sleepHrs = avg("sleepHours");

  els.statMood.textContent = mood ? mood.toFixed(1) : "—";
  els.statFocus.textContent = focus ? focus.toFixed(1) : "—";
  els.statSleep.textContent = sleep ? sleep.toFixed(1) : "—";
  els.statSleepHrs.textContent = sleepHrs ? sleepHrs.toFixed(1) + "h" : "—";

  // Keystone analysis: which habit was completed most often?
  const totals = {
    phone: 0, gratitude: 0, sleep: 0
  };
  entries.forEach(e => {
    if (e.phoneDeepWork && e.phoneFreeBedtime) totals.phone++;
    if (e.gt1.trim() && e.gt2.trim() && e.gt3.trim()) totals.gratitude++;
    if (
      e.sleepHours !== "" && Number(e.sleepHours) > 0 &&
      e.movementMinutes !== "" && Number(e.movementMinutes) >= 10
    ) totals.sleep++;
  });

  const total = entries.length;
  const pct = (n) => Math.round((n / total) * 100);

  const items = [
    { key: "phone", label: "Phone Boundaries", color: "sage", count: totals.phone },
    { key: "gratitude", label: "Three Good Things", color: "coral", count: totals.gratitude },
    { key: "sleep", label: "Sleep & Movement", color: "gold", count: totals.sleep },
  ];

  items.sort((a, b) => b.count - a.count);
  const top = items[0];
  if (top.count > 0) {
    els.keystoneText.textContent = `${top.label} is showing up most often. That's your keystone.`;
  } else {
    els.keystoneText.textContent = "Pick one habit and stick with it for a week.";
  }

  els.keystoneBars.innerHTML = items.map(item => `
    <div class="bar-row">
      <span class="bar-label">${item.label}</span>
      <div class="bar-track">
        <div class="bar-fill ${item.color}" style="width: ${pct(item.count)}%"></div>
      </div>
      <span class="bar-pct">${pct(item.count)}%</span>
    </div>
  `).join("");
}

// ---- EXPORT / RESET ---------------------------------------------
els.exportBtn.addEventListener("click", () => {
  const data = JSON.stringify(state, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `the-reset-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 200);
});

els.resetBtn.addEventListener("click", () => {
  if (!confirm("Reset all data and start a new 21-day cycle today?")) return;
  state = defaultState();
  saveState();
  loadTodayIntoForm();
  refreshTopBar();
  renderHistory();
  renderInsights();
  flashStatus("Reset.");
});

// ---- INIT -------------------------------------------------------
function init() {
  els.heroDate.textContent = formatHero(todayISO());
  loadTodayIntoForm();
  refreshTopBar();
}
init();
