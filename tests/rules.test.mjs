import assert from "node:assert/strict";
import test from "node:test";
import * as P from "../pace.js";
import { pools } from "../messages.js";

const year = P.trackingYear("2027-01-01");
const entries = (kind, n, day = "2027-01-01") =>
  Array.from({ length: n }, (_, i) => ({ id: `${kind}${day}${i}`, kind, day, loggedAt: "", title: null, categoryID: null }));
const report = (kind, n, goal, today, day) => P.paceReport(kind, goal, entries(kind, n, day), year, today);

test("day arithmetic and validity", () => {
  assert.equal(P.dayNumber("1970-01-01"), 0);
  assert.equal(P.addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(P.weekdayText("2027-06-15"), "Tue, Jun 15");
  for (const bad of ["2027-02-30", "2027-13-01", "nope", "", null, "2100-02-29"]) assert.equal(P.isValidDay(bad), false);
  let day = "1999-12-25";
  for (let i = 0; i < 12000; i++) { assert.ok(P.isValidDay(day)); day = P.addDays(day, 1); }
});

test("a year is 365 or 366 days, and Feb 29 rolls to Feb 28", () => {
  assert.deepEqual([year.totalDays, year.end], [365, "2027-12-31"]);
  assert.equal(P.trackingYear("2027-03-01").totalDays, 366);
  assert.equal(P.trackingYear("2028-02-29").anniversary, "2029-02-28");
});

test("only entries inside the year count", () => {
  const log = [...entries("fitness", 2, "2026-12-31"), ...entries("fitness", 3), ...entries("fitness", 5, "2028-01-01"), ...entries("book", 9)];
  assert.equal(P.paceReport("fitness", 100, log, year, "2027-07-02").count, 3);
});

test("pace, catch-up and victory lap", () => {
  const behind = report("fitness", 45, 100, "2027-07-02");
  assert.equal(behind.status, "behind");
  assert.equal(behind.guidance, "15 sessions in the next 6 weeks gets you back on track.");
  assert.equal(report("fitness", 50, 100, "2027-07-02").status, "onTrack");
  assert.equal(report("fitness", 55, 100, "2027-07-02").status, "ahead");
  assert.equal(report("fitness", 103, 100, "2027-09-09").guidance, "Goal reached, plus 3 sessions of victory laps.");
  assert.equal(report("fitness", 998, 999, "2027-09-09").percent, 99);
});

test("the plant wilts only while behind, and every entry helps", () => {
  let last = 1;
  for (let n = 0; n <= 110; n++) {
    const r = report("fitness", n, 100, "2027-06-15");
    assert.equal(r.wilt > 0, r.status === "behind");
    assert.ok(r.wilt <= last);
    last = r.wilt;
  }
  const stage = (n) => P.plantHealth(report("fitness", n, 100, "2027-06-15").wilt);
  assert.deepEqual([46, 41, 33, 15].map(stage), ["healthy", "thirsty", "wilting", "fading"]);
  assert.equal(report("book", 0, 20, "2026-12-18").wilt, 0);
  assert.equal(report("book", 0, 20, "2028-01-03").wilt, 0);
});

test("the plant line names the goal that needs help", () => {
  const [okF, badF, okB, badB] = [["fitness", 46, 100], ["fitness", 15, 100], ["book", 9, 20], ["book", 2, 20]]
    .map(([k, n, g]) => report(k, n, g, "2027-06-15"));
  assert.equal(P.plantLine(okF, okB), "Sprout is growing nicely.");
  assert.match(P.plantLine(badF, okB), /A workout will/);
  assert.match(P.plantLine(okF, badB), /Finishing a book/);
  assert.match(P.plantLine(badF, badB), /A workout or a book/);
});

test("crossing the date line never moves pace backwards", () => {
  assert.equal(P.effectiveToday("2027-03-01", "2027-03-02"), "2027-03-02");
  assert.equal(P.effectiveToday("2027-03-03", "2027-03-02"), "2027-03-03");
  assert.equal(P.effectiveToday("2027-03-01", "2027-03-09"), "2027-03-01"); // the clock was wrong
});

test("messages change daily and drop a missing name cleanly", () => {
  for (const kind of P.KINDS) for (const status of ["ahead", "onTrack", "behind"]) {
    const pool = pools[kind][status];
    assert.equal(new Set(pool.map((_, i) => P.pick(pool, P.addDays("2027-01-01", i), 1))).size, pool.length);
    for (const line of pool) assert.doesNotMatch(P.personalize(line, ""), /[{}]|^[a-z]|\s,/);
  }
});

test("celebrations fire once, and one per goal", () => {
  const state = P.newCelebration();
  const at = (n) => P.evaluateCelebrations(state, [report("fitness", n, 100, "2027-07-02")]);
  assert.deepEqual(at(24), []);
  assert.deepEqual(at(60), [{ kind: "fitness", milestone: 50 }]); // passed 25 and 50 at once
  assert.deepEqual(at(60), []);
  state.fitness.lastStatus = "behind";
  assert.deepEqual(at(61), [{ kind: "fitness", status: "ahead" }]);
});

test("breakdown and months", () => {
  const categories = [{ id: "y", name: "Yoga", symbol: "🧘", sortOrder: 0 }];
  const log = [...entries("fitness", 1), ...entries("fitness", 3, "2027-02-02").map((e) => ({ ...e, categoryID: "y" }))];
  assert.deepEqual(P.breakdown(log, categories, year).map((s) => [s.name, s.count]), [["Yoga", 3], ["Other", 1]]);
  assert.deepEqual(P.monthly("fitness", log, year).slice(0, 3).map((m) => m.count), [1, 3, 0]);
  assert.equal(P.monthly("fitness", log, P.trackingYear("2027-03-15")).length, 13);
});
