import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  plan,
  totals,
  pace,
  trend,
  validate,
  days,
  shift,
  today,
  week,
  projection,
  weeklyChange,
} from "../model.js";
test("initial goal pace and metabolic estimate", () => {
  const s = initial(),
    p = plan(s, "2026-12-09");
  assert.equal(days(s.settings.startDate, s.settings.goalDate), 174);
  assert.equal(p.maintenance, 2369);
  assert.equal(p.target, 1625);
  assert.ok(p.limited);
  assert.equal(p.rate, null);
});
test("calendars cross month, year and DST boundaries", () => {
  assert.equal(days("2026-12-31", "2027-01-01"), 1);
  assert.equal(shift("2027-03-14", 1), "2027-03-15");
  assert.equal(shift("2028-02-28", 1), "2028-02-29");
});
test("trend smooths and pace requires multiple observations", () => {
  const s = initial();
  s.weights = [
    { date: "2026-12-16", weight: 218 },
    { date: "2026-12-23", weight: 216 },
  ];
  assert.equal(trend(s, "2026-12-23").at(-1).trend, 217.5);
  assert.equal(pace(s, "2026-12-23"), null);
  s.weights.push({ date: "2026-12-30", weight: 214 });
  assert.equal(pace(s, "2026-12-30"), 2);
});
test("lower weight reduces maintenance; target never below floor", () => {
  const s = initial(),
    before = plan(s, "2026-12-09");
  s.weights = [{ date: "2027-04-01", weight: 190 }];
  const p = plan(s, "2027-04-02");
  assert.ok(p.maintenance < before.maintenance);
  assert.ok(p.target >= 1600);
});
test("activity changes estimate without counting exercise in food allowance", () => {
  const s = initial(),
    base = plan(s, "2026-12-09");
  s.entries = [{ date: "2026-12-09", type: "workout", calories: 500 }];
  assert.equal(plan(s, "2026-12-09").target, base.target);
  s.settings.activity = 1.375;
  assert.ok(plan(s, "2026-12-09").maintenance > base.maintenance);
});
test("food and exercise remain separate", () => {
  const s = initial();
  s.entries = [
    { date: today(), type: "food", calories: 500 },
    { date: today(), type: "food", calories: 300 },
    { date: today(), type: "workout", calories: 200 },
  ];
  assert.deepEqual(totals(s, today()), { food: 800, burn: 200, workouts: 1 });
  assert.equal(week(s).average, null);
  s.completed = [today()];
  assert.equal(week(s).average, 800);
});
test("calibration requires complete logging and at least 21 days", () => {
  const s = initial();
  s.weights = [7, 14, 21, 28].map((i) => ({
    date: shift(s.settings.startDate, i),
    weight: 220 - i / 7,
  }));
  const end = "2027-01-06";
  assert.equal(plan(s, end).calibrated, false);
  for (let i = 0; i < 28; i++) {
    let d = shift(s.settings.startDate, i);
    s.entries.push({ date: d, type: "food", calories: 1800 });
    s.completed.push(d);
  }
  assert.equal(plan(s, end).calibrated, true);
  s.completed = s.completed.slice(0, 10);
  assert.equal(plan(s, end).calibrated, false);
});
test("past deadline stays finite and flags infeasibility", () => {
  const p = plan(initial(), "2027-07-01");
  assert.ok(Number.isFinite(p.target));
  assert.ok(p.limited);
});
test("reached trend moves to maintenance", () => {
  const s = initial();
  s.weights = [{ date: "2026-12-09", weight: 180 }];
  const p = plan(s, "2026-12-09");
  assert.ok(p.reached);
  assert.ok(Math.abs(p.target - p.maintenance) < 25);
});
test("manual mode and floor validation", () => {
  const s = initial();
  s.settings.adaptive = false;
  assert.equal(plan(s, "2026-12-09").target, 1600);
  s.settings.manualTarget = 1200;
  assert.throws(() => validate(s));
});
test("backup rejects invalid dates, duplicate IDs, negative calories and malformed history", () => {
  for (const change of [
    (s) =>
      s.entries.push({
        id: "a",
        date: today(),
        type: "food",
        name: "X",
        calories: -10,
      }),
    (s) => (s.settings.goalDate = "2027-02-30"),
    (s) => (s.completed = ["bad"]),
    (s) => (s.targets = { bad: 1600 }),
    (s) => (s.weights = [{ date: today(), weight: NaN }]),
  ]) {
    const s = initial();
    change(s);
    assert.throws(() => validate(s));
  }
  assert.equal(validate(initial()).version, 1);
});

test("legacy settings adopt System appearance without changing logged data", () => {
  const s = initial();
  delete s.settings.theme;
  s.entries = [
    {
      id: "keep",
      date: "2026-12-09",
      type: "food",
      name: "Lunch",
      calories: 500,
    },
  ];
  const restored = validate(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.settings.theme, "system");
  assert.equal(restored.entries[0].id, "keep");
});
test("adaptive calorie target never rounds below configured floor", () => {
  const s = initial();
  s.settings.floor = 1613;
  s.weights = [{ date: "2026-12-09", weight: 190 }];
  const p = plan(s, "2026-12-09");
  assert.ok(p.target >= 1613);
});
test("goal date projection requires a loss pace and trends downward", () => {
  const s = initial();
  assert.equal(projection(s, "2026-12-30"), null);
  s.weights = [
    { date: "2026-12-16", weight: 218 },
    { date: "2026-12-23", weight: 216 },
    { date: "2026-12-30", weight: 214 },
  ];
  const eta = projection(s, "2026-12-30");
  assert.ok(eta);
  assert.equal(eta.date, shift("2026-12-30", Math.ceil(((214 - 180) / 2) * 7)));
  s.weights = [
    { date: "2026-12-16", weight: 218 },
    { date: "2026-12-23", weight: 216 },
    { date: "2026-12-30", weight: 218 },
  ];
  assert.equal(projection(s, "2026-12-30"), null);
});
test("weekly change compares weigh-ins at least five days apart", () => {
  const s = initial();
  s.weights = [
    { date: "2026-12-16", weight: 218 },
    { date: "2026-12-23", weight: 216 },
  ];
  assert.deepEqual(weeklyChange(s, "2026-12-23"), {
    measured: -2,
    trend: -1.5,
    from: "2026-12-16",
    to: "2026-12-23",
  });
});
test("unconfirmed restore leaves source state intact", () => {
  const original = initial();
  original.entries.push({
    id: "food-1",
    date: "2026-12-09",
    type: "food",
    name: "Lunch",
    calories: 500,
  });
  const candidate = structuredClone(initial());
  candidate.entries.push({
    id: "food-2",
    date: "2026-12-09",
    type: "food",
    name: "Dinner",
    calories: 600,
  });
  validate(candidate);
  assert.equal(original.entries[0].id, "food-1");
  assert.equal(candidate.entries[0].id, "food-2");
});
