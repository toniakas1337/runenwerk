// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_ANSWER_MS = 150;
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_VARIANT = window.location.hash.slice(1) || "open";
const PREVIEW_BOOKS = ["lantern-keeping"];
const PREVIEW_SUBJECTS = { charms: "Zauberkunst", defence: "Verteidigung gegen die dunklen Künste", transfiguration: "Verwandlung", potions: "Zaubertränke", herbology: "Kräuterkunde", flying: "Flugunterricht" };
const PREVIEW_RULES = { tries: 2, essayMin: 200, essayMax: 3000, questionMax: 300, remarkMax: 300, pointsPerWeek: 8, readFirst: true, timeZone: "Europe/Berlin" };
const PREVIEW_START = Date.UTC(2027, 0, 17, 23);
const PREVIEW_DESK = ["works", "sheet", "missed", "set", "shelf"];

let previewBooks = [];

function previewTask(id, place, chapter, more = {}) {
  const raw = previewBooks[place % previewBooks.length];
  const { title, questions } = raw.de.chapters[chapter];
  return { id, subject: raw.subject ?? "charms", class: 1, book: raw.id, bookTitle: raw.de.title, chapter, chapterTitle: title, question: "", teacher: "", isFromCalendar: true, dueAt: PREVIEW_START, isRunning: true, status: "open", isOpen: true, isRead: false, tries: 0, triesLeft: 2, pauseMs: 0, right: 0, count: questions.length, essay: "", handedAt: 0, grade: null, remark: "", gradedBy: "", points: 0, isSeen: true, ...more };
}

function previewOwn() {
  if (PREVIEW_VARIANT === "empty") return { year: 1, open: [], done: [], detentions: [] };
  if (PREVIEW_DESK.includes(PREVIEW_VARIANT)) return { year: 1, open: [], done: [], detentions: [] };
  const closed = { isOpen: false, isRunning: false, handedAt: PREVIEW_START - 9 * PREVIEW_DAY_MS };
  const teacher = t("preview.teacher");
  const essay = t("preview.essay");
  return {
    year: 1,
    open: [
      previewTask(1, 0, 1, { teacher, isFromCalendar: false, question: t("preview.question"), isRead: true, essay }),
      previewTask(2, 1, 1, { isSeen: false }),
      previewTask(3, 2, 1, { isRead: true, tries: 1, triesLeft: 1, right: 2, pauseMs: 540000 }),
    ],
    done: [
      previewTask(4, 0, 0, { ...closed, status: "graded", grade: "E", right: 3, question: t("preview.question"), essay, remark: t("preview.remark"), gradedBy: teacher, points: 2, isSeen: false }),
      previewTask(5, 1, 0, { ...closed, status: "handed", right: 2 }),
      previewTask(6, 2, 0, { ...closed, status: "missed", handedAt: 0, count: 0 }),
    ],
    detentions: [{ id: 1, taskId: 6, reason: t("preview.reason"), by: teacher }],
  };
}

function previewWorks() {
  const states = ["handed", "handed", "graded", "missed", "open", "excused"];
  return states.map((status, index) => ({ character: index + 1, name: t(`preview.names.n${index}`), status, grade: status === "graded" ? "O" : null, right: 3, count: 4, handedAt: 0, detention: index === 3 ? { id: 1, reason: t("preview.reason") } : null }));
}

function previewDesk() {
  if (!PREVIEW_DESK.includes(PREVIEW_VARIANT)) return null;
  const counts = { open: 0, handed: 0, graded: 0, missed: 0, excused: 0 };
  return {
    isStaff: true,
    subjects: Object.keys(PREVIEW_SUBJECTS),
    classes: [1, 2, 3, 4, 5, 6, 7],
    weeks: [0, 7, 14].map((days, index) => ({ week: index + 2, endsAt: PREVIEW_START + days * PREVIEW_DAY_MS })),
    grades: ["O", "E", "A", "M", "S", "T"],
    tasks: [
      { ...previewTask(1, 0, 1, { question: t("preview.question") }), counts: { ...counts, open: 1, handed: 2, graded: 1, missed: 1, excused: 1 } },
      { ...previewTask(2, 1, 1), counts: { ...counts, open: 4 } },
      { ...previewTask(3, 2, 0, { isRunning: false }), counts: { ...counts, graded: 6, missed: 2 } },
    ],
    look: 1,
    works: previewWorks(),
    books: previewBooks.map(({ id, kind, subject = null, year = null, de }) => ({ id, kind, subject, year, title: de.title, chapters: de.chapters.map(({ title }) => ({ title, isUsable: true })) })),
  };
}

function previewView() {
  return { me: { id: 1, name: t(PREVIEW_DESK.includes(PREVIEW_VARIANT) ? "preview.teacher" : "preview.names.n2") }, names: PREVIEW_SUBJECTS, own: previewOwn(), desk: previewDesk(), rules: PREVIEW_RULES };
}

function previewSheet(character) {
  const work = previewWorks()[character - 1];
  const isMissed = work.status === "missed";
  return { task: 1, character, name: work.name, status: work.status, essay: isMissed ? "" : t("preview.essay"), right: 3, count: 4, grade: isMissed ? null : "E", remark: "", gradedBy: "", handedAt: PREVIEW_START };
}

function previewQuiz(task) {
  const { book: id, chapter } = view.own.open.find((entry) => entry.id === task);
  const { questions } = previewBooks.find((raw) => raw.id === id).de.chapters[chapter];
  return { task, questions: questions.map(({ ask, answers }) => ({ ask, answers })) };
}

function previewAnswer({ action, task, character, picks }) {
  if (action === "questions") return { quiz: previewQuiz(task) };
  if (action === "answer") return { result: { task, marks: picks.map((pick) => pick === 0) } };
  return action === "leaf" ? { sheet: previewSheet(character) } : {};
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-homework:${name}`, { detail }));
}

function playPreview(name, data) {
  if (name === "close") sendPreview("close", {});
  if (name === "do") window.setTimeout(() => sendPreview("state", { action: data.action, text: "", ...previewAnswer(data), view: previewView() }), PREVIEW_ANSWER_MS);
}

function stepPreview() {
  if (PREVIEW_VARIANT === "done") chooseSection("done");
  if (PREVIEW_VARIANT === "quiz") order("questions", { task: 1 });
  if (PREVIEW_VARIANT === "essay") openEssay(openTask(1));
  if (PREVIEW_VARIANT === "sheet") order("leaf", { task: 1, character: 1 });
  if (PREVIEW_VARIANT === "missed") order("leaf", { task: 1, character: 4 });
  if (PREVIEW_VARIANT === "set" || PREVIEW_VARIANT === "shelf") chooseSection("set");
  if (PREVIEW_VARIANT === "shelf") change({ book: "" });
}

async function startPreview() {
  document.body.classList.add("preview");
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  previewBooks = await Promise.all(PREVIEW_BOOKS.map(async (id) => (await fetch(`../../rw-library/books/${id}.json`)).json()));
  sendPreview("open", { locale: textCode, texts: textTable, view: previewView(), focus: null });
  loadFonts().then(stepPreview);
}

if (!inGame) startPreview();
