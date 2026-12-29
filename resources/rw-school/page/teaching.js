// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const YEARS = [1, 2, 3, 4, 5, 6, 7];
const PLAN_AHEAD_DAYS = 14;
const TITLE_MIN = 3;
const SOON_MS = 15 * MINUTE_MS;
const TEACHING_MS = 20000;
const LESSON_KINDS = ["lesson", "exam"];

const fieldKind = buildChoiceRow(fillTopics);
const fieldSubject = buildPicker(fillTopics);
const fieldYear = buildChoiceRow(fillTopics);
const fieldTopic = buildPicker(setTitleHint);
const fieldRoom = buildPicker(() => {});
const fieldDay = buildPicker(() => {});
const fieldDuration = buildChoiceRow(() => {});
let teaching = null;
let formSnapshot = "";
let lessonsSnapshot = "";
let teachingAt = 0;
let showsPlanning = false;

function dayIn(days) {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + days);
  return day.getTime();
}

function setTitleHint() {
  const isExam = fieldKind.read() === "exam";
  const isFree = !fieldTopic.read();
  const free = isExam ? t("teaching.titleOptional") : t("teaching.titleFree");
  byId("lesson-title").placeholder = isExam || isFree ? free : t("teaching.titleOptional");
}

function fillTopics() {
  if (!teaching) return;
  const isExam = fieldKind.read() === "exam";
  const subject = teaching.subjects.find((entry) => entry.id === fieldSubject.read());
  const topics = (subject?.topics ?? []).filter((topic) => topic.year === Number(fieldYear.read()));
  byId("row-topic").hidden = isExam;
  fieldTopic.fill([...topics.map((topic) => [topic.id, topic.name]), ["", t("teaching.freeTitle")]]);
  setTitleHint();
}

function setUpForm() {
  const days = Array.from({ length: (teaching.planAheadDays ?? PLAN_AHEAD_DAYS) + 1 }, (_, index) => [index, formatDay(dayIn(index))]);
  fieldKind.fill(LESSON_KINDS.map((kind) => [kind, t(`teaching.kinds.${kind}`)]));
  fieldSubject.fill(teaching.subjects.map((subject) => [subject.id, subject.name]));
  fieldYear.fill(YEARS.map((year) => [year, String(year)]));
  fieldRoom.fill(teaching.rooms.map((room) => [room.id, room.name]));
  fieldDay.fill(days);
  fieldDuration.fill(teaching.durations.map((duration) => [duration, String(duration)]));
  byId("seats-limit").textContent = t("teaching.atMost", { seats: teaching.maxSeats });
  fillTopics();
}

function readStart() {
  const hour = readNumber(byId("lesson-hour"));
  const minute = byId("lesson-minute").value.trim() === "" ? 0 : readNumber(byId("lesson-minute"));
  if (hour === null || hour < 0 || hour > 23 || minute === null || minute < 0 || minute > 59) return null;
  return new Date(dayIn(Number(fieldDay.read()))).setHours(hour, minute);
}

function createLesson() {
  const kind = fieldKind.read();
  const topic = kind === "exam" ? "" : fieldTopic.read();
  const title = readText(byId("lesson-title"));
  const start = readStart();
  const seats = readNumber(byId("lesson-seats"));
  if (!fieldSubject.read()) warn(t("teaching.warn.noSubject"));
  else if (!fieldRoom.read()) warn(t("teaching.warn.noRoom"));
  else if (kind === "lesson" && !topic && title.length < TITLE_MIN) warn(t("teaching.warn.title"), byId("lesson-title"));
  else if (start === null) warn(t("teaching.warn.time"), byId("lesson-hour"));
  else if (start <= Date.now()) warn(t("teaching.warn.past"), byId("lesson-hour"));
  else if (seats === null || seats < 1 || seats > teaching.maxSeats) warn(t("teaching.warn.seats", { max: teaching.maxSeats }), byId("lesson-seats"));
  else {
    act("lesson:create", {
      kind,
      subject: fieldSubject.read(),
      year: Number(fieldYear.read()),
      topic,
      title,
      room: fieldRoom.read(),
      start,
      durationMin: Number(fieldDuration.read()),
      seats,
    });
  }
}

function buildOwnLesson(lesson) {
  const isRunning = lesson.status === "running";
  const isSoon = lesson.start - Date.now() <= SOON_MS;
  const name = t("common.lessonLine", { subject: lesson.subjectName, year: yearLabel(lesson), title: lesson.title });
  const when = t("teaching.whenDuration", { when: isRunning ? t("common.runningNow") : formatSoon(lesson.start), minutes: lesson.durationMin });
  const actions = isRunning
    ? [buildAction(t("teaching.toLesson"), showRunning, true)]
    : [
      buildAction(t("teaching.start"), () => act("lesson:start", { lesson: lesson.id }), isSoon),
      buildRisky(t("teaching.cancel"), { title: t("teaching.cancelAsk"), text: `${name}. ${when}` }, () => act("lesson:cancel", { lesson: lesson.id })),
    ];
  return buildLine({ lead: when, name, remark: `${lesson.room} · ${t("teaching.enrolled", { taken: lesson.taken, seats: lesson.seats })}` }, ...actions);
}

function drawLessons() {
  byId("lessons-empty").hidden = teaching.lessons.length > 0;
  refill(byId("lessons"), teaching.lessons.map(buildOwnLesson));
}

function showPlan(isPlanning) {
  showsPlanning = isPlanning;
  if (section === "teaching" && showSection()) turnPage(book, !isPlanning);
}

function showRunning() {
  showPlan(false);
}

function showPlanning() {
  showPlan(true);
}

function takeTeaching(data) {
  const form = JSON.stringify([data.subjects, data.rooms, data.durations, data.maxSeats, dayStart(Date.now())]);
  const lessons = JSON.stringify([data.lessons, Math.floor(Date.now() / MINUTE_MS)]);
  const wasRunning = Boolean(teaching?.running);
  teaching = data;
  teachingAt = Date.now();
  if (form !== formSnapshot) setUpForm();
  if (lessons !== lessonsSnapshot) drawLessons();
  formSnapshot = form;
  lessonsSnapshot = lessons;
  if (data.running && !wasRunning) showsPlanning = false;
  byId("to-lesson").hidden = !data.running;
  drawRunning();
  if (section === "teaching") showSection();
}

byId("field-kind").append(fieldKind.part);
byId("field-subject").append(fieldSubject.part);
byId("field-year").append(fieldYear.part);
byId("field-topic").append(fieldTopic.part);
byId("field-room").append(fieldRoom.part);
byId("field-day").append(fieldDay.part);
byId("field-duration").prepend(fieldDuration.part);
byId("to-lesson").firstElementChild.addEventListener("click", showRunning);
byId("lesson-form").addEventListener("submit", (event) => {
  event.preventDefault();
  createLesson();
});

onData.teaching = takeTeaching;
spreads.teaching = () => (teaching?.running && !showsPlanning ? "lesson" : "teaching");
onRefresh.teaching = () => {
  if (teaching?.running || Date.now() - teachingAt >= TEACHING_MS) request("teaching");
};
onDone["lesson:create"] = () => {
  byId("lesson-title").value = "";
};
