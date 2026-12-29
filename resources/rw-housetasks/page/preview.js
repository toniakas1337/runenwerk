// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_VARIANT = decodeURIComponent(window.location.hash.slice(1)) || "week";
const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_ANSWER_MS = 350;
const PREVIEW_ZONE = "Europe/Berlin";
const PREVIEW_START = Date.UTC(2026, 9, 4, 18);
const PREVIEW_VARIANTS = {
  week: { house: "slytherin", done: 23, helpers: 9 },
  lion: { house: "gryffindor", done: 41, helpers: 12, task: "duels" },
  badger: { house: "hufflepuff", done: 12, helpers: 5, task: "gathering" },
  eagle: { house: "ravenclaw", done: 29, helpers: 30, task: "letters" },
  start: { house: "slytherin", done: 0, helpers: 0 },
  guest: { house: null, done: 0, helpers: 0 },
  teacher: { house: "ravenclaw", done: 29, helpers: 8, isExempt: true },
  long: { house: "hufflepuff", done: 34, helpers: 9, isLong: true },
  none: { house: "slytherin", isNone: true },
  past: { house: "slytherin", done: 23, helpers: 9, section: "past" },
  pastNone: { house: "slytherin", done: 23, helpers: 9, section: "past", isNew: true },
  staff: { house: null, done: 23, helpers: 0, section: "staff", isStaff: true },
  staffNew: { house: null, isNone: true, isNew: true, section: "staff", isStaff: true },
};
const PREVIEW_DEEDS = { lessons: "lesson", topics: "topic", brewing: "potion", gathering: "ingredient", duels: "duel", evening: "evening", letters: "letter", reading: "book", homework: "homework", meals: "meal", pets: "pet", journeys: "journey" };
const PREVIEW_STATES = { lessons: "awaited", brewing: "running", duels: "recent", evening: "awaited", pets: "quiet", journeys: "missing" };
const PREVIEW_RESULTS = [
  { task: "duels", rows: [[31, 28], [12, 20], [26, 24], [22, 26]], share: 3 },
  { task: "letters", rows: [[14, 28], [21, 20], [24, 24], [9, 26]], share: 0 },
  { task: "meals", rows: [[20, 56], [11, 40], [17, 48], [23, 52]], share: 2 },
];

const previewPlan = PREVIEW_VARIANTS[PREVIEW_VARIANT] ?? PREVIEW_VARIANTS.week;

function previewTask(id) {
  if (previewPlan.isLong) return { id, deed: PREVIEW_DEEDS[id], title: t("preview.longTitle"), text: t("preview.longText") };
  return { id, deed: PREVIEW_DEEDS[id], title: t(`tasks.${id}.title`), text: t(`tasks.${id}.text`) };
}

function previewHelpers(count) {
  return Array.from({ length: count }, (_, index) => ({ id: index + 1, name: t(`preview.names.n${index % 10}`), amount: Math.max(1, 7 - Math.floor(index / 2)) }));
}

function previewWeek() {
  const { house, done, helpers, isExempt = false, isNone, task = "brewing" } = previewPlan;
  if (isNone) return null;
  const glows = { gryffindor: 0.8, hufflepuff: 0.4, ravenclaw: 1, slytherin: 0.1 };
  return {
    id: 7,
    task: previewTask(task),
    endsAt: PREVIEW_START + 7 * PREVIEW_DAY_MS,
    isOver: false,
    own: house && { house, goal: 36, done, helpers: previewHelpers(helpers), today: helpers ? 3 : 0, total: helpers ? 6 : 0, perDay: 3, perWeek: 8, isExempt },
    houses: Object.keys(FIGURES).map((id) => ({ house: id, glow: helpers || !house ? glows[id] : 0 })),
  };
}

function previewResult({ task, rows, share }, index) {
  const isAhead = ([a, b], [c, d]) => a * d > c * b;
  return {
    id: 6 - index,
    task: previewTask(task),
    startsAt: PREVIEW_START - (index + 1) * 7 * PREVIEW_DAY_MS,
    endsAt: PREVIEW_START - index * 7 * PREVIEW_DAY_MS,
    share,
    houses: Object.keys(FIGURES).map((house, place) => {
      const [done, goal] = rows[place];
      const isBest = done * 2 >= goal && !rows.some((other) => isAhead(other, rows[place]));
      return { house, done, goal, isBest, points: (done >= goal ? 30 : 0) + (isBest ? 20 : 0) };
    }),
  };
}

function previewStaff() {
  const rows = [[29, 36], [12, 28], [33, 32], [23, 36]];
  return {
    houses: previewPlan.isNone ? [] : Object.keys(FIGURES).map((house, place) => ({ house, heads: rows[place][1] / 4, done: rows[place][0], goal: rows[place][1] })),
    tasks: Object.keys(PREVIEW_DEEDS).map((id) => {
      const known = PREVIEW_STATES[id] ?? "open";
      const state = previewPlan.isNone && known === "running" ? "open" : known;
      return { ...previewTask(id), state, isPickable: ["open", "recent", "quiet"].includes(state) };
    }),
    redrawn: previewPlan.isNew ? [] : [{ id: 5, title: t("tasks.journeys.title"), at: PREVIEW_START - 9 * PREVIEW_DAY_MS, by: t("preview.leader"), reason: t("preview.reason") }],
    endsAt: PREVIEW_START + 7 * PREVIEW_DAY_MS,
  };
}

function buildPreview() {
  const { house, isExempt = false, isStaff, isNew } = previewPlan;
  return {
    me: { id: 3, name: isStaff ? t("preview.leader") : t("preview.names.n2"), house, isExempt },
    week: previewWeek(),
    past: isNew ? [] : PREVIEW_RESULTS.map(previewResult),
    staff: isStaff ? previewStaff() : null,
    rules: { goal: 30, best: 20, timeZone: PREVIEW_ZONE },
  };
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function playPreview(name, { action }) {
  if (name === "close") sendPreview("rw-housetasks:close", {});
  else window.setTimeout(() => sendPreview("rw-housetasks:view", { action, text: t("preview.redrawn"), view: buildPreview() }), PREVIEW_ANSWER_MS);
}

function startPreview() {
  document.body.classList.add("preview");
  sendPreview("rw-housetasks:open", { locale: textCode, texts: textTable, view: buildPreview() });
  if (previewPlan.section) loadFonts().then(() => goTo(previewPlan.section));
}

function loadPreviewKit() {
  return loadPreviewTexts(PREVIEW_KIT_TEXTS).then(() => textTable, () => ({}));
}

if (!inGame) {
  loadPreviewKit()
    .then((kit) => loadPreviewTexts(PREVIEW_TEXTS).then(() => setTexts(textCode, { ...kit, ...textTable })))
    .then(startPreview);
}
