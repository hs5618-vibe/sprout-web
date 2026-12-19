// All the pace rules. Pure functions with no DOM, storage or clock access, matching
// the iPhone app's PaceKit. Days are plain "YYYY-MM-DD" strings with no time zone:
// an entry keeps the day her phone showed when she logged it, and is never converted.
import { comebacks, milestones, pools, reviews } from "./messages.js";

export const KINDS = ["fitness", "book"];
export const DEFAULTS = { name: "Madlen", fitnessGoal: 100, bookGoal: 20, startDay: "2027-01-01" };
export const MAX_GOAL = 999;

// MARK: Days

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n, width = 2) => String(n).padStart(width, "0");
const parts = (day) => day.split("-").map(Number);

export const makeDay = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
/** The calendar day this device shows at `date`. */
export const localDay = (date = new Date()) => makeDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
/** Days since 1970-01-01. UTC is only used as a calendar here, so DST can't shift it. */
export function dayNumber(day) {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d) / 86400000;
}
export function fromDayNumber(n) {
  const date = new Date(n * 86400000);
  return makeDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}
export const addDays = (day, n) => fromDayNumber(dayNumber(day) + n);
export const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
export function isValidDay(day) {
  return typeof day === "string" && /^[12]\d{3}-\d\d-\d\d$/.test(day)
    && !Number.isNaN(dayNumber(day)) && fromDayNumber(dayNumber(day)) === day;
}
export const monthName = (m) => MONTHS[m - 1];
export const shortText = (day) => `${monthName(parts(day)[1]).slice(0, 3)} ${parts(day)[2]}`;
export const mediumText = (day) => `${shortText(day)}, ${parts(day)[0]}`;
export const weekdayText = (day) => `${WEEKDAYS[(((dayNumber(day) + 4) % 7) + 7) % 7]}, ${shortText(day)}`;

/** Flying west across the date line can move the phone back a day. Pace never goes back with it. */
export function effectiveToday(device, latestSeen) {
  if (latestSeen && latestSeen > device && daysBetween(device, latestSeen) <= 1) return latestSeen;
  return device;
}

// MARK: Tracking year

/** One full year from `start` to the day before its anniversary (Feb 29 → Feb 28). */
export function trackingYear(start) {
  const [y, m, d] = parts(start);
  const anniversary = m === 2 && d === 29 ? makeDay(y + 1, 2, 28) : makeDay(y + 1, m, d);
  const end = addDays(anniversary, -1);
  const rangeText = start.slice(0, 4) === end.slice(0, 4)
    ? `${shortText(start)} – ${mediumText(end)}` : `${mediumText(start)} – ${mediumText(end)}`;
  return { start, anniversary, end, totalDays: daysBetween(start, anniversary), rangeText };
}
export const inYear = (year, day) => day >= year.start && day < year.anniversary;
export function phaseOn(year, today) {
  if (today < year.start) return { name: "countdown", days: daysBetween(today, year.start) };
  if (today >= year.anniversary) return { name: "review" };
  return { name: "active", day: daysBetween(year.start, today) + 1 };
}
/** Days an entry may be logged for: inside the year and never in the future. */
export function loggableRange(year, today) {
  const max = today < year.end ? today : year.end;
  return max >= year.start ? { min: year.start, max } : null;
}

// MARK: Pace

const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
export const unit = (kind, n) => (kind === "fitness" ? "session" : "book") + (n === 1 ? "" : "s");
export const counted = (kind, n) => `${n} ${unit(kind, n)}`;

export function paceReport(kind, goal, entries, year, today) {
  goal = Math.max(goal, 1);
  const count = entries.filter((e) => e.kind === kind && inYear(year, e.day)).length;
  const phase = phaseOn(year, today);
  const total = year.totalDays;
  const elapsed = clamp(daysBetween(year.start, today) + 1, 0, total);
  const expected = goal * elapsed / total;
  const diff = count - expected;
  const tolerance = Math.max(1, goal / 52); // one week of pace, at least one unit
  const reached = count >= goal;

  let status = "onTrack";
  if (phase.name !== "countdown") {
    if (diff > tolerance) status = "ahead";
    else if (diff < -tolerance) status = "behind";
  }

  // 0 is healthy, 1 is nearly dead. Only an unfinished goal that is behind wilts.
  let wilt = 0;
  if (phase.name === "active" && status === "behind" && !reached) {
    const daysMissed = (-diff - tolerance) * total / goal;
    wilt = Math.min(0.3 + 0.7 * daysMissed / 56, 1);
  }

  let badge = { ahead: "Ahead", onTrack: "On track", behind: "Behind" }[status];
  if (phase.name === "countdown") badge = "Not started";
  if (phase.name === "review") badge = "Final";
  if (reached) badge = "Goal reached";

  const report = { kind, goal, count, phase, elapsed, total, expected, diff, tolerance, status, reached, wilt, badge,
    fraction: count / goal, percent: Math.floor(count * 100 / goal) };
  report.guidance = guidanceText(report, year, today);
  return report;
}

/** What it takes from here, e.g. "2 sessions a week keeps you on pace." */
function guidanceText(r, year, today) {
  if (r.phase.name === "countdown") {
    return r.phase.days === 1 ? "Your year starts tomorrow." : `Your year starts in ${r.phase.days} days.`;
  }
  if (r.phase.name === "review") return `Final count: ${r.count} of ${counted(r.kind, r.goal)}.`;
  if (r.reached) {
    const extra = r.count - r.goal;
    return extra === 0 ? "Goal reached! Everything from here is a victory lap."
      : `Goal reached, plus ${counted(r.kind, extra)} of victory laps.`;
  }
  const daysLeft = daysBetween(today, year.anniversary); // including today
  if (r.status === "behind") {
    const window = Math.min(42, daysLeft);
    const expectedThen = r.goal * (r.elapsed + window - 1) / r.total;
    const needed = clamp(Math.ceil(expectedThen - r.tolerance - r.count - 1e-9), 1, r.goal - r.count);
    return `${counted(r.kind, needed)} ${windowText(window)} gets you back on track.`;
  }
  const remaining = r.goal - r.count;
  const aheadBy = Math.max(Math.floor(r.diff), 0);
  const lead = r.status === "ahead" && aheadBy > 0 ? `You're ${aheadBy} ahead of pace. ` : "";
  const keeps = lead ? "keeps the lead." : "keeps you on pace.";
  if (daysLeft <= 7) return `${lead}${remaining} more by ${shortText(year.end)} finishes the goal.`;
  const perWeek = remaining / daysLeft * 7;
  if (perWeek >= 0.95) return `${lead}${rateText(r.kind, perWeek)} a week ${keeps}`;
  const perMonth = perWeek * 30.44 / 7;
  if (perMonth >= 0.95) return `${lead}${rateText(r.kind, perMonth)} a month ${keeps}`;
  return `${lead}Just ${counted(r.kind, remaining)} more by ${shortText(year.end)} does it.`;
}

/** "2 sessions", or "1–2 sessions" when the exact rate is in between. */
export function rateText(kind, value) {
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) < 0.15) return counted(kind, rounded);
  return `${Math.floor(value)}–${Math.ceil(value)} ${unit(kind, Math.ceil(value))}`;
}
export function windowText(days) {
  if (days <= 1) return "today";
  return days <= 13 ? `in the next ${days} days` : `in the next ${Math.round(days / 7)} weeks`;
}
/** "About 2 a week" under a goal picker. */
export function goalHint(goal) {
  const perWeek = goal / 52;
  if (perWeek >= 0.95) {
    const rounded = Math.round(perWeek);
    return Math.abs(perWeek - rounded) < 0.15 ? `About ${rounded} a week`
      : `About ${Math.floor(perWeek)}–${Math.ceil(perWeek)} a week`;
  }
  const weeks = Math.round(52 / goal);
  return weeks <= 1 ? "About 1 a week" : `About 1 every ${weeks} weeks`;
}

// MARK: The plant

/** Sprout's face. */
export function mood(fitness, book) {
  const both = [fitness, book];
  if (fitness.phase.name === "countdown") return "sleeping";
  if (fitness.phase.name === "review") return both.some((r) => r.reached) ? "celebrating" : "content";
  if (both.every((r) => r.reached)) return "celebrating";
  const open = both.filter((r) => !r.reached);
  if (open.some((r) => r.status === "behind")) return "determined";
  if (open.some((r) => r.status === "ahead") || open.length < 2) return "happy";
  return "content";
}

export function plantHealth(wilt) {
  if (wilt < 0.001) return "healthy";
  if (wilt < 0.5) return "thirsty";
  return wilt < 0.8 ? "wilting" : "fading";
}

/** What to say about the plant. When it's wilting, it always says how to help. */
export function plantLine(fitness, book) {
  const remedy = fitness.wilt > 0 && book.wilt > 0 ? "A workout or a book"
    : fitness.wilt > 0 ? "A workout" : "Finishing a book";
  switch (plantHealth(Math.max(fitness.wilt, book.wilt))) {
    case "thirsty": return `Sprout is thirsty. ${remedy} would help! 💧`;
    case "wilting": return `Sprout is wilting. ${remedy} will perk it up. 🥀`;
    case "fading": return `Sprout is barely hanging on. ${remedy} will help save it! 🥀`;
  }
  switch (mood(fitness, book)) {
    case "celebrating": return "Sprout is in full bloom. 🌸";
    case "happy": return "Sprout is thriving!";
    case "sleeping": return "Sprout is sleeping until your year begins.";
  }
  return fitness.count + book.count === 0
    ? "Sprout is a seed. Your first entry wakes it up." : "Sprout is growing nicely.";
}

// MARK: Messages

/** Inserts her name, or drops it gracefully if there isn't one. */
export function personalize(text, name) {
  name = (name ?? "").trim();
  if (name) return text.replaceAll("{name}", name);
  let result = text.replaceAll(", {name}", "").replaceAll(" {name}", "");
  if (/^\{name\},? /.test(result)) {
    result = result.slice(result.indexOf(" ") + 1);
    result = result[0].toUpperCase() + result.slice(1);
  }
  return result.replaceAll("{name}", "you");
}

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** The same all day, different tomorrow, and uses the whole pool before repeating. */
export function pick(pool, day, salt) {
  let stride = 3;
  while (gcd(stride, pool.length) !== 1) stride += 1;
  const raw = dayNumber(day) * stride + salt * 7;
  return pool[((raw % pool.length) + pool.length) % pool.length];
}

export function countdownLine(days, name, day) {
  return personalize(days === 1 ? "Tomorrow's the day, {name}! 🎉" : pick(pools.countdown, day, 1), name);
}
export function headline(r, name, day) {
  if (r.phase.name === "countdown") return countdownLine(r.phase.days, name, day);
  if (r.phase.name === "review") return personalize(reviews[r.kind][r.reached ? "reached" : "missed"], name);
  if (r.reached) return personalize(pick(pools[r.kind].victory, day, 3), name);
  const salt = (r.kind === "fitness" ? 0 : 5) + ["behind", "onTrack", "ahead"].indexOf(r.status);
  return personalize(pick(pools[r.kind][r.status], day, salt), name);
}
export function celebrationText(event, name) {
  if (event.milestone) return milestones[event.kind][event.milestone].map((t) => personalize(t, name));
  return [`Back ${event.status === "ahead" ? "ahead" : "on track"}! 🎉`, personalize(comebacks[event.kind], name)];
}

// MARK: Celebrations (each one fires only once)

const reachedMilestones = (r) => [25, 50, 75, 100].filter((m) => r.count * 100 >= r.goal * m);
export const newCelebration = () => ({
  fitness: { celebrated: [], lastStatus: null }, book: { celebrated: [], lastStatus: null },
});

/** Updates `state` and returns what to celebrate now: at most one event per goal. */
export function evaluateCelebrations(state, reports) {
  const events = [];
  for (const r of reports) {
    if (r.phase.name === "countdown") continue;
    const tracker = state[r.kind];
    const fresh = reachedMilestones(r).filter((m) => !tracker.celebrated.includes(m));
    if (fresh.length) {
      tracker.celebrated.push(...fresh);
      events.push({ kind: r.kind, milestone: Math.max(...fresh) });
    }
    if (r.phase.name === "active") {
      if (!fresh.length && tracker.lastStatus === "behind" && r.status !== "behind") {
        events.push({ kind: r.kind, status: r.status });
      }
      tracker.lastStatus = r.status;
    }
  }
  return events.sort((a, b) => (b.milestone ? 1 : 0) - (a.milestone ? 1 : 0));
}
/** After a goal is raised, milestones she no longer meets can be earned again. */
export function goalChanged(state, reports) {
  for (const r of reports) {
    const reached = reachedMilestones(r);
    state[r.kind].celebrated = state[r.kind].celebrated.filter((m) => reached.includes(m));
  }
}

// MARK: Breakdown and year in review

export const sortCategories = (categories) => [...categories].sort((a, b) => a.sortOrder - b.sortOrder);

/** Sessions by type, in her order, with untagged ones last as "Other". */
export function breakdown(entries, categories, year) {
  const sessions = entries.filter((e) => e.kind === "fitness" && inYear(year, e.day));
  const slices = sortCategories(categories).map((c) => ({
    name: c.name, symbol: c.symbol, count: sessions.filter((e) => e.categoryID === c.id).length,
  }));
  const other = sessions.length - slices.reduce((sum, s) => sum + s.count, 0);
  if (other > 0) slices.push({ name: "Other", symbol: "✨", count: other, isOther: true });
  return slices.map((s) => ({ ...s, share: sessions.length ? s.count / sessions.length : 0 }));
}
export function monthly(kind, entries, year) {
  const months = [];
  let [y, m] = parts(year.start);
  while (makeDay(y, m, 1) <= year.end) {
    const prefix = makeDay(y, m, 1).slice(0, 8);
    months.push({ name: monthName(m),
      count: entries.filter((e) => e.kind === kind && e.day.startsWith(prefix) && inYear(year, e.day)).length });
    if (m === 12) { y += 1; m = 1; } else m += 1;
  }
  return months;
}
export const byDay = (a, b) => (a.day === b.day ? (a.loggedAt < b.loggedAt ? -1 : a.loggedAt > b.loggedAt ? 1 : 0) : a.day < b.day ? -1 : 1);
export const bookTitles = (entries, year) => entries
  .filter((e) => e.kind === "book" && e.title && inYear(year, e.day)).sort(byDay).map((e) => e.title);
