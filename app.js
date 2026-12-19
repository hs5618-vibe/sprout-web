// Sprout's screens. The rules live in pace.js and everything saved goes through store.js.
import * as P from "./pace.js";
import { Plant, LEAVES, BLOSSOMS } from "./plant.js";
import { Store, category, parse } from "./store.js";
import { confetti, confirmBox, h, icon, ring, sheet, toast } from "./ui.js";

const KIND = {
  fitness: { title: "Fitness", plural: "Fitness sessions", thing: "session" },
  book: { title: "Books", plural: "Books", thing: "book" },
};
const TYPE_IDEAS = [["Yoga", "🧘"], ["Pilates", "🤸"], ["Running", "🏃"], ["Strength", "🏋️"],
  ["Cycling", "🚴"], ["Swimming", "🏊"], ["Dance", "💃"], ["Walking", "🚶"]];

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
// ?demo=behind shows sample data from memory. It never touches what's really saved.
const demo = params.has("demo") ? (await import("./demo.js")).demo(params.get("demo")) : null;
const store = demo ? new Store(demo.storage, () => demo.today) : new Store(safeStorage());

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

const plant = new Plant(190);
let skipInstall = Boolean(demo) || !isIOS || isInstalled;
let welcome = null; // the onboarding answers so far
let shownDay = null;
const scrolls = new Map();

function safeStorage() {
  try { return window.localStorage; } catch {
    return { getItem: () => null, setItem() { throw new Error("blocked"); } };
  }
}

// MARK: Running changes

/** Runs a change, shows any error, celebrates, and redraws. Returns the result, or false if it failed. */
function run(change) {
  let result;
  try {
    result = change();
  } catch (error) {
    confirmBox({ title: "Hmm", message: error.message, yes: "OK", danger: false, no: null });
    render();
    return false;
  }
  render();
  celebrate(Array.isArray(result) ? result : result.events);
  return result ?? true;
}

function log(kind, options) {
  const result = run(() => store.log(kind, options));
  if (!result) return false;
  const { entry, previousCategoryID } = result;
  let message = KIND[kind].title === "Books" ? (entry.title ? `“${entry.title}” logged` : "Book logged")
    : `${category(store.settings, entry.categoryID)?.name ?? "Session"} logged`;
  if (entry.day !== store.today) message += ` for ${P.shortText(entry.day)}`;
  toast(message, () => run(() => store.undoLog(entry.id, previousCategoryID)));
  return true;
}

let celebrating = Promise.resolve();
function celebrate(events = []) {
  for (const event of events) celebrating = celebrating.then(() => new Promise((done) => {
    const [title, body] = P.celebrationText(event, store.settings?.name ?? "");
    const canvas = h("canvas.confetti", { "aria-hidden": true });
    const bigPlant = new Plant(170);
    const [fitness, book] = store.reports();
    bigPlant.show(fitness, book, "celebrating", "Sprout is celebrating.");
    const dialog = h(`dialog.box.celebration.${event.kind}`, { "aria-label": title }, canvas, bigPlant.canvas,
      h("h2", title), h("p", body), h("button.big", { onclick: () => dialog.close() }, "Yay! 🎉"));
    dialog.addEventListener("close", () => { bigPlant.stop(); dialog.remove(); done(); });
    document.body.append(dialog);
    dialog.showModal();
    confetti(canvas, ["#3E9E6B", "#D9577F", "#F6C343", "#2F8FA8", "#8B5CD6"]);
  }));
}

// MARK: Drawing the right screen

function render() {
  const focusKey = document.activeElement?.dataset?.key;
  const { settings } = store;
  let screen;
  if (store.problem) screen = problemScreen();
  else if (!settings && !skipInstall) screen = installScreen();
  else if (!settings) screen = onboardingScreen();
  else {
    const reports = store.reports();
    const s = { settings, today: store.today, year: store.year, fitness: reports[0], book: reports[1], phase: reports[0].phase };
    const kind = { "#fitness": "fitness", "#books": "book" }[location.hash];
    if (kind) screen = historyScreen(s, kind);
    else if (s.phase.name === "countdown") screen = countdownScreen(s);
    else if (s.phase.name === "review") screen = reviewScreen(s);
    else screen = homeScreen(s);
  }
  app.replaceChildren(screen);
  shownDay = store.today;
  if (focusKey) app.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
}

function showPlant(s, mood = P.mood(s.fitness, s.book)) {
  const leaves = Math.floor(Math.min(s.fitness.fraction, 1) * LEAVES);
  const blossoms = Math.floor(Math.min(s.book.fraction, 1) * BLOSSOMS);
  const label = s.fitness.count + s.book.count === 0 ? "Sprout is still a seed, waiting for your first entry."
    : `Sprout has ${leaves} of ${LEAVES} leaves and ${blossoms} of ${BLOSSOMS} blossoms.`;
  plant.show(s.fitness, s.book, mood, label);
  return { canvas: plant.canvas, leaves, blossoms };
}

const badge = (r) => h(`span.badge.${r.reached ? "reached" : r.phase.name === "active" ? r.status : "neutral"}`, r.badge);
const settingsButton = () => h("button.round", { onclick: openSettings, "aria-label": "Settings", "data-key": "settings" }, icon("gear"));

// MARK: Home

function homeScreen(s) {
  const hour = new Date().getHours();
  const hello = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Hey"
    : hour >= 17 && hour < 22 ? "Good evening" : "Hi, night owl";
  const { canvas, leaves, blossoms } = showPlant(s);
  return h("main",
    h("header.top",
      h("div", h("h1", s.settings.name ? `${hello}, ${s.settings.name}` : hello),
        h("p.muted", `Day ${s.phase.day} of ${s.year.totalDays} · ${P.weekdayText(s.today)}`)),
      settingsButton()),
    h("section.card.center", canvas,
      h("div.legend", h("span.fitness", icon("leaf"), `${leaves} of ${LEAVES} leaves`),
        h("span.book", icon("flower"), `${blossoms} of ${BLOSSOMS} blossoms`)),
      h("p.plant-line", P.plantLine(s.fitness, s.book))),
    P.KINDS.map((kind) => trackerCard(s, kind)),
    h("p.footnote", "Everything stays on this phone. 🔒"));
}

function trackerCard(s, kind) {
  const r = s[kind];
  const type = kind === "fitness" ? category(s.settings, s.settings.lastUsedCategoryID) : null;
  const href = kind === "fitness" ? "#fitness" : "#books";
  return h(`section.card.${kind}`,
    h("a.summary", { href, "aria-label": `${KIND[kind].title}: ${r.count} of ${r.goal}, ${r.badge}. Shows history.` },
      ring(r.fraction, r.expected / r.goal, 104, 11, h("strong", String(r.count)), h("small", `of ${r.goal}`)),
      h("div.grow",
        h("h2", icon(kind), KIND[kind].title, icon("next")),
        h("div.row", badge(r), h("b.muted", `${r.percent}%`)),
        h("p", P.headline(r, s.settings.name, s.today)))),
    h("p.guidance", r.guidance),
    h("div.row",
      h("button.log", { onclick: () => log(kind), "data-key": `log-${kind}`,
        "aria-label": kind === "book" ? "Log one book" : `Log one ${type?.name ?? "fitness"} session` },
        h("strong", "+1"), type ? `${type.symbol} ${type.name}` : KIND[kind].thing),
      h("button.more", { onclick: () => openLogOptions(kind), "data-key": `more-${kind}`,
        "aria-label": kind === "book" ? "Add a book with its title or date" : "More ways to log" }, icon("more"))));
}

function openLogOptions(kind) {
  const types = P.sortCategories(store.settings.categories);
  if (kind === "book") return openEditor("book");
  sheet({ title: "Log a session", build: (close) => {
    const option = (label, act) => h("button.list-row", { type: "button", onclick: () => { close(); act(); } }, label);
    return [
      types.length > 0 && h("div.list", types.map((t) => option(`${t.symbol}  ${t.name}`, () => log("fitness", { categoryID: t.id }))),
        option("No type", () => log("fitness", { categoryID: null }))),
      h("div.list", option("Log another day…", () => openEditor("fitness")),
        option(types.length ? "Change types…" : "Track types like yoga or pilates…", openTypes)),
    ];
  } });
}

// MARK: Adding and editing one entry

function openEditor(kind, entry) {
  const { settings, today, year } = store;
  const range = P.loggableRange(year, today);
  if (!range && !entry) return;
  const day = h("input", { type: "date", value: entry?.day ?? range.max, min: range?.min, max: range?.max, required: true });
  const title = h("input", { type: "text", value: entry?.title ?? "", placeholder: "e.g. The Secret Garden", maxlength: 200, autocapitalize: "words" });
  const types = P.sortCategories(settings.categories);
  const type = h("select", h("option", { value: "" }, "No type"), types.map((t) => h("option", { value: t.id }, `${t.symbol} ${t.name}`)));
  type.value = category(settings, entry ? entry.categoryID : settings.lastUsedCategoryID)?.id ?? "";

  sheet({
    title: `${entry ? "Edit" : "Add a"} ${KIND[kind].thing}`,
    action: entry ? "Save" : "Add",
    onaction() {
      const values = { day: day.value, title: title.value, categoryID: type.value || null };
      return entry ? run(() => store.edit(entry.id, values)) !== false : log(kind, values);
    },
    build: (close) => [
      h("label.field", "Date", day),
      range && h("p.hint", `Any day from ${P.shortText(range.min)} to ${P.shortText(range.max)}.`),
      kind === "book" ? h("label.field", "Title (optional)", title) : types.length > 0 && h("label.field", "Type", type),
      entry && h("button.big.quiet.danger-text", { type: "button", async onclick() {
        if (!await confirmBox({ title: `Delete this ${KIND[kind].thing}?`, message: "You can undo right after.", yes: "Delete" })) return;
        close();
        if (run(() => store.remove(entry.id))) {
          toast(kind === "book" ? "Book deleted" : "Session deleted", () => run(() => store.restoreEntry(entry)));
        }
      } }, `Delete ${KIND[kind].thing}`),
    ],
  });
}

// MARK: History

function historyScreen(s, kind) {
  const r = s[kind];
  const mine = store.data.entries.filter((e) => e.kind === kind).sort((a, b) => P.byDay(b, a));
  const inside = mine.filter((e) => P.inYear(s.year, e.day));
  const outside = mine.filter((e) => !P.inYear(s.year, e.day));
  const months = Map.groupBy ? Map.groupBy(inside, (e) => e.day.slice(0, 7)) : groupBy(inside, (e) => e.day.slice(0, 7));
  const row = (e) => {
    const type = category(s.settings, e.categoryID);
    const name = kind === "book" ? e.title ?? "Untitled book" : type?.name ?? "Session";
    return h("button.list-row.entry", { onclick: () => openEditor(kind, e), "data-key": e.id },
      h("span.dot", type ? type.symbol : icon(kind)),
      h("span.grow", h("b", name), h("small", P.weekdayText(e.day))), h("span.muted.small", "Edit"));
  };
  const slices = kind === "fitness" && s.settings.categories.length ? P.breakdown(mine, s.settings.categories, s.year) : [];

  return h(`main.${kind}`,
    h("header.nav", h("a.round", { href: "#", "aria-label": "Back" }, icon("back")), h("h1", KIND[kind].plural),
      P.loggableRange(s.year, s.today) ? h("button.round", { onclick: () => openEditor(kind), "data-key": "add", "aria-label": `Add a ${KIND[kind].thing}` }, icon("plus"))
        : h("span.round.empty")),
    h("section.card.summary", ring(r.fraction, null, 72, 8, h("b", `${r.percent}%`)),
      h("div.grow", h("h2.plain", `${r.count} of ${P.counted(kind, r.goal)}`), badge(r), h("p.small.muted", r.guidance))),
    slices.some((x) => x.count) && h("section.card", h("h2.plain", "By type"), breakdownBars(slices)),
    inside.length === 0 && h("section.card.center", h("p.big-emoji", kind === "fitness" ? "🌱" : "📖"),
      h("h2.plain", `No ${kind === "fitness" ? "sessions" : "books"} yet`),
      h("p.muted", kind === "fitness" ? "Tap +1 after your next workout or class and it shows up here."
        : "Finished a book? Tap +1 and add the title if you like.")),
    [...months].map(([month, list]) => h("section",
      h("div.list-title", h("h3", `${P.monthName(Number(month.slice(5)))} ${month.slice(0, 4)}`), h("span", P.counted(kind, list.length))),
      h("div.list", list.map(row)))),
    outside.length > 0 && h("section", h("div.list-title", h("h3", "Outside this tracking year")), h("div.list", outside.map(row)),
      h("p.hint", "These are kept but don't count toward this year's goal.")));
}

function groupBy(items, key) {
  const map = new Map();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
}

const breakdownBars = (slices) => h("div.bars", slices.map((x) => h("div.bar-row",
  h("span", `${x.symbol} ${x.name}`), h("b", `${x.count} · ${Math.round(x.share * 100)}%`),
  h("div.bar", h(`i${x.isOther ? ".other" : ""}`, { vars: { share: `${x.share * 100}%` } })))));

// MARK: Before and after the year

function countdownScreen(s) {
  const { days } = s.phase;
  return h("main",
    h("header.top", h("div", h("h1", s.settings.name ? `Almost time, ${s.settings.name}!` : "Almost time!"),
      h("p.muted", P.countdownLine(days, s.settings.name, s.today))), settingsButton()),
    h("section.card.center", showPlant(s).canvas, h("div.countdown", String(days)),
      h("p.muted.strong", days === 1 ? "day to go" : "days to go"), h("p.muted", `Your year runs ${s.year.rangeText}.`)),
    h("div.tiles", P.KINDS.map((kind) => h(`section.card.center.${kind}`, h("span.tile-icon", icon(kind)),
      h("strong.number", String(s[kind].goal)), h("p.muted", P.unit(kind, s[kind].goal))))),
    h("button.link", { onclick: openSettings, "data-key": "goals" }, "Change goals or start date"),
    h("p.footnote", "Everything stays on this phone. 🔒"));
}

function reviewScreen(s) {
  const { entries } = store.data;
  const titles = P.bookTitles(entries, s.year);
  const untitled = s.book.count - titles.length;
  const done = [s.fitness, s.book].filter((r) => r.reached).length;
  const next = P.trackingYear(s.year.anniversary);
  const slices = P.breakdown(entries, s.settings.categories, s.year);
  return h("main",
    h("header.top", h("div", h("h1", "Your year in review"), h("p.muted", s.year.rangeText)), settingsButton()),
    h("section.card.center", showPlant(s).canvas, h("p.plant-line", ["A whole year of showing up. Sprout is proud of you. 🌿",
      "One goal reached and a whole lot of growing. 🌿", "Both goals reached. Sprout is in full bloom! 🌸"][done])),
    P.KINDS.map((kind) => {
      const r = s[kind];
      const months = P.monthly(kind, entries, s.year);
      const top = Math.max(...months.map((m) => m.count));
      const best = months.find((m) => m.count === top);
      return h(`section.card.${kind}`,
        h("a.plain-link", { href: kind === "fitness" ? "#fitness" : "#books" }, h("h2", icon(kind), KIND[kind].title, icon("next"))),
        h("p", h("strong.number", String(r.count)), h("span.muted", ` of ${P.counted(kind, r.goal)} · ${r.percent}% `), badge(r)),
        h("p", P.headline(r, s.settings.name, s.today)),
        h("div.months", { role: "img", "aria-label": months.map((m) => `${m.name} ${m.count}`).join(", ") },
          months.map((m) => h("span", h(`i${top && m.count === top ? ".best" : ""}`, { vars: { tall: `${top ? Math.max(m.count / top * 50, 2) : 2}px` } }), m.name[0]))),
        h("p.small.muted", top ? `⭐ Best month: ${best.name} with ${P.counted(kind, top)}` : `No ${P.unit(kind, 0)} logged this year.`));
    }),
    slices.some((x) => x.count && !x.isOther) && h("section.card.fitness", h("h2", "What your workouts were made of"), breakdownBars(slices)),
    h("section.card.book", h("h2", icon("book"), "Your bookshelf"),
      titles.length ? h("ol", titles.map((t) => h("li", t)))
        : h("p.muted", s.book.count ? `You read ${P.counted("book", s.book.count)} but didn't add titles. Open Books above to add them.`
          : "No books this year. There's always next year's shelf. 📚"),
      titles.length > 0 && untitled > 0 && h("p.small.muted", `+ ${P.counted("book", untitled)} without a title`)),
    h("button.big.book", { async onclick() {
      if (await confirmBox({ title: "Start a new tracking year?", danger: false, yes: "Start my new year 🌱",
        message: `It runs ${next.rangeText}. Goals stay the same, and you can change them in Settings.` })) run(() => store.startNextYear());
    } }, "Start a new year 🌱"),
    h("p.footnote", "This year's entries stay in your history."));
}

// MARK: First time

function installScreen() {
  const sleeping = { fraction: 0, wilt: 0 };
  plant.show(sleeping, sleeping, "content", "Sprout, a little seed in a pot.");
  return h("main.welcome", plant.canvas, h("h1", "Put Sprout on your Home Screen"),
    h("p.muted", "Then it opens like an app, works offline, and keeps your progress safe on this phone."),
    h("ol.steps.card",
      h("li", "Open this page in ", h("b", "Safari"), "."),
      h("li", "Tap ", h("b", "Share"), " ", icon("share"), " (if you don't see it, tap ", h("b", "•••"), " first)."),
      h("li", "Tap ", h("b", "Add to Home Screen"), " (if you don't see it, tap ", h("b", "More"), " first), then ", h("b", "Add"), "."),
      h("li", "Open Sprout from its new icon.")),
    h("button.link", { onclick() { skipInstall = true; render(); } }, "Just look around here instead"),
    h("p.footnote", "Anything you log here won't move to the Home Screen version."));
}

function onboardingScreen() {
  welcome ??= { step: 0, ...P.DEFAULTS };
  const go = (step) => { welcome.step = step; render(); scrollTo(0, 0); };
  const dots = h("div.dots", { role: "img", "aria-label": `Step ${welcome.step + 1} of 3` },
    [0, 1, 2].map((i) => h(`i${i === welcome.step ? ".on" : ""}`)));
  const footer = (label, next, disabled) => h("footer.steps-footer", dots, h("div.row",
    welcome.step > 0 && h("button.round", { type: "button", "aria-label": "Back", onclick: () => go(welcome.step - 1) }, icon("back")),
    h("button.big.book", { disabled, "data-key": "next", onclick: next }, label)));

  if (welcome.step === 0) {
    const seed = { fraction: 0, wilt: 0 };
    plant.show(seed, seed, "content", "Sprout, a little seed in a pot.");
    const hello = h("h1", `Hi, ${welcome.name || "there"}! 👋`);
    return h("main.welcome", plant.canvas, hello,
      h("p.muted", "Meet Sprout. Every workout grows a leaf, every book grows a blossom. By the end of the year, you'll have a whole plant to show for it."),
      h("label.field.card", "Your name", h("input", { type: "text", value: welcome.name, maxlength: 40, autocapitalize: "words", autocomplete: "off",
        oninput(event) { welcome.name = event.target.value.trim(); hello.textContent = `Hi, ${welcome.name || "there"}! 👋`; } })),
      footer("Next", () => go(1)),
      h("button.link", { onclick: restoreBackup }, "Restore from a backup"));
  }
  if (welcome.step === 1) {
    return h("main.welcome", h("h1", "Your goals for the year"), h("p.muted", "Big or small, both count. You can change these anytime."),
      P.KINDS.map((kind) => h("div.card", goalStepper(kind, welcome))),
      h("p.muted.small", "Any workout or class counts: gym, yoga, a run, a dance class, you name it."), footer("Next", () => go(2)));
  }
  const note = h("div"), today = P.localDay();
  const finish = footer("Let's grow 🌱", () => { if (run(() => store.setUp(welcome))) { navigator.storage?.persist?.(); scrollTo(0, 0); } });
  const button = finish.querySelector(".big");
  const describe = () => {
    const ok = P.isValidDay(welcome.startDay);
    const year = ok && P.trackingYear(welcome.startDay), phase = ok && P.phaseOn(year, today);
    button.disabled = !ok || phase.name === "review";
    note.replaceChildren(...(!ok ? [h("p.muted", "Pick a start date.")] : [h("p.strong", `Your year runs ${year.rangeText}.`),
      h("p.muted.small", phase.name === "countdown" ? (phase.days === 1 ? "That's tomorrow! Sprout is ready." : `That's in ${phase.days} days. Sprout will count down with you.`)
        : phase.name === "review" ? "That year is already over. Pick a more recent start date."
          : phase.day === 1 ? "That's today. Let's go!" : `You're already ${phase.day} days in. You can add past sessions and books with their dates.`)]));
  };
  describe();
  return h("main.welcome", h("h1", "When does your year start?"), h("p.muted", "It runs one full year from this day."),
    h("label.field.card", "Start date", h("input", { type: "date", value: welcome.startDay, oninput(event) { welcome.startDay = event.target.value; describe(); } })),
    note, finish);
}

function goalStepper(kind, target) {
  const key = `${kind}Goal`;
  const text = h("strong"), hint = h("small");
  const set = (n) => {
    target[key] = Math.min(Math.max(n, 1), P.MAX_GOAL);
    text.textContent = P.counted(kind, target[key]);
    hint.textContent = P.goalHint(target[key]);
  };
  set(target[key]);
  const size = kind === "fitness" ? 5 : 1;
  const step = (direction) => {
    const n = target[key];
    // 1 → 5 → 10, so fitness goals stay on round numbers.
    set(direction > 0 ? (Math.floor(n / size) + 1) * size : (Math.ceil(n / size) - 1) * size);
  };
  return h(`div.stepper.${kind}`, h("span.tile-icon", icon(kind)), h("div.grow", { "aria-live": "polite" }, text, hint),
    h("button.step", { type: "button", "aria-label": `Lower ${KIND[kind].title} goal`, onclick: () => step(-1) }, "−"),
    h("button.step", { type: "button", "aria-label": `Raise ${KIND[kind].title} goal`, onclick: () => step(1) }, "+"));
}

// MARK: Settings

function openSettings() {
  const draft = { ...store.settings };
  const name = h("input", { type: "text", value: draft.name, maxlength: 40, autocapitalize: "words", autocomplete: "off" });
  const yearText = h("p.hint");
  const start = h("input", { type: "date", value: draft.startDay, required: true, oninput: () => describe() });
  const describe = () => {
    yearText.textContent = P.isValidDay(start.value)
      ? `Your year runs ${P.trackingYear(start.value).rangeText}. Entries outside it are kept but don't count.` : "Pick a start date.";
  };
  describe();
  sheet({
    title: "Settings",
    action: "Done",
    onaction: () => run(() => store.updateSettings({ ...draft, name: name.value, startDay: start.value })) !== false,
    build: (close) => [
      h("label.field", "Your name", name),
      h("h3", "Goals"), h("div.list.padded", P.KINDS.map((kind) => goalStepper(kind, draft))),
      h("p.hint", "Changing a goal keeps every entry. Your status is simply recalculated."),
      h("h3", "Tracking year"), h("label.field", "Start date", start), yearText,
      h("h3", "Fitness types"),
      h("div.list", h("button.list-row", { type: "button", onclick: openTypes }, h("span.grow", "Yoga, pilates, running…"), icon("next"))),
      h("p.hint", "Optional, for a fun breakdown."),
      h("h3", "Backup"),
      h("div.list", h("button.list-row", { type: "button", onclick: () => saveBackup(store.rawText) }, "Save a backup"),
        h("button.list-row", { type: "button", async onclick() { if (await restoreBackup()) close(); } }, "Restore from a backup")),
      h("p.hint", "Your progress lives only on this phone, so removing Sprout from the Home Screen can delete it. Save a backup now and then, for example to Files or a message to yourself."),
      h("button.big.quiet.danger-text", { type: "button", async onclick() {
        const { entries } = store.data;
        const total = P.KINDS.map((k) => P.counted(k, entries.filter((e) => e.kind === k).length)).join(" and ");
        if (!await confirmBox({ title: "Reset everything?", message: `This deletes ${total}, and your goals. It can't be undone.`, yes: "Delete all data" })) return;
        close();
        startOver();
      } }, "Reset everything"),
    ],
  });
}

function startOver() {
  run(() => { store.replaceAll(parse('{"app":"sprout","schemaVersion":1,"entries":[]}')); return []; });
  welcome = null;
  location.hash = "";
  render();
}

function openTypes() {
  const body = h("div");
  const draw = () => {
    const { settings, entries } = { settings: store.settings, entries: store.data.entries };
    const types = P.sortCategories(settings.categories);
    const ideas = TYPE_IDEAS.filter(([name]) => !types.some((t) => t.name.toLowerCase() === name.toLowerCase()));
    const change = (act) => { run(act); draw(); };
    const symbol = h("input.emoji", { type: "text", value: "⭐", maxlength: 8, "aria-label": "Emoji" });
    const name = h("input", { type: "text", placeholder: "Your own type", maxlength: 30, "aria-label": "Type name", autocapitalize: "words" });
    body.replaceChildren(
      ...(types.length ? [h("div.list", types.map((t, i) => {
        const used = entries.filter((e) => e.categoryID === t.id).length;
        return h("div.list-row", h("span.grow", `${t.symbol}  ${t.name}`, h("small", P.counted("fitness", used))),
          i > 0 && h("button.step", { type: "button", "aria-label": `Move ${t.name} up`, onclick: () => change(() => store.moveCategoryUp(t.id)) }, icon("up")),
          h("button.step", { type: "button", "aria-label": `Delete ${t.name}`, async onclick() {
            if (used && !await confirmBox({ title: `Delete ${t.name}?`, message: `${P.counted("fitness", used)} will be kept, just without a type.`, yes: "Delete" })) return;
            change(() => store.deleteCategory(t.id));
          } }, icon("close")));
      }))] : [h("p.muted", "Types are optional. Every session counts toward your goal either way.")]),
      ...(ideas.length ? [h("h3", "Ideas"), h("div.chips", ideas.map(([n, s]) =>
        h("button", { type: "button", onclick: () => change(() => store.saveCategory({ name: n, symbol: s })) }, `${s} ${n}`)))] : []),
      h("h3", "Add your own"),
      h("div.row", symbol, name, h("button.step.wide", { type: "button", onclick() {
        if (name.value.trim()) change(() => store.saveCategory({ name: name.value, symbol: symbol.value.trim() || "⭐" }));
        else name.focus();
      } }, "Add")));
  };
  draw();
  sheet({ title: "Fitness types", build: () => body });
}

// MARK: Backup

async function saveBackup(text) {
  const name = `sprout-backup-${P.localDay()}.json`;
  const file = new File([text], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) {
      if (error.name === "AbortError") return; // she closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Resolves to true if a backup was restored. */
function restoreBackup() {
  return new Promise((resolve) => {
    const input = h("input", { type: "file", accept: ".json,application/json", hidden: true, async onchange() {
      input.remove();
      let data;
      try { data = parse(await input.files[0].text()); } catch (error) {
        const message = error instanceof SyntaxError ? "This isn't a Sprout backup." : error.message;
        await confirmBox({ title: "Couldn't restore", message, yes: "OK", danger: false, no: null });
        return resolve(false);
      }
      const count = (d) => P.KINDS.map((k) => P.counted(k, d.entries.filter((e) => e.kind === k).length)).join(" and ");
      const ok = await confirmBox({ title: "Restore this backup?", yes: "Restore", danger: Boolean(store.settings),
        message: `It has ${count(data)}.${store.settings ? ` It replaces what's on this phone now (${count(store.data)}).` : ""}` });
      if (ok) run(() => { store.replaceAll(data); return []; }) && toast("Backup restored");
      resolve(ok);
    }, oncancel() { input.remove(); resolve(false); } });
    document.body.append(input);
    input.click();
  });
}

function problemScreen() {
  return h("main.welcome", h("p.big-emoji", "🪴"), h("h1", "Sprout couldn't open your data"),
    h("p.muted", `${store.problem} Nothing has been deleted. Save a copy first, then restore a backup or start over.`),
    h("button.big.book", { onclick: () => saveBackup(store.rawText) }, "Save a copy"),
    h("button.big.quiet", { onclick: restoreBackup }, "Restore from a backup"),
    h("button.big.quiet.danger-text", { async onclick() {
      if (await confirmBox({ title: "Start over?", message: "This deletes the data saved on this phone. It can't be undone.", yes: "Delete and start over" })) startOver();
    } }, "Start over"));
}

// MARK: Staying up to date

addEventListener("scroll", () => scrolls.set(location.hash, scrollY), { passive: true });
addEventListener("hashchange", () => {
  const y = location.hash ? 0 : scrolls.get("") ?? 0;
  render();
  scrollTo(0, y);
});
/** A new day, a new time zone, or a change from another tab. */
function refresh() {
  store.reload();
  if (!store.settings || store.problem) return;
  if (store.today !== shownDay) run(() => store.update(() => {}));
  else render();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
addEventListener("storage", refresh);
setInterval(() => { if (!document.hidden && store.settings && store.today !== shownDay) refresh(); }, 30000);

render();
if (store.settings && !store.problem) run(() => store.update(() => {}));

if ("serviceWorker" in navigator && !demo) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("No offline copy:", error.message));
}
