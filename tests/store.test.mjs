import assert from "node:assert/strict";
import test from "node:test";
import { Store, parse } from "../store.js";

class Memory {
  map = new Map();
  getItem(k) { return this.map.get(k) ?? null; }
  setItem(k, v) { if (this.full) throw new Error("QuotaExceededError"); this.map.set(k, v); }
}
function setUp(today = "2027-06-15") {
  const memory = new Memory();
  const clock = { day: today };
  const store = new Store(memory, () => clock.day);
  store.setUp({ name: " Madlen ", fitnessGoal: 100, bookGoal: 20, startDay: "2027-01-01" });
  return { memory, clock, store };
}

test("logs, saves and loads again", () => {
  const { memory, store } = setUp();
  store.log("fitness");
  store.log("book", { title: "  Emma ", day: "2027-02-01" });
  const again = new Store(memory, () => "2027-06-15");
  assert.equal(again.settings.name, "Madlen");
  assert.deepEqual(again.data.entries.map((e) => [e.kind, e.day, e.title]), [["fitness", "2027-06-15", null], ["book", "2027-02-01", "Emma"]]);
});

test("undo removes only that entry and restores the last type", () => {
  const { store } = setUp();
  store.saveCategory({ name: "Yoga", symbol: "🧘" });
  store.log("fitness");
  const { entry, previousCategoryID } = store.log("fitness", { categoryID: store.settings.categories[0].id });
  assert.ok(store.settings.lastUsedCategoryID);
  store.undoLog(entry.id, previousCategoryID);
  assert.equal(store.data.entries.length, 1);
  assert.equal(store.settings.lastUsedCategoryID, null);
});

test("rejects days outside the year and in the future", () => {
  const { store } = setUp();
  for (const day of ["2026-12-31", "2027-06-16", "2028-01-01", ""]) assert.throws(() => store.log("fitness", { day }));
  assert.equal(store.data.entries.length, 0);
});

test("an entry keeps its day when she flies across time zones", () => {
  const { store, clock } = setUp("2027-03-02");
  store.log("fitness");
  clock.day = "2027-03-01"; // landed on the other side of the date line
  store.log("fitness");
  assert.deepEqual(store.data.entries.map((e) => e.day), ["2027-03-02", "2027-03-01"]);
  assert.equal(store.today, "2027-03-02");
});

test("two open tabs don't overwrite each other", () => {
  const { memory, store } = setUp();
  const other = new Store(memory, () => "2027-06-15");
  store.log("fitness");
  other.log("book");
  store.log("fitness");
  assert.equal(new Store(memory, () => "2027-06-15").data.entries.length, 3);
});

test("a failed save changes nothing and says so", () => {
  const { memory, store } = setUp();
  memory.full = true;
  assert.throws(() => store.log("fitness"), /Couldn't save/);
  assert.equal(store.data.entries.length, 0);
});

test("damaged data is never overwritten by a change", () => {
  const { memory } = setUp();
  memory.setItem("sprout.data", "{oops");
  const store = new Store(memory, () => "2027-06-15");
  assert.ok(store.problem);
  assert.throws(() => store.setUp({ name: "", fitnessGoal: 1, bookGoal: 1, startDay: "2027-01-01" }));
  assert.equal(memory.getItem("sprout.data"), "{oops");
});

test("a backup restores exactly, and bad files are refused", () => {
  const { store } = setUp();
  store.saveCategory({ name: "Yoga", symbol: "🧘" });
  store.log("fitness", { categoryID: store.settings.categories[0].id });
  store.log("book", { title: "Jane Eyre" });
  assert.deepEqual(parse(store.rawText), store.data);
  assert.throws(() => parse("{}"), /isn't a Sprout backup/);
  assert.throws(() => parse("not json"));
  const broken = structuredClone(store.data);
  broken.entries[0].day = "2027-02-30";
  assert.throws(() => parse(JSON.stringify(broken)), /damaged/);
  assert.throws(() => parse(JSON.stringify({ ...store.data, schemaVersion: 9 })), /newer version/);
});

test("deleting a type keeps its sessions", () => {
  const { store } = setUp();
  store.saveCategory({ name: "Yoga", symbol: "🧘" });
  const { id } = store.settings.categories[0];
  store.log("fitness", { categoryID: id });
  store.deleteCategory(id);
  assert.equal(store.data.entries.length, 1);
  assert.equal(store.data.entries[0].categoryID, null);
  assert.equal(store.settings.lastUsedCategoryID, null);
});

test("raising a goal lets a milestone be earned again", () => {
  const { store } = setUp();
  for (let i = 0; i < 24; i++) store.log("fitness");
  assert.deepEqual(store.log("fitness").events, [{ kind: "fitness", milestone: 25 }]);
  store.updateSettings({ name: "Madlen", fitnessGoal: 104, bookGoal: 20, startDay: "2027-01-01" });
  assert.deepEqual(store.log("fitness").events, [{ kind: "fitness", milestone: 25 }]);
});

test("starting the next year keeps old entries", () => {
  const { store, clock } = setUp();
  store.log("book");
  clock.day = "2028-01-03";
  store.startNextYear();
  assert.equal(store.settings.startDay, "2028-01-01");
  assert.equal(store.data.entries.length, 1);
  assert.equal(store.reports()[1].count, 0);
});

test("editing can't move an entry out of the year", () => {
  const { store } = setUp();
  const { entry } = store.log("book");
  assert.throws(() => store.edit(entry.id, { day: "2027-12-01", title: "" }));
  store.edit(entry.id, { day: "2027-03-01", title: "Emma" });
  assert.deepEqual([store.data.entries[0].day, store.data.entries[0].title], ["2027-03-01", "Emma"]);
});
