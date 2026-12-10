import {
  KEY,
  today,
  days,
  shift,
  initial,
  weights,
  trend,
  plan,
  totals,
  week,
  projection,
  weeklyChange,
  validate,
  clamp,
} from "./model.js";
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  fmt = (n) => Math.round(n).toLocaleString(),
  date = (d) =>
    new Date(d + "T12:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  uid = () => crypto.randomUUID();

function icon(name) {
  const paths = {
    overview:
      '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    daily: '<path d="M12 4v16M4 12h16"/>',
    review: '<path d="m5 17 14-14M7 3h12v12"/>',
    settings:
      '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="15" cy="17" r="3" fill="currentColor"/>',
  };
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.review}</svg>`;
}
let state = initial(),
  loadError = false,
  selected = today(),
  tab = "overview";
try {
  const raw = localStorage.getItem(KEY);
  if (raw) state = validate(JSON.parse(raw));
  document.documentElement.dataset.theme = state.settings.theme;
} catch {
  loadError = true;
}
function toast(m) {
  $("#toast").textContent = m;
  $("#toast").classList.add("visible");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(
    () => $("#toast").classList.remove("visible"),
    4500,
  );
}
function save(next) {
  try {
    validate(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    state = next;
    render();
    return true;
  } catch (e) {
    toast("Not saved: " + e.message);
    return false;
  }
}
function mutate(fn) {
  try {
    const next = structuredClone(state);
    fn(next);
    return save(next);
  } catch (e) {
    toast("Not saved: " + e.message);
    return false;
  }
}
function head(k, title, sub) {
  return `<div class="pagehead"><p class="eyebrow">${k}</p><h1>${title}</h1><p class="muted">${sub}</p></div>`;
}
function stat(label, value, unit = "") {
  return `<div class="stat"><span>${label}</span><strong>${value}<small> ${unit}</small></strong></div>`;
}
function note(p) {
  return p.reached
    ? "You reached your goal. Your adaptive target now moves toward estimated maintenance."
    : p.remainingDays <= 0
      ? "Your goal date has passed. Choose a new date in Settings; avoid trying to catch up by eating less."
      : p.limited
        ? "Your deadline calls for a larger deficit than this app recommends. Keep a sustainable intake and consider extending your goal date."
        : p.stale
          ? "A fresh weigh-in will make this estimate more useful."
          : "Small steps add up. Your target updates with your weigh-ins and complete food logs.";
}
function chart() {
  const p = state.settings,
    ws = trend(state),
    min = Math.min(p.goalWeight, ...ws.map((w) => w.weight)) - 4,
    max = Math.max(p.startWeight, ...ws.map((w) => w.weight)) + 4,
    end = [p.goalDate, today()].sort().at(-1),
    span = Math.max(1, days(p.startDate, end)),
    x = (d) => 40 + (days(p.startDate, d) / span) * 570,
    y = (w) => 28 + ((max - w) / (max - min)) * 160;
  const path = (key) =>
    ws.map((w, i) => `${i ? "L" : "M"}${x(w.date)},${y(w[key])}`).join(" ");
  return `<div class="chart" role="img" aria-label="Weight chart. Latest ${pounds(plan(state).current)} pounds, target ${p.goalWeight} pounds on ${date(p.goalDate)}."><svg viewBox="0 0 650 235"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c6dfaa" stop-opacity=".4"/><stop offset="1" stop-color="#c6dfaa" stop-opacity="0"/></linearGradient></defs>${[max - 4, (min + max) / 2, p.goalWeight].map((v) => `<line x1="40" x2="612" y1="${y(v)}" y2="${y(v)}" stroke="#e1e5db"/><text x="0" y="${y(v) + 4}">${Math.round(v)}</text>`).join("")}<path d="M40,${y(p.startWeight)} L${x(p.goalDate)},${y(p.goalWeight)}" stroke="#a0a99a" stroke-width="2" stroke-dasharray="5 6" fill="none"/><path d="${path("weight")}" stroke="#b3b9ae" stroke-width="2" fill="none"/><path d="${path("trend")}" stroke="#355947" stroke-width="3" fill="none"/>${ws.map((w) => `<circle cx="${x(w.date)}" cy="${y(w.weight)}" r="4" fill="#355947"/>`).join("")}<text x="40" y="224">${date(p.startDate)}</text><text x="610" y="224" text-anchor="end">${date(end)}</text></svg></div><div class="legend"><span><i></i>Weight & smoothed trend</span><span><i class="dashed"></i>Goal path</span></div>`;
}
const pounds = (n) => Number(n).toFixed(1);
function backupReminder() {
  const last = state.lastBackup ? new Date(state.lastBackup) : null;
  const age = last
    ? Math.floor((Date.now() - last.getTime()) / 86400000)
    : Infinity;
  if (age < 7) return "";
  return `<section class="backup-reminder"><div><b>${last ? "Time to save a fresh backup" : "Protect your progress"}</b><p>${last ? `Your last backup was ${age} days ago.` : "Your progress lives on this device. Save a backup so you can restore it if needed."}</p></div><a class="secondary" href="#settings">Back up</a></section>`;
}
function importSummary(s) {
  const food = s.entries.filter((e) => e.type === "food").length,
    workouts = s.entries.filter((e) => e.type === "workout").length;
  return `<div class="import-summary"><b>Backup contents</b><div>${s.weights.length} weigh-ins · ${food} food entries · ${workouts} workouts · ${s.meals.length} favorites</div><small>Backup date: ${s.lastBackup ? esc(new Date(s.lastBackup).toLocaleString()) : "Not recorded"} · Most recent entry: ${[...s.weights.map((w) => w.date), ...s.entries.map((e) => e.date)].sort().at(-1) ?? "None"}</small></div>`;
}
function overview() {
  const p = plan(state),
    t = totals(state, today()),
    progress =
      clamp(
        ((state.settings.startWeight - p.current) /
          (state.settings.startWeight - state.settings.goalWeight)) *
          100,
        0,
        100,
      ) || 0,
    w = week(state),
    nextSunday = shift(
      today(),
      (7 - new Date(today() + "T12:00:00").getDay()) % 7,
    );
  return (
    head(
      "THE BIG PICTURE",
      "A little progress.<br>Every day.",
      "Your journey to a lighter, stronger you.",
    ) +
    `<section class="hero"><div><p class="eyebrow">CURRENT WEIGHT</p><div class="hero-number">${pounds(p.current)}<span> lb</span></div><p class="hero-caption">${pounds(Math.max(0, state.settings.startWeight - p.current))} lb down · ${pounds(Math.max(0, p.current - state.settings.goalWeight))} to go</p></div><div class="goalbadge"><span>THE GOAL</span><strong>${state.settings.goalWeight}</strong><span>BY ${date(state.settings.goalDate).toUpperCase()}, ${state.settings.goalDate.slice(0, 4)}</span></div><div class="progress"><div style="width:${progress}%"></div></div><div class="hero-footer"><span>${Math.round(progress)}% of the way</span><span>You’ve got this →</span></div></section><div class="stats">${stat("Trend weight", pounds(p.trend), "lb")}${stat("Days to goal", Math.max(0, p.remainingDays))}${stat("Recent pace", p.rate === null ? "—" : pounds(p.rate), "lb / wk")}</div><section class="card"><div class="sectionhead"><h2>Your trajectory</h2><span class="pill">${weights(state).length} weigh-ins</span></div>${chart()}<p class="caption">Trend smooths weekly fluctuations. ${p.rate === null ? "Add at least 3 weigh-ins over 2 weeks to see your pace." : "Pace uses up to 6 recent weigh-ins; it is not a forecast."}</p></section><div class="twocol"><section class="card"><div class="sectionhead"><h2>Today, at a glance</h2><a href="#daily">Open log →</a></div><div class="summary-number">${fmt(t.food)} <small>/ ${fmt(p.target)} cal</small></div><div class="meter"><i style="width:${clamp((t.food / p.target) * 100, 0, 100)}%"></i></div><p class="muted">${fmt(Math.abs(p.target - t.food))} calories ${t.food > p.target ? "above target" : "remaining"} · ${fmt(t.burn)} workout calories logged</p><button class="primary" data-action="food">+ Add food</button></section><section class="card reviewcard"><p class="eyebrow">YOUR WEEKLY RESET</p><h2>Sunday check-in</h2><p>${new Date(today() + "T12:00:00").getDay() === 0 ? "It’s Sunday. Step on the scale and check in." : `Next up: ${date(nextSunday)}. Same scale, morning, similar conditions.`}</p><div class="inline-stats"><span><b>${w.complete.length}/7</b> days complete</span><span><b>${w.workouts}</b> workouts</span></div><a class="textlink" href="#review">Review your week →</a></section></div><div class="callout"><span class="spark">✦</span><div><b>Your plan moves with you</b><p>${note(p)}</p></div></div>${backupReminder()}`
  );
}
function daily() {
  const p = plan(state, selected),
    target =
      selected < today() ? (state.targets[selected] ?? p.target) : p.target,
    t = totals(state, selected),
    complete = state.completed.includes(selected),
    deficit = p.maintenance + t.burn * state.settings.exerciseCredit - t.food,
    entries = state.entries.filter((e) => e.date === selected),
    canCopyYesterday =
      selected !== state.settings.startDate &&
      state.entries.some(
        (e) => e.date === shift(selected, -1) && e.type === "food",
      );
  return (
    head(
      "ONE DAY AT A TIME",
      "Your daily log",
      "Food, movement, and a little consistency.",
    ) +
    `<div class="datebar"><button class="iconbtn" data-action="prev" aria-label="Previous day" ${selected <= state.settings.startDate ? "disabled" : ""}>‹</button><label class="date-label"><span class="sr-only">Log date</span><input id="logdate" type="date" value="${selected}" min="${state.settings.startDate}" max="${today()}"></label><button class="iconbtn" data-action="next" aria-label="Next day" ${selected >= today() ? "disabled" : ""}>›</button></div><section class="card caloriecard"><div class="calorie-ring" style="--progress:${clamp((t.food / target) * 100, 0, 100)}%"><div><strong>${fmt(Math.abs(target - t.food))}</strong><span>${t.food > target ? "above target" : "cal remaining"}</span></div></div><div class="calorie-details">${stat("Eaten", fmt(t.food), "cal")}${stat("Food target", fmt(target), "cal")}${stat("Workout burn", fmt(t.burn), "cal")}</div></section><div class="actions"><button class="primary" data-action="food">+ Add food</button><button class="secondary" data-action="workout">+ Workout</button>${canCopyYesterday ? `<button class="secondary" data-action="copyday">Copy yesterday</button>` : ""}</div><section class="card"><div class="sectionhead"><h2>Saved favorites</h2><span class="caption">Tap to log</span></div><div class="favorites">${state.meals.length ? state.meals.map((m) => `<div class="favorite"><button data-action="usemeal" data-id="${esc(m.id)}"><span>${esc(m.name)}</span><small>${fmt(m.calories)} cal · + add</small></button><button class="iconbtn" data-action="deletemeal" data-id="${esc(m.id)}" aria-label="Delete saved ${esc(m.name)}">×</button></div>`).join("") : '<p class="empty">Your go-to meals belong here.<br>Save a favorite when you add food.</p>'}</div></section><section class="card"><div class="sectionhead"><h2>The day’s entries</h2><span class="pill">${entries.length} entries</span></div>${entries.length ? entries.map((e) => `<div class="entry"><div class="entryicon">${e.type === "food" ? "◒" : "→"}</div><div class="entryname"><b>${esc(e.name)}</b><small>${e.type === "food" ? "Food" : "Workout · estimated burn"}</small></div><b>${fmt(e.calories)}<small> cal</small></b><button class="iconbtn" data-action="editentry" data-id="${esc(e.id)}" aria-label="Edit ${esc(e.name)}">Edit</button></div>`).join("") : '<div class="empty"><span class="emptyicon">＋</span><b>A fresh page.</b><p>Add your first meal or workout for this day.</p></div>'}<button class="complete ${complete ? "done" : ""}" data-action="complete">${complete ? "✓ Day marked complete · reopen" : "Mark food log complete"}</button><p class="caption">Only complete days contribute to intake averages and calibration. Adding or editing food reopens the day.</p></section><div class="callout"><span class="spark">≈</span><div><b>${complete ? `Estimated daily ${deficit >= 0 ? "deficit" : "surplus"}: ${fmt(Math.abs(deficit))} cal` : "Complete the food log to review your deficit"}</b><p>Estimated maintenance ${fmt(p.maintenance)} + ${fmt(t.burn * state.settings.exerciseCredit)} credited workout calories − ${fmt(t.food)} eaten. ${Math.round(state.settings.exerciseCredit * 100)}% of logged burn is credited; food targets don’t increase with workouts.</p></div></div>`
  );
}
function review() {
  const p = plan(state),
    w = week(state),
    ws = weights(state).slice().reverse(),
    change = weeklyChange(state),
    eta = projection(state);
  return (
    head(
      "PAUSE. REFLECT. RESET.",
      "Your weekly review",
      "Sunday mornings. One weigh-in. A fresh perspective.",
    ) +
    `<section class="card weighcard"><div><p class="eyebrow">STEP ON, CHECK IN</p><h2>How are you doing?</h2><p class="muted">The number is a data point, not a grade.</p></div><button class="primary" data-action="weight">+ Weekly weigh-in</button></section><div class="stats">${stat("Complete days", `${w.complete.length}/7`)}${stat("Avg. intake", w.average === null ? "—" : fmt(w.average), "cal")}${stat("Workouts", w.workouts)}</div>${change ? `<section class="card change-card"><h2>Since your last weigh-in</h2><p><b>${change.measured > 0 ? "+" : ""}${pounds(change.measured)} lb</b> scale change · <b>${change.trend > 0 ? "+" : ""}${pounds(change.trend)} lb</b> trend change</p><small>${date(change.from)} to ${date(change.to)}. Water and normal fluctuations affect the scale.</small></section>` : ""}<section class="card"><div class="sectionhead"><h2>Last 7 days</h2><span class="caption">${date(w.dates[0])} – ${date(today())}</span></div><div class="weekgrid">${w.dates.map((d) => `<a href="#daily" data-date="${d}" class="week-day ${state.completed.includes(d) ? "checked" : ""}" aria-label="${date(d)}, ${state.completed.includes(d) ? "complete" : "incomplete"}"><span>${new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "narrow" })}</span><b>${state.completed.includes(d) ? "✓" : "·"}</b><small>${date(d).split(" ")[1]}</small></a>`).join("")}</div></section><section class="card"><p class="eyebrow">YOUR ADAPTIVE PLAN</p><h2>${fmt(p.target)} <small>calories / day</small></h2><p>${note(p)}</p>${eta ? `<div class="projection"><span>Estimated goal date at your recent pace</span><b>${date(eta.date)}, ${eta.date.slice(0, 4)}</b><small>Based on your recent trend; this is an estimate, not a promise.</small></div>` : `<div class="projection"><span>Goal date estimate</span><b>Building your trend</b><small>Add 3 weigh-ins spanning at least 14 days to see an estimate.</small></div>`}<div class="planrows"><div><span>Estimated maintenance</span><b>${fmt(p.maintenance)} cal</b></div><div><span>Suggested food target</span><b>${fmt(p.suggested)} cal</b></div><div><span>Recent weight change</span><b>${p.rate === null ? "Building your trend" : pounds(p.rate) + " lb / week"}</b></div><div><span>Required goal pace</span><b>${p.remainingDays > 0 ? pounds((p.left * 7) / p.remainingDays) + " lb / week" : "Update goal date"}</b></div></div>${p.rate !== null && p.rate > 2 ? '<p class="notice">Your recent loss is above 2 lb/week. Avoid cutting further; consider reviewing intake and symptoms with a health professional.</p>' : ""}<p class="caption">${p.calibrated ? "Refined with your complete food logs and recent weight trend." : "Formula estimate for now. Calibration needs 4 weigh-ins spanning at least 21 days and at least 85% of those food logs marked complete."} Automatic targets use a maximum estimated 750-calorie deficit and your intake floor. Single weigh-ins can reflect water changes.</p><a href="#settings" class="textlink">Adjust your plan →</a></section><section class="card"><div class="sectionhead"><h2>Weigh-in journal</h2><span class="pill">lb</span></div>${ws.map((w) => `<div class="weightrow"><div><b>${date(w.date)}, ${w.date.slice(0, 4)}</b><small>${esc(w.note || "Checked in. Kept going.")}</small></div><strong>${pounds(w.weight)}</strong>${w.note === "Starting point" && !state.weights.some((a) => a.date === w.date) ? '<span class="caption">Start</span>' : `<button class="iconbtn" data-action="editweight" data-id="${w.date}" aria-label="Edit weigh-in ${w.date}">Edit</button>`}</div>`).join("")}</section>`
  );
}
function field(label, name, value, type = "number", attrs = "") {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs} required></label>`;
}
function options(name, label, items, value) {
  return `<label>${label}<select name="${name}">${items.map(([v, l]) => `<option value="${v}" ${String(v) === String(value) ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
}
function settings() {
  const s = state.settings;
  return (
    head(
      "MAKE IT YOURS",
      "Your plan & preferences",
      "A plan that fits your life as it changes.",
    ) +
    `<form id="settingsform"><section class="card"><h2>The starting point</h2><div class="formgrid">${field("Starting weight · lb", "startWeight", s.startWeight, "number", 'min="70" max="700" step="0.1"')}${field("Goal weight · lb", "goalWeight", s.goalWeight, "number", 'min="70" max="700" step="0.1"')}${field("Start date", "startDate", s.startDate, "date")}${field("Goal date", "goalDate", s.goalDate, "date")}${field("Height · inches", "height", s.height, "number", 'min="48" max="90" step="0.1"')}${field("Age · years", "age", s.age, "number", 'min="18" max="100"')}${options(
      "sex",
      "Metabolic formula",
      [
        ["male", "Male"],
        ["female", "Female"],
      ],
      s.sex,
    )}${options(
      "activity",
      "Everyday activity",
      [
        [1.2, "Sedentary · mostly seated"],
        [1.375, "Lightly active · on your feet some"],
        [1.55, "Moderately active · on your feet often"],
        [1.725, "Very active · physical job"],
      ],
      s.activity,
    )}</div><p class="caption">Choose everyday activity excluding workouts you log separately. This avoids counting them twice.</p></section><section class="card"><h2>Appearance</h2><div class="formgrid">${options(
      "theme",
      "Color theme",
      [
        ["system", "Use device setting"],
        ["light", "Light"],
        ["dark", "Dark"],
      ],
      s.theme,
    )}</div><p class="caption">System follows your iPhone or browser appearance.</p></section><section class="card"><h2>Calorie planning</h2><label class="toggle"><input type="checkbox" name="adaptive" ${s.adaptive ? "checked" : ""}><span><b>Adapt my daily target</b><small>Recalculate using weight, goal date, and qualified log history.</small></span></label><div class="formgrid">${field("Manual daily target · cal", "manualTarget", s.manualTarget, "number", 'min="1600" max="6000" step="25"')}${field("Minimum adaptive intake · cal", "floor", s.floor, "number", 'min="1600" max="4000" step="25"')}${options(
      "exerciseCredit",
      "Workout calories credited",
      [
        [0, "0% · log only"],
        [0.5, "50% · conservative estimate"],
        [1, "100% · full estimate"],
      ],
      s.exerciseCredit,
    )}</div><p class="caption">Manual target applies when adaptive mode is off. The 1,600 minimum is an app guardrail, not a personalized safety assessment. Workout estimates can be inaccurate; credited burn affects deficit estimates, not your food allowance.</p><button class="primary" type="submit">Save preferences</button></section></form><section class="card"><h2>Your data, your device</h2><p>Entries stay in this browser or home-screen app. No account, analytics, or cloud sync. Clearing website data or losing your phone can erase them.</p><p class="caption">${state.lastBackup ? "Last backup: " + esc(new Date(state.lastBackup).toLocaleDateString()) : "No backup yet. Save one regularly to Files or iCloud Drive."}</p><div class="actions"><button class="secondary" data-action="export">Export backup</button><button type="button" class="secondary" data-action="import">Restore backup</button><input id="importfile" type="file" accept="application/json,.json" hidden></div></section><section class="card"><h2>On your iPhone</h2><ol><li>Open this site in Safari.</li><li>Tap Share → Add to Home Screen.</li><li>Enable Open as Web App if shown, then tap Add.</li></ol><p class="caption">Open once while online to cache the app. Install before you start logging, and consistently use the home-screen app. Safari and installed apps may use separate storage; use backup/restore to move entries.</p></section><section class="card methodology"><h2>Behind the numbers</h2><p>Maintenance begins with Mifflin–St Jeor resting energy × your everyday activity factor, using a smoothed weight. With enough complete logs, it blends in 30% of a bounded estimate from food intake, credited workouts, and weight-change rate. Missing days are never treated as zero intake.</p><p>The 3,500-calorie-per-pound conversion is a rough planning heuristic. Metabolism, water, logging accuracy, and activity change; these numbers cannot guarantee a weight or date. Trend uses 50% of each new weigh-in and 50% of the previous trend. Consult a clinician or dietitian to personalize an aggressive calorie target.</p><p><a href="https://www.cdc.gov/healthy-weight-growth/losing-weight/" target="_blank" rel="noopener">CDC: sustainable weight loss →</a><br><a href="https://www.niddk.nih.gov/health-information/weight-management/adult-overweight-obesity/eating-physical-activity" target="_blank" rel="noopener">NIDDK: changing energy needs →</a><br><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Mifflin–St Jeor equation →</a></p></section>`
  );
}
const iconForNav = icon;
function render() {
  document.documentElement.dataset.theme = state.settings.theme || "system";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta)
    meta.content =
      state.settings.theme === "dark" ||
      (state.settings.theme === "system" &&
        matchMedia("(prefers-color-scheme: dark)").matches)
        ? "#111a17"
        : "#f4f5ef";
  tab = location.hash.slice(1) || "overview";
  if (!["overview", "daily", "review", "settings"].includes(tab))
    tab = "overview";
  $("#main").innerHTML = loadError
    ? head(
        "DATA RECOVERY",
        "Your saved data needs attention",
        "The original data has been preserved. Export it before restoring a valid backup.",
      ) +
      '<button class="primary" data-action="rawexport">Export original data</button><button type="button" class="secondary" data-action="import">Restore valid backup</button><input id="importfile" type="file" accept=".json" hidden>'
    : { overview, daily, review, settings }[tab]();
  $("#nav").innerHTML = [
    ["overview", "◫", "Overview"],
    ["daily", "＋", "Daily log"],
    ["review", "→", "Review"],
    ["settings", "⚙", "Settings"],
  ]
    .map(
      ([id, icon, label]) =>
        `<a href="#${id}" ${tab === id ? 'aria-current="page"' : ""}><span>${iconForNav(id)}</span>${label}</a>`,
    )
    .join("");
  document.querySelector(".brandmark").innerHTML = icon("review");
  $("#connection").textContent = navigator.onLine
    ? "● On this device"
    : "● Offline · saved locally";
}
function modal(html) {
  $("#dialog").innerHTML = html;
  $("#dialog").showModal();
}
function modalhead(title) {
  return `<div class="sectionhead"><h2>${title}</h2><button type="button" class="iconbtn" data-action="close" aria-label="Close dialog">×</button></div>`;
}
function entryform(type, id) {
  const e = state.entries.find((e) => e.id === id);
  modal(
    `<form id="entryform" data-type="${type}" data-id="${e ? esc(e.id) : ""}">${modalhead(e ? "Edit entry" : type === "food" ? "Add a little fuel" : "Log your movement")}<p class="caption">${date(e?.date ?? (tab === "daily" ? selected : today()))} · ${type === "food" ? "All food counts, including snacks and drinks." : "Use active workout calories, not total daily burn."}</p>${field(type === "food" ? "Meal or snack" : "Workout name", "name", e?.name ?? "", "text", 'maxlength="100" placeholder="' + (type === "food" ? "e.g. Turkey sandwich" : "e.g. Evening walk") + '"')}${field(type === "food" ? "Calories eaten" : "Estimated calories burned", "calories", e?.calories ?? "", "number", 'min="1" max="10000" step="1" inputmode="numeric" placeholder="0"')}${type === "food" ? '<label class="toggle"><input name="favorite" type="checkbox"><span>Save as a favorite</span></label>' : ""}<button type="submit" class="primary full">${e ? "Save changes" : "Add " + (type === "food" ? "food" : "workout")}</button>${e ? '<button type="button" class="danger full" data-action="deleteentry" data-id="' + esc(e.id) + '">Delete entry</button>' : ""}</form>`,
  );
}
function weightform(d) {
  const w = state.weights.find((w) => w.date === d);
  modal(
    `<form id="weightform" data-original="${w?.date ?? ""}">${modalhead(w ? "Edit weigh-in" : "Your weekly check-in")}${field("Weigh-in date", "date", w?.date ?? today(), "date", `min="${state.settings.startDate}" max="${today()}"`)}${field("Weight · lb", "weight", w?.weight ?? "", "number", 'min="70" max="700" step="0.1" inputmode="decimal" placeholder="220.0"')}<label>Your reflection <span class="caption">optional</span><textarea name="note" maxlength="1000" placeholder="Energy, sleep, wins, or what to try next week…">${esc(w?.note ?? "")}</textarea></label><button class="primary full" type="submit">Save weigh-in</button>${w ? `<button type="button" class="danger full" data-action="deleteweight" data-id="${w.date}">Delete weigh-in</button>` : ""}</form>`,
  );
}
function download(data, name) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function markTarget(s, d) {
  if (!s.targets[d] || d === today()) s.targets[d] = plan(s, d).target;
  s.completed = s.completed.filter((x) => x !== d);
}
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-action],[data-date]");
  if (!el) return;
  if (el.dataset.date) {
    if (el.dataset.date >= state.settings.startDate) selected = el.dataset.date;
    return;
  }
  const a = el.dataset.action,
    id = el.dataset.id;
  if (a === "import") $("#importfile").click();
  if (a === "close") $("#dialog").close();
  if (a === "cancel-import") {
    window.pendingImport = null;
    $("#dialog").close();
  }
  if (a === "confirm-import") {
    const next = window.pendingImport;
    if (next && confirm("Replace current data with this backup?")) {
      if ($("#pre-restore-backup")?.checked)
        download(
          JSON.stringify(state, null, 2),
          "project-180-before-restore-" + today() + ".json",
        );
      if (save(next)) {
        loadError = false;
        selected = today();
        window.pendingImport = null;
        $("#dialog").close();
        toast("Backup restored");
      }
    }
  }
  if (a === "copyday") {
    const previous = shift(selected, -1),
      foods = state.entries.filter(
        (e) => e.date === previous && e.type === "food",
      );
    if (
      foods.length &&
      confirm(`Copy ${foods.length} food entries from ${date(previous)}?`)
    )
      mutate((s) => {
        markTarget(s, selected);
        foods.forEach((e) =>
          s.entries.push({ ...e, id: uid(), date: selected }),
        );
      });
  }
  if (a === "food" || a === "workout")
    entryform(a === "food" ? "food" : "workout");
  if (a === "editentry") {
    const e = state.entries.find((e) => e.id === id);
    entryform(e.type, id);
  }
  if (a === "weight" || a === "editweight") weightform(id);
  if (a === "prev" || a === "next") {
    selected = shift(selected, a === "prev" ? -1 : 1);
    render();
  }
  if (a === "usemeal") {
    const m = state.meals.find((m) => m.id === id);
    if (
      mutate((s) => {
        markTarget(s, selected);
        s.entries.push({
          id: uid(),
          date: selected,
          type: "food",
          name: m.name,
          calories: m.calories,
        });
      })
    )
      toast(m.name + " added");
  }
  if (a === "complete") {
    if (
      !state.completed.includes(selected) &&
      !state.entries.some((e) => e.date === selected && e.type === "food")
    ) {
      toast("Log your food before marking the day complete.");
      return;
    }
    mutate((s) => {
      if (s.completed.includes(selected))
        s.completed = s.completed.filter((d) => d !== selected);
      else {
        markTarget(s, selected);
        s.completed.push(selected);
      }
    });
  }
  if (a === "deleteentry" && confirm("Delete this entry?")) {
    if (
      mutate((s) => {
        const e = s.entries.find((e) => e.id === id);
        markTarget(s, e.date);
        s.entries = s.entries.filter((e) => e.id !== id);
      })
    )
      $("#dialog").close();
  }
  if (
    a === "deletemeal" &&
    confirm("Remove this saved favorite? Existing logs stay saved.")
  )
    mutate((s) => (s.meals = s.meals.filter((m) => m.id !== id)));
  if (a === "deleteweight" && confirm("Delete this weigh-in?")) {
    if (mutate((s) => (s.weights = s.weights.filter((w) => w.date !== id))))
      $("#dialog").close();
  }
  if (a === "export") {
    const n = structuredClone(state);
    n.lastBackup = new Date().toISOString();
    download(
      JSON.stringify(n, null, 2),
      "project-180-backup-" + today() + ".json",
    );
    if (save(n)) toast("Backup downloaded. Keep it in Files or iCloud Drive.");
  }
  if (a === "rawexport")
    download(localStorage.getItem(KEY) ?? "", "project-180-recovery.json");
});
document.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = ev.target,
    v = Object.fromEntries(new FormData(f));
  if (f.id === "entryform") {
    const id = f.dataset.id,
      type = f.dataset.type,
      e = state.entries.find((e) => e.id === id),
      d = e?.date ?? (tab === "daily" ? selected : today());
    if (!v.name.trim()) {
      toast("Add a name for this entry.");
      return;
    }
    if (
      mutate((s) => {
        markTarget(s, d);
        const entry = {
          id: id || uid(),
          type,
          date: d,
          name: v.name.trim(),
          calories: Number(v.calories),
        };
        s.entries = s.entries.filter((e) => e.id !== id);
        s.entries.push(entry);
        if (v.favorite)
          s.meals.push({
            id: uid(),
            name: entry.name,
            calories: entry.calories,
          });
      })
    ) {
      $("#dialog").close();
      toast("Entry saved");
    }
  }
  if (f.id === "weightform") {
    const original = f.dataset.original;
    if (
      state.weights.some((w) => w.date === v.date && w.date !== original) &&
      !confirm("Replace the existing weigh-in for this date?")
    )
      return;
    if (
      mutate((s) => {
        s.weights = s.weights.filter(
          (w) => w.date !== v.date && w.date !== original,
        );
        s.weights.push({
          date: v.date,
          weight: Number(v.weight),
          note: v.note.trim(),
        });
      })
    ) {
      $("#dialog").close();
      toast("Check-in saved. Your plan is updated.");
    }
  }
  if (f.id === "settingsform") {
    if (
      mutate((s) => {
        for (const k of ["startDate", "goalDate", "sex", "theme"])
          s.settings[k] = v[k];
        for (const k of [
          "startWeight",
          "goalWeight",
          "height",
          "age",
          "activity",
          "manualTarget",
          "floor",
          "exerciseCredit",
        ])
          s.settings[k] = Number(v[k]);
        s.settings.adaptive = !!v.adaptive;
        if (s.settings.startDate > today())
          throw Error("Start date cannot be in the future.");
      })
    ) {
      selected =
        selected < state.settings.startDate
          ? state.settings.startDate
          : selected;
      toast("Preferences saved");
    }
  }
});
document.addEventListener("change", async (ev) => {
  if (ev.target.id === "logdate") {
    selected = ev.target.value || today();
    if (selected < state.settings.startDate || selected > today())
      selected = today();
    render();
  }
  if (ev.target.id === "importfile") {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      if (file.size > 10000000)
        throw Error("Backup is too large (10 MB maximum).");
      const next = validate(JSON.parse(await file.text()));
      window.pendingImport = next;
      modal(
        `<div class="sectionhead"><h2>Review backup</h2><button type="button" class="iconbtn" data-action="cancel-import">×</button></div>${importSummary(next)}<p>Restoring replaces data currently saved on this device.</p><label class="toggle"><input id="pre-restore-backup" type="checkbox" checked><span>Download a backup of current data first</span></label><button type="button" class="primary full" data-action="confirm-import">Continue with restore</button><button type="button" class="secondary full" data-action="cancel-import">Cancel</button>`,
      );
      ev.target.value = "";
    } catch (e) {
      toast("Could not restore: " + e.message);
    }
    ev.target.value = "";
  }
});
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
  $("#main").focus({ preventScroll: true });
});
window.addEventListener("online", render);
window.addEventListener("offline", render);
window.addEventListener("storage", (e) => {
  if (e.key === KEY) {
    try {
      state = e.newValue ? validate(JSON.parse(e.newValue)) : initial();
      loadError = false;
      render();
    } catch {
      loadError = true;
      render();
    }
  }
});
let lastToday = today();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && lastToday !== today()) {
    if (selected === lastToday) selected = today();
    lastToday = today();
    render();
  }
});
render();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      toast("Offline setup unavailable. You can still use the app online."),
    );
