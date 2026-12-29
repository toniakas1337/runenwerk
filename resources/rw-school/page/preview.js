// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_REPLY_MS = 450;
const PREVIEW_DELAY_MS = 60;
const PREVIEW_HOUR_MS = 3600000;
const PREVIEW_WEEK_MS = 7 * DAY_MS;
const PREVIEW_WISHES = location.hash.slice(1).split(",");
const PREVIEW_YEAR = 3;
const PREVIEW_IS_FULL = PREVIEW_WISHES.includes("full");
const PREVIEW_SELF = PREVIEW_IS_FULL ? "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge" : "Elspeth Marlowe";
const PREVIEW_SUBJECTS = ["charms", "defence", "transfiguration", "potions", "herbology", "flying"];
const PREVIEW_CURRICULUM = [
  ["revelio", "spell", "charms", 1],
  ["levioso", "spell", "charms", 1],
  ["accio", "spell", "charms", 2],
  ["reparo", "spell", "charms", 2],
  ["incendio", "spell", "charms", 3],
  ["wingardium", "spell", "charms", 3],
  ["glacius", "spell", "charms", 4],
  ["flipendo", "spell", "defence", 1],
  ["expelliarmus", "spell", "defence", 2],
  ["depulso", "spell", "defence", 3],
  ["descendo", "spell", "defence", 3],
  ["transformation", "spell", "transfiguration", 3],
  ["recipe_edurus", "recipe", "potions", 3],
  ["herb_chomping_cabbage", "knowledge", "herbology", 3],
  ["broom_flight", "flight", "flying", 1],
].map(([id, kind, subject, year], index) => (PREVIEW_IS_FULL && index < 12 ? { id, kind, subject: "charms", year: 3 } : { id, kind, subject, year }));
const PREVIEW_LEARNED = ["incendio", "depulso", "herb_chomping_cabbage"];
const PREVIEW_ROOMS = [
  "charms_classroom", "defence_classroom", "transfiguration_classroom", "potions_dungeon",
  "greenhouses", "flying_lawn", "great_hall", "library",
];
const PREVIEW_LOOKS = [
  "Accio", "Alohomora", "Altering", "ArrestoMomentum", "AvadaKedavra", "Bombarda", "Confringo", "Conjuration", "Crucio", "Depulso",
  "Descendo", "Diffindo", "Disillusionment", "Expelliarmus", "Flipendo", "Glacius", "Imperio", "Incendio", "Levioso", "Lumos",
  "Oppugno", "Petrificus", "Protego", "Reparo", "Revelio", "Stupefy", "Transformation", "Vanishment", "Wingardium",
];
const PREVIEW_PARTICIPANTS = [
  ["Corwin Ashdown", 3, true, true, 14, false, "completed", "E"],
  ["Tamsin Fairweather", 3, true, true, 14, false, "running", ""],
  ["Barnaby Thistlewood", 3, true, true, 9, false, "failed", "M"],
  ["Ada Birkenhain", 4, true, true, 12, true, "none", "O"],
  ["Hugo Crowhurst", 3, true, false, 6, false, "none", ""],
  ["Isolde Dunmore", 3, false, false, 1, false, "none", ""],
  ["<b>Jasper</b> Eschenbach", 3, true, true, 11, false, "none", ""],
];
const PREVIEW_EXAMS = [
  ["E", 1, false, "passed"],
  [null, 0, true, ""],
  ["M", 1, true, ""],
  ["O", 0, false, "byTeacher"],
  ["S", 2, false, "noAttempts"],
];

const previewIsExam = PREVIEW_WISHES.includes("exam");
const previewIsBefore = PREVIEW_WISHES.includes("beforeStart");
const previewView = DESKS.find((desk) => PREVIEW_WISHES.includes(desk)) ?? "book";
const previewRoles = {
  teacher: !PREVIEW_WISHES.includes("student") && !PREVIEW_WISHES.includes("staff"),
  staff: !PREVIEW_WISHES.includes("student") && !PREVIEW_WISHES.includes("teacher"),
  subjects: ["charms", "defence"],
};
let previewIsRevoked = false;

function previewSubject(id) {
  return { id, name: t(`preview.subjects.${id}`) };
}

function previewTopicName(id) {
  return t(`preview.topics.${id}`);
}

function previewRoom(id) {
  return t(`preview.rooms.${id}`);
}

function previewReason(id) {
  return id ? t(`preview.reasons.${id}`) : "";
}

function buildPreviewCalendar() {
  const weeks = 8;
  const passed = previewIsExam ? 7.3 : 2.4;
  const start = previewIsBefore ? dayIn(10) : dayStart(Date.now() - passed * PREVIEW_WEEK_MS);
  const end = start + weeks * PREVIEW_WEEK_MS;
  const term = passed < weeks / 2 ? 1 : 2;
  const bounds = { start, end, termEnd: start + 4 * PREVIEW_WEEK_MS, examStart: end - PREVIEW_WEEK_MS };
  if (previewIsBefore) return { schoolYear: 0, term: 0, week: 0, weeks, examWeek: false, ...bounds };
  return { schoolYear: 2, term, week: Math.floor(passed) + 1, weeks, examWeek: previewIsExam, ...bounds };
}

function buildPreviewLesson(id, start, subject, year, title, more) {
  const topic = PREVIEW_CURRICULUM.find((entry) => entry.id === title);
  return {
    id,
    kind: "lesson",
    subject,
    subjectName: previewSubject(subject).name,
    year,
    title: topic ? previewTopicName(topic.id) : title,
    topic: topic?.id ?? "",
    room: previewRoom(PREVIEW_ROOMS[PREVIEW_SUBJECTS.indexOf(subject)]),
    teacher: "Barnaby Thistlewood",
    start,
    durationMin: 45,
    seats: 12,
    taken: 4,
    status: "planned",
    enrolled: false,
    own: false,
    canEnrol: true,
    reason: "",
    ...more,
  };
}

function buildCrowdedDays() {
  const day = PREVIEW_SUBJECTS.map((subject, index) => buildPreviewLesson(20 + index, dayIn(1) + (14 + index * 1.25) * PREVIEW_HOUR_MS, subject, 3, t("preview.titles.mandrakes"), { taken: index * 2 + 1, enrolled: index === 2 }));
  const later = PREVIEW_SUBJECTS.slice(0, 4).map((subject, index) => buildPreviewLesson(30 + index, dayIn(8 + index) + 19 * PREVIEW_HOUR_MS, subject, 3, "incendio", { taken: 11 }));
  return [...day, ...later];
}

function buildPreviewLessons() {
  const soon = Math.ceil((Date.now() + 2 * PREVIEW_HOUR_MS) / (15 * MINUTE_MS)) * 15 * MINUTE_MS;
  const own = previewRoles.teacher ? { teacher: PREVIEW_SELF, own: true, canEnrol: false } : { teacher: "Ottilie Nettlebed", enrolled: true };
  const exam = buildPreviewLesson(8, dayIn(1) + 18 * PREVIEW_HOUR_MS, "defence", 3, t("preview.titles.annualExam"), { kind: "exam", room: previewRoom("great_hall"), durationMin: 90, ...own });
  const lessons = [
    buildPreviewLesson(1, Date.now() - 12 * MINUTE_MS, "potions", 3, "recipe_edurus", { status: "running", enrolled: true, canEnrol: false, taken: 7 }),
    buildPreviewLesson(2, soon, "charms", 3, "incendio", { taken: 6, ...own }),
    buildPreviewLesson(3, dayIn(1) + 16 * PREVIEW_HOUR_MS, "defence", 3, "descendo", { teacher: "Ottilie Nettlebed" }),
    buildPreviewLesson(4, dayIn(1) + 19.5 * PREVIEW_HOUR_MS, "transfiguration", 3, "transformation", { taken: 12, canEnrol: false, reason: previewReason("full") }),
    buildPreviewLesson(5, dayIn(2) + 18 * PREVIEW_HOUR_MS, "charms", 4, "glacius", { durationMin: 60, canEnrol: false, reason: previewReason("otherYear"), ...(previewRoles.teacher ? own : {}) }),
    buildPreviewLesson(6, dayIn(3) + 20.25 * PREVIEW_HOUR_MS, "herbology", 2, t("preview.titles.mandrakes"), { teacher: "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge", seats: 30, taken: 21, durationMin: 90 }),
    buildPreviewLesson(7, dayIn(4) + 17 * PREVIEW_HOUR_MS, "flying", 1, "<script>alert(1)</script>", { teacher: "<img src=x onerror=alert(2)>", room: `<b>${previewRoom("flying_lawn")}</b>` }),
  ];
  return [...lessons, ...(previewIsExam ? [exam] : []), ...(PREVIEW_IS_FULL ? buildCrowdedDays() : [])].sort((a, b) => a.start - b.start);
}

function buildPreviewSubjects() {
  return PREVIEW_SUBJECTS.map((id, index) => ({
    ...previewSubject(id),
    compulsory: id !== "flying",
    attended: previewIsExam ? [2, index % 3] : [index % 3, 0],
    required: previewIsExam ? [2, 2] : [2, 0],
    grade: previewIsExam ? PREVIEW_EXAMS[index]?.[0] ?? null : null,
    topics: PREVIEW_CURRICULUM.filter((topic) => topic.subject === id && topic.year === PREVIEW_YEAR).map((topic) => ({ id: topic.id, name: previewTopicName(topic.id), kind: topic.kind, learned: PREVIEW_LEARNED.includes(topic.id) })),
  })).filter((subject) => subject.topics.length);
}

function buildPreviewReport(term, kind, more) {
  const isAnnual = kind === "annual";
  const subjects = PREVIEW_SUBJECTS.slice(0, 5).map((id, index) => ({ name: previewSubject(id).name, attended: isAnnual ? 4 - (index % 2) : 2, required: isAnnual ? 4 : 2, grade: isAnnual ? GRADES[index % 3] : null }));
  return { schoolYear: 1, term, kind, year: 2, promoted: null, seen: true, issued: Date.now() - (5 - term) * 4 * PREVIEW_WEEK_MS, subjects, ...more };
}

function buildPreviewOverview() {
  return {
    section: "overview",
    character: { name: PREVIEW_SELF, year: PREVIEW_YEAR, graduated: false },
    roles: previewIsRevoked ? { ...previewRoles, teacher: false } : previewRoles,
    calendar: buildPreviewCalendar(),
    subjects: buildPreviewSubjects(),
    upcoming: buildPreviewLessons().filter((lesson) => lesson.enrolled || lesson.own || lesson.canEnrol).slice(0, 5),
    reports: [buildPreviewReport(2, "annual", { promoted: true, seen: false }), buildPreviewReport(1, "interim", {})],
  };
}

function buildPreviewRunning() {
  const lesson = previewIsExam
    ? buildPreviewLesson(9, Date.now() - 14 * MINUTE_MS, "defence", 3, t("preview.titles.annualExam"), { kind: "exam", status: "running", teacher: PREVIEW_SELF, own: true, taken: 7 })
    : buildPreviewLesson(9, Date.now() - 14 * MINUTE_MS, "charms", 3, "wingardium", { status: "running", teacher: PREVIEW_SELF, own: true, taken: 7 });
  const participants = PREVIEW_PARTICIPANTS.map(([name, year, online, near, minutes, knows, practice, grade], index) => ({
    characterId: index + 11, name, year, online, near, minutes, present: minutes >= 10, knows, practice: previewIsExam ? "none" : practice, grade: (previewIsExam && grade) || null,
  }));
  return { lesson, sinceMin: 14, participants };
}

function buildPreviewTeaching() {
  const own = PREVIEW_SUBJECTS.filter((id) => previewRoles.subjects.includes(id));
  const running = PREVIEW_WISHES.includes("lesson") ? buildPreviewRunning() : null;
  return {
    section: "teaching",
    subjects: own.map((id) => ({ ...previewSubject(id), topics: PREVIEW_CURRICULUM.filter((topic) => topic.subject === id).map((topic) => ({ id: topic.id, name: previewTopicName(topic.id), year: topic.year })) })),
    rooms: PREVIEW_ROOMS.map((id) => ({ id, name: previewRoom(id) })),
    durations: [30, 45, 60, 90],
    maxSeats: 30,
    examWeek: previewIsExam,
    grades: GRADES,
    lessons: [...(running ? [running.lesson] : []), ...buildPreviewLessons().filter((lesson) => lesson.own)],
    running,
  };
}

function buildPreviewStudyDesk() {
  const missing = PREVIEW_CURRICULUM.filter((topic) => topic.year === PREVIEW_YEAR && topic.kind !== "flight" && !PREVIEW_LEARNED.includes(topic.id));
  return {
    section: "studyDesk",
    atDesk: previewView === "studyDesk" || PREVIEW_WISHES.includes("atDesk"),
    attempts: 1,
    attemptsPerDay: 3,
    learnedToday: false,
    topics: missing.map(({ id, kind, subject }) => ({ id, name: previewTopicName(id), kind, subject, subjectName: previewSubject(subject).name })),
  };
}

function buildPreviewExamDesk() {
  const calendar = buildPreviewCalendar();
  const subjects = PREVIEW_SUBJECTS.slice(0, 5).map((id, index) => {
    const [grade, attempts, open, reason] = previewIsExam ? PREVIEW_EXAMS[index] : [null, 0, false, "notExamWeek"];
    return { ...previewSubject(id), grade, attempts, maxAttempts: 2, open, reason: previewReason(reason) };
  });
  return { section: "examDesk", atDesk: previewView === "examDesk" || PREVIEW_WISHES.includes("atDesk"), examWeek: previewIsExam, examStart: calendar.examStart, subjects };
}

function buildPreviewStaff() {
  const characters = [
    { characterId: 1, name: PREVIEW_SELF, year: 3, graduated: false, subjects: ["charms", "defence"] },
    { characterId: 2, name: "Barnaby Thistlewood", year: 7, graduated: true, subjects: ["potions"] },
    { characterId: 11, name: "Corwin Ashdown", year: 3, graduated: false, subjects: [] },
    { characterId: 12, name: "Tamsin Fairweather", year: 1, graduated: false, subjects: [] },
    { characterId: 13, name: "<script>alert(1)</script>", year: 2, graduated: false, subjects: [] },
  ];
  const absent = { characterId: 40, name: "Ottilie Nettlebed", subjects: ["herbology", "flying", "transfiguration"] };
  return {
    section: "staff",
    characters,
    teachers: [...characters.filter((character) => character.subjects.length).map(({ characterId, name, subjects }) => ({ characterId, name, subjects })), absent],
    subjects: PREVIEW_SUBJECTS.map(previewSubject),
    places: [{ name: t("preview.places.library"), kind: "studyDesk", area: "Hogwarts" }, { name: t("preview.places.greatHall"), kind: "examDesk", area: "Hogwarts" }],
    looks: PREVIEW_LOOKS,
  };
}

const PREVIEW_ANSWERS = {
  overview: buildPreviewOverview,
  timetable: () => ({ section: "timetable", lessons: buildPreviewLessons() }),
  teaching: buildPreviewTeaching,
  studyDesk: buildPreviewStudyDesk,
  examDesk: buildPreviewExamDesk,
  staff: buildPreviewStaff,
};

function fire(name, data) {
  window.dispatchEvent(new CustomEvent(name, { detail: data }));
}

function answerPreview(action) {
  const fails = PREVIEW_WISHES.includes("error");
  const text = fails ? t("preview.replies.failed") : t("preview.replies.nothing");
  setTimeout(() => fire("rw-school:reply", { ok: !fails, action, text }), PREVIEW_REPLY_MS);
}

function revokePreview() {
  previewIsRevoked = true;
  fire("rw-school:reply", { ok: false, action: "", text: t("preview.replies.teachersOnly") });
}

function playPreview(name, data) {
  const answer = PREVIEW_WISHES.includes("revoked") && data.section === "teaching" ? null : PREVIEW_ANSWERS[data.section];
  if (name === "get" && !answer) setTimeout(revokePreview, PREVIEW_DELAY_MS);
  if (name === "open") fire("rw-school:open", { view: previewView, overview: buildPreviewOverview(), key: "F8", locale: textCode, texts: textTable });
  if (name === "do") answerPreview(data.action);
  if (name === "get" && answer) setTimeout(() => fire("rw-school:data", answer()), PREVIEW_DELAY_MS);
}

if (!inGame) {
  document.body.classList.add("preview");
  window.addEventListener("keydown", (event) => {
    if (event.key === "F8" && byId("hall").hidden) setTimeout(() => playPreview("open", {}));
  }, true);
  window.addEventListener("load", async () => {
    await loadPreviewTexts(PREVIEW_KIT_TEXTS).catch(() => {});
    const kitTexts = textTable;
    await loadPreviewTexts(PREVIEW_TEXTS);
    setTexts(textCode, { ...kitTexts, ...textTable });
    playPreview("open", {});
  });
}
