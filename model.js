export const KEY = "project180.v1";
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const dayNumber = (d) => Date.parse(d + "T12:00:00Z") / 86400000;
export const days = (a, b) => Math.round(dayNumber(b) - dayNumber(a));
export const shift = (d, n) =>
  new Date((dayNumber(d) + n) * 86400000).toISOString().slice(0, 10);
export const validDate = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(dayNumber(d)) &&
  shift(d, 0) === d;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function initial() {
  return {
    version: 1,
    settings: {
      startDate: "2026-12-09",
      startWeight: 220,
      goalWeight: 180,
      goalDate: "2027-06-01",
      height: 70,
      age: 28,
      sex: "male",
      activity: 1.2,
      manualTarget: 1600,
      floor: 1600,
      adaptive: true,
      exerciseCredit: 0.5,
    },
    weights: [],
    entries: [],
    meals: [],
    completed: [],
    targets: {},
    lastBackup: null,
  };
}
export function weights(s, asOf = today()) {
  return [
    {
      date: s.settings.startDate,
      weight: s.settings.startWeight,
      note: "Starting point",
    },
    ...s.weights,
  ]
    .filter((w) => w.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((w, i, a) => i === a.length - 1 || w.date !== a[i + 1].date);
}
export function trend(s, asOf = today()) {
  const ws = weights(s, asOf);
  let smooth = ws[0]?.weight ?? s.settings.startWeight;
  return ws.map((w, i) => {
    smooth = i ? 0.5 * w.weight + 0.5 * smooth : w.weight;
    return { ...w, trend: smooth };
  });
}
export function pace(s, asOf = today()) {
  const ws = s.weights
    .filter((w) => w.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6);
  if (ws.length < 3 || days(ws[0].date, ws.at(-1).date) < 14) return null;
  const xs = ws.map((w) => days(ws[0].date, w.date)),
    xm = xs.reduce((a, b) => a + b) / xs.length,
    ym = ws.reduce((a, w) => a + w.weight, 0) / ws.length;
  return (
    (-7 * ws.reduce((a, w, i) => a + (xs[i] - xm) * (w.weight - ym), 0)) /
    xs.reduce((a, x) => a + (x - xm) ** 2, 0)
  );
}
export function totals(s, date) {
  return s.entries
    .filter((e) => e.date === date)
    .reduce(
      (a, e) => {
        a[e.type === "food" ? "food" : "burn"] += e.calories;
        if (e.type === "workout") a.workouts++;
        return a;
      },
      { food: 0, burn: 0, workouts: 0 },
    );
}
export function plan(s, asOf = today()) {
  const p = s.settings,
    ws = weights(s, asOf),
    current = ws.at(-1)?.weight ?? p.startWeight,
    tw = trend(s, asOf).at(-1)?.trend ?? current;
  const formula =
    (10 * (tw / 2.2046226218) +
      6.25 * p.height * 2.54 -
      5 * p.age +
      (p.sex === "male" ? 5 : -161)) *
    p.activity;
  let maintenance = formula,
    calibrated = false,
    coverage = 0;
  const recent = ws.filter((w) => days(w.date, asOf) <= 42);
  const rate = pace(s, asOf);
  if (recent.length >= 4) {
    const first = recent[0].date,
      last = recent.at(-1).date,
      span = days(first, last),
      complete = s.completed.filter((d) => d >= first && d < last);
    coverage = span ? complete.length / span : 0;
    if (
      span >= 21 &&
      coverage >= 0.85 &&
      rate !== null &&
      Math.abs(rate) <= 3
    ) {
      const avg =
        complete.reduce((a, d) => {
          const t = totals(s, d);
          return a + t.food - t.burn * p.exerciseCredit;
        }, 0) / complete.length;
      const observed = avg + rate * 500;
      maintenance =
        0.7 * formula + 0.3 * clamp(observed, formula * 0.8, formula * 1.2);
      calibrated = true;
    }
  }
  const left = Math.max(0, tw - p.goalWeight),
    remainingDays = days(asOf, p.goalDate),
    needed =
      left === 0
        ? 0
        : remainingDays > 0
          ? (left * 3500) / remainingDays
          : Infinity;
  const deficit = Math.min(750, needed),
    raw = maintenance - deficit;
  const suggested = Math.max(
    p.floor,
    Math.ceil(Math.max(p.floor, raw) / 25) * 25,
  );
  const target = p.adaptive ? suggested : p.manualTarget,
    expected = Math.max(0, (maintenance - target) / 500);
  return {
    current,
    trend: tw,
    maintenance: Math.round(maintenance),
    target,
    suggested,
    rate,
    calibrated,
    coverage,
    needed,
    remainingDays,
    left,
    expected,
    limited: left > 0 && (needed > 750 || raw < p.floor),
    reached: tw <= p.goalWeight,
    stale: ws.length > 0 && days(ws.at(-1).date, asOf) > 10,
  };
}
export function projection(s, asOf = today()) {
  const p = plan(s, asOf);
  const actual = s.weights
    .filter((w) => w.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (
    p.rate === null ||
    p.rate <= 0 ||
    actual.at(-1)?.weight <= s.settings.goalWeight ||
    actual.length < 3 ||
    days(actual[0].date, actual.at(-1).date) < 14
  )
    return null;
  const daysToGoal = Math.ceil(
    ((actual.at(-1).weight - s.settings.goalWeight) / p.rate) * 7,
  );
  if (!Number.isFinite(daysToGoal) || daysToGoal > 36500) return null;
  return { days: daysToGoal, date: shift(asOf, daysToGoal), pace: p.rate };
}
export function weeklyChange(s, asOf = today()) {
  const ws = weights(s, asOf);
  if (ws.length < 2) return null;
  const latest = ws.at(-1),
    previous = [...ws.slice(0, -1)]
      .reverse()
      .find((w) => days(w.date, latest.date) >= 5);
  if (!previous) return null;
  const tr = trend(s, asOf),
    latestTrend = tr.at(-1),
    previousTrend = [...tr.slice(0, -1)]
      .reverse()
      .find((w) => w.date === previous.date);
  return {
    measured: latest.weight - previous.weight,
    trend: latestTrend.trend - previousTrend.trend,
    from: previous.date,
    to: latest.date,
  };
}
export function week(s, end = today()) {
  const dates = Array.from({ length: 7 }, (_, i) => shift(end, i - 6)),
    complete = dates.filter((d) => s.completed.includes(d));
  return {
    dates,
    complete,
    average: complete.length
      ? Math.round(
          complete.reduce((a, d) => a + totals(s, d).food, 0) / complete.length,
        )
      : null,
    workouts: dates.reduce((a, d) => a + totals(s, d).workouts, 0),
  };
}
export function validate(s) {
  const num = (n, a, b) =>
      typeof n === "number" && Number.isFinite(n) && n >= a && n <= b,
    txt = (t, max = 200) => typeof t === "string" && t.length <= max;
  if (!s || s.version !== 1 || !s.settings)
    throw Error("This is not a Project 180 backup.");
  const p = s.settings;
  if (p.theme === undefined) p.theme = "system";
  if (!["system", "light", "dark"].includes(p.theme))
    throw Error("Invalid appearance preference.");
  if (
    !validDate(p.startDate) ||
    !validDate(p.goalDate) ||
    p.goalDate <= p.startDate ||
    !num(p.startWeight, 70, 700) ||
    !num(p.goalWeight, 70, p.startWeight) ||
    !num(p.height, 48, 90) ||
    !num(p.age, 18, 100) ||
    !["male", "female"].includes(p.sex) ||
    ![1.2, 1.375, 1.55, 1.725].includes(p.activity) ||
    !num(p.floor, 1600, 4000) ||
    !num(p.manualTarget, p.floor, 6000) ||
    typeof p.adaptive !== "boolean" ||
    ![0, 0.5, 1].includes(p.exerciseCredit)
  )
    throw Error(
      "Check your profile, dates, and calorie settings. Minimum target is 1,600.",
    );
  for (const name of ["weights", "entries", "meals", "completed"])
    if (!Array.isArray(s[name]) || s[name].length > 50000)
      throw Error("Invalid backup records.");
  if (
    s.weights.some(
      (w) =>
        !validDate(w.date) ||
        w.date < p.startDate ||
        w.date > today() ||
        !num(w.weight, 70, 700) ||
        !txt(w.note ?? "", 1000),
    )
  )
    throw Error("Invalid weigh-in.");
  if (
    s.entries.some(
      (e) =>
        !txt(e.id) ||
        !validDate(e.date) ||
        e.date < p.startDate ||
        e.date > today() ||
        !["food", "workout"].includes(e.type) ||
        !txt(e.name, 100) ||
        !num(e.calories, 1, 10000),
    )
  )
    throw Error("Invalid log entry.");
  if (
    s.meals.some(
      (m) => !txt(m.id) || !txt(m.name, 100) || !num(m.calories, 1, 10000),
    )
  )
    throw Error("Invalid saved meal.");
  if (
    s.completed.some((d) => !validDate(d) || d < p.startDate || d > today()) ||
    new Set(s.completed).size !== s.completed.length
  )
    throw Error("Invalid complete days.");
  if (
    new Set(s.weights.map((w) => w.date)).size !== s.weights.length ||
    new Set(s.entries.map((e) => e.id)).size !== s.entries.length ||
    new Set(s.meals.map((m) => m.id)).size !== s.meals.length
  )
    throw Error("Duplicate records in backup.");
  if (
    !s.targets ||
    typeof s.targets !== "object" ||
    Array.isArray(s.targets) ||
    Object.entries(s.targets).some(
      ([d, t]) => !validDate(d) || !num(t, 1600, 10000),
    )
  )
    throw Error("Invalid target history.");
  return s;
}
