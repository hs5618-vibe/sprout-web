// Sample data for trying every state: ?demo=ahead, ontrack, thirsty, behind, neglected, categories, countdown, review, fresh.
// It lives in memory and never touches anything saved.
import { addDays, daysBetween, trackingYear } from "./pace.js";
import { emptyData } from "./store.js";

const START = "2027-01-01";
const TITLES = ["Pride and Prejudice", "Jane Eyre", "Middlemarch", "Little Women", "Frankenstein", "Persuasion",
  "The Secret Garden", "Wuthering Heights", "Emma", "Anne of Green Gables", "The Age of Innocence", "Rebecca", "Dracula"];
const TYPES = [["Yoga", "🧘"], ["Pilates", "🤸"], ["Running", "🏃"]].map(([name, symbol], i) => ({ id: `type${i}`, name, symbol, sortOrder: i }));
const SCENES = { // fitness, books, today
  ahead: [54, 12], ontrack: [46, 9], thirsty: [41, 9], behind: [33, 6], neglected: [20, 3], categories: [47, 9],
  countdown: [0, 0, "2026-12-12"], review: [108, 21, "2028-01-03"], fresh: [0, 0, "2026-12-18"],
};

export function demo(name) {
  const [fitness, book, today = "2027-06-15"] = SCENES[name] ?? SCENES.ontrack;
  const types = name === "categories" || name === "review" ? TYPES : [];
  const end = name === "review" ? trackingYear(START).end : today;
  const spread = (kind, count) => Array.from({ length: count }, (_, i) => {
    const day = addDays(START, Math.floor(i / count * daysBetween(START, end)));
    return { id: `${kind}${i}`, kind, day, loggedAt: `${day}T18:00:00.000Z`,
      title: kind === "book" && i % 5 !== 3 ? TITLES[i % TITLES.length] : null,
      categoryID: kind === "fitness" && types.length && i % 10 !== 9 ? types[[0, 1, 0, 2, 0, 0, 1, 2, 0][i % 10]].id : null };
  });
  const data = emptyData();
  if (name !== "fresh") {
    data.settings = { name: "Madlen", fitnessGoal: 100, bookGoal: 20, startDay: START, categories: types, lastUsedCategoryID: types[0]?.id ?? null };
    data.entries = [...spread("fitness", fitness), ...spread("book", book)];
    for (const [kind, n] of [["fitness", fitness], ["book", book * 5]]) data.celebration[kind].celebrated = [25, 50, 75, 100].filter((m) => n >= m);
  }
  let text = name === "broken" ? "{oops" : JSON.stringify(data);
  return { today, storage: { getItem: () => text, setItem: (_, value) => { text = value; } } };
}
