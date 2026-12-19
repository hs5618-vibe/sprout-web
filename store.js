// What Sprout remembers, and every change that can be made to it. Saved on this device only.
import { DEFAULTS, KINDS, MAX_GOAL, effectiveToday, evaluateCelebrations, goalChanged, inYear, isValidDay,
  localDay, newCelebration, paceReport, sortCategories, trackingYear } from "./pace.js";

export const SCHEMA = 1;
const KEY = "sprout.data";

export const emptyData = () => ({
  app: "sprout", schemaVersion: SCHEMA, settings: null, entries: [], celebration: newCelebration(), latestSeenDay: null,
});

/** crypto.randomUUID needs https; this also works when testing over a local network. */
export function newID() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Checks saved or restored data. Throws rather than quietly dropping anything. */
export function parse(text) {
  const raw = JSON.parse(text);
  if (raw?.app !== "sprout") throw new Error("This isn't a Sprout backup.");
  if (raw.schemaVersion !== SCHEMA) throw new Error("This was saved by a newer version of Sprout.");
  const need = (ok) => { if (!ok) throw new Error("This Sprout file is damaged."); };
  const goal = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_GOAL;
  const str = (s) => typeof s === "string";
  const data = emptyData();

  if (raw.settings) {
    const s = raw.settings;
    need(str(s.name) && goal(s.fitnessGoal) && goal(s.bookGoal) && isValidDay(s.startDay) && Array.isArray(s.categories));
    need(s.categories.every((c) => c && str(c.id) && str(c.name) && str(c.symbol) && Number.isFinite(c.sortOrder)));
    data.settings = { name: s.name, fitnessGoal: s.fitnessGoal, bookGoal: s.bookGoal, startDay: s.startDay,
      categories: s.categories.map(({ id, name, symbol, sortOrder }) => ({ id, name, symbol, sortOrder })),
      lastUsedCategoryID: str(s.lastUsedCategoryID) ? s.lastUsedCategoryID : null };
  }
  need(Array.isArray(raw.entries));
  data.entries = raw.entries.map((e) => {
    need(e && str(e.id) && KINDS.includes(e.kind) && isValidDay(e.day) && str(e.loggedAt));
    return { id: e.id, kind: e.kind, day: e.day, loggedAt: e.loggedAt,
      title: e.kind === "book" && str(e.title) && e.title ? e.title : null,
      categoryID: e.kind === "fitness" && str(e.categoryID) ? e.categoryID : null };
  });
  need(new Set(data.entries.map((e) => e.id)).size === data.entries.length);
  for (const kind of KINDS) {
    const saved = raw.celebration?.[kind];
    if (Array.isArray(saved?.celebrated)) data.celebration[kind].celebrated = saved.celebrated.filter((m) => [25, 50, 75, 100].includes(m));
    if (["ahead", "onTrack", "behind"].includes(saved?.lastStatus)) data.celebration[kind].lastStatus = saved.lastStatus;
  }
  if (isValidDay(raw.latestSeenDay)) data.latestSeenDay = raw.latestSeenDay;
  return data;
}

export const category = (settings, id) => settings.categories.find((c) => c.id === id) ?? null;

export class Store {
  /** `storage` is localStorage, or anything with getItem and setItem. `clock` returns the phone's day. */
  constructor(storage, clock = () => localDay()) {
    this.storage = storage;
    this.clock = clock;
    this.problem = null;
    this.data = emptyData();
    this.reload();
  }

  /** Another tab may have saved since, so every change starts from what's on disk. */
  reload() {
    this.problem = null;
    try {
      const text = this.storage.getItem(KEY);
      this.data = text === null ? emptyData() : parse(text);
    } catch (error) {
      this.problem = error.message;
    }
    return this.data;
  }

  get today() { return effectiveToday(this.clock(), this.data.latestSeenDay); }
  get settings() { return this.data.settings; }
  get year() { return trackingYear(this.settings.startDay); }
  get rawText() { return this.storage.getItem(KEY) ?? ""; }

  reports(data = this.data) {
    if (!data.settings) return [];
    const year = trackingYear(data.settings.startDay);
    const today = effectiveToday(this.clock(), data.latestSeenDay);
    return KINDS.map((kind) => paceReport(kind, data.settings[`${kind}Goal`], data.entries, year, today));
  }

  /** Applies one change and saves it. Returns what to celebrate. If saving fails, nothing changes. */
  update(change, { goalsChanged = false } = {}) {
    this.reload();
    if (this.problem) throw new Error("Sprout couldn't read its saved data, so nothing was changed.");
    const data = structuredClone(this.data);
    data.latestSeenDay = effectiveToday(this.clock(), data.latestSeenDay);
    change(data);
    const reports = this.reports(data);
    if (goalsChanged) goalChanged(data.celebration, reports);
    const events = evaluateCelebrations(data.celebration, reports);
    this.save(data);
    return events;
  }

  save(data) {
    const text = JSON.stringify(data);
    if (text !== this.storage.getItem(KEY)) {
      try {
        this.storage.setItem(KEY, text);
      } catch {
        throw new Error("Couldn't save. Your phone may be out of space, or private browsing is on.");
      }
    }
    this.data = data;
    this.problem = null;
  }

  // MARK: Changes

  setUp({ name, fitnessGoal, bookGoal, startDay }) {
    return this.update((data) => {
      data.settings = { name: name.trim(), fitnessGoal, bookGoal, startDay, categories: [], lastUsedCategoryID: null };
      data.celebration = newCelebration();
    });
  }

  /** `categoryID`: undefined uses the last type, null means no type. */
  log(kind, { day = this.clock(), title = "", categoryID } = {}) {
    let entry;
    const previousCategoryID = this.settings?.lastUsedCategoryID ?? null;
    const events = this.update((data) => {
      const { settings } = data;
      if (!settings) throw new Error("Set up your goals first.");
      const today = effectiveToday(this.clock(), data.latestSeenDay);
      if (!isValidDay(day) || !inYear(trackingYear(settings.startDay), day) || day > today) {
        throw new Error("Pick a day in your tracking year, up to today.");
      }
      let type = null;
      if (kind === "fitness") {
        type = category(settings, categoryID === undefined ? settings.lastUsedCategoryID : categoryID)?.id ?? null;
        settings.lastUsedCategoryID = type;
      }
      entry = { id: newID(), kind, day, loggedAt: new Date().toISOString(),
        title: kind === "book" ? title.trim() || null : null, categoryID: type };
      data.entries.push(entry);
    });
    return { entry, events, previousCategoryID };
  }

  undoLog(id, previousCategoryID) {
    return this.update((data) => {
      data.entries = data.entries.filter((e) => e.id !== id);
      data.settings.lastUsedCategoryID = category(data.settings, previousCategoryID)?.id ?? null;
    });
  }

  remove(id) { return this.update((data) => { data.entries = data.entries.filter((e) => e.id !== id); }); }
  restoreEntry(entry) {
    return this.update((data) => { if (!data.entries.some((e) => e.id === entry.id)) data.entries.push(entry); });
  }
  edit(id, { day, title, categoryID }) {
    return this.update((data) => {
      const entry = data.entries.find((e) => e.id === id);
      if (!entry) return;
      const today = effectiveToday(this.clock(), data.latestSeenDay);
      const allowed = isValidDay(day) && inYear(trackingYear(data.settings.startDay), day) && day <= today;
      if (day !== entry.day && !allowed) throw new Error("Pick a day in your tracking year, up to today.");
      entry.day = day;
      if (entry.kind === "book") entry.title = (title ?? "").trim() || null;
      else entry.categoryID = category(data.settings, categoryID)?.id ?? null;
    });
  }

  updateSettings({ name, fitnessGoal, bookGoal, startDay }) {
    if (!isValidDay(startDay)) throw new Error("Pick a start date.");
    const old = this.settings;
    const goalsChanged = old.fitnessGoal !== fitnessGoal || old.bookGoal !== bookGoal || old.startDay !== startDay;
    return this.update((data) => {
      if (data.settings.startDay !== startDay) KINDS.forEach((k) => { data.celebration[k].lastStatus = null; });
      Object.assign(data.settings, { name: name.trim(), fitnessGoal, bookGoal, startDay });
    }, { goalsChanged });
  }
  startNextYear() {
    return this.update((data) => {
      data.settings.startDay = trackingYear(data.settings.startDay).anniversary;
      data.celebration = newCelebration();
    });
  }

  saveCategory({ id, name, symbol }) {
    return this.update(({ settings }) => {
      const existing = category(settings, id);
      if (existing) Object.assign(existing, { name: name.trim(), symbol });
      else settings.categories.push({ id: newID(), name: name.trim(), symbol, sortOrder: settings.categories.length });
    });
  }
  moveCategoryUp(id) {
    return this.update(({ settings }) => {
      const sorted = sortCategories(settings.categories);
      const i = sorted.findIndex((c) => c.id === id);
      if (i > 0) [sorted[i - 1], sorted[i]] = [sorted[i], sorted[i - 1]];
      sorted.forEach((c, order) => { c.sortOrder = order; });
      settings.categories = sorted;
    });
  }
  /** Sessions of that type are kept, just untagged. */
  deleteCategory(id) {
    return this.update((data) => {
      data.settings.categories = sortCategories(data.settings.categories).filter((c) => c.id !== id);
      data.settings.categories.forEach((c, order) => { c.sortOrder = order; });
      if (data.settings.lastUsedCategoryID === id) data.settings.lastUsedCategoryID = null;
      data.entries.forEach((e) => { if (e.categoryID === id) e.categoryID = null; });
    });
  }

  replaceAll(data) { this.save(data); }
}
