// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TIMETABLE_MS = 20000;
const WEEK_DAYS = 7;
const LEFT_DAYS = 4;
const PLAN_KEY = ["enrolled", "own", "open", "full", "other"];
const DIAMOND = "M9 2L16 9L9 16L2 9Z";
const MARK_PATHS = {
  own: glintPath(9, 9, 10),
  enrolled: DIAMOND,
  open: DIAMOND,
  full: `${DIAMOND}M1 17L17 1`,
  other: DIAMOND,
  closed: `${DIAMOND}M1 17L17 1`,
};

const dayColumns = Array.from({ length: WEEK_DAYS }, buildDayColumn);
let timetable = null;
let timetableSnapshot = "";
let timetableAt = 0;
let week = 0;
let openLesson = 0;
let wantedLesson = 0;

function buildDayColumn() {
  const column = build("section", "day");
  const head = build("header");
  const name = build("h3");
  const date = build("p");
  const list = softenEdges(build("div", "page-scroll"));
  head.append(name, date);
  column.append(head, list);
  walkByArrows(list, ".slot");
  return { column, name, date, list };
}

function buildMark(state) {
  return shape("svg", { class: `plan-mark ${state}`, viewBox: "0 0 18 18", "aria-hidden": "true" }, [shape("path", { d: MARK_PATHS[state] })]);
}

function dayIndex(lesson) {
  return Math.max(0, Math.round((dayStart(lesson.start) - dayStart(Date.now())) / DAY_MS));
}

function planState(lesson) {
  if (lesson.own) return "own";
  if (lesson.enrolled) return "enrolled";
  if (lesson.year !== overview?.character.year) return "other";
  if (lesson.taken >= lesson.seats) return "full";
  return lesson.canEnrol ? "open" : "closed";
}

function stateLabel(lesson, state) {
  return state === "open" ? plural("timetable.state.open", lesson.seats - lesson.taken) : t(`timetable.state.${state}`);
}

function buildSlot(lesson) {
  const state = planState(lesson);
  const slot = build("button", `slot ${state}`);
  const time = build("span", "slot-time");
  const remark = build("span", "slot-remark");
  slot.type = "button";
  slot.dataset.key = `slot-${lesson.id}`;
  slot.setAttribute("aria-current", String(lesson.id === openLesson));
  time.append(build("b", "", formatTime(lesson.start)));
  if (lesson.status === "running") time.append(build("em", "", t("timetable.runs")));
  time.append(buildMark(state));
  remark.append(`${yearLabel(lesson)}, `, build("em", "", stateLabel(lesson, state)));
  slot.append(time, build("span", "slot-subject", lesson.subjectName), remark);
  slot.addEventListener("click", () => openPlanSlip(lesson.id));
  return slot;
}

function buildPlanKey() {
  const key = build("ul");
  key.id = "plan-key";
  key.append(build("li", "page-sub", t("timetable.key")), ...PLAN_KEY.map((state) => {
    const row = build("li");
    row.append(buildMark(state), build("span", "", t(state === "open" ? "timetable.seatsFree" : `timetable.state.${state}`)));
    return row;
  }));
  return key;
}

function weekCount() {
  return Math.floor(Math.max(0, ...timetable.map(dayIndex)) / WEEK_DAYS) + 1;
}

function drawDay({ column, name, date, list }, offset) {
  const index = week * WEEK_DAYS + offset;
  const day = dayIn(index);
  const lessons = timetable.filter((lesson) => dayIndex(lesson) === index);
  column.classList.toggle("today", index === 0);
  name.textContent = nearDay(day) || new Date(day).toLocaleDateString(textCode, { weekday: "long" });
  date.textContent = formatShortDate(day);
  refill(list, lessons.length ? lessons.map(buildSlot) : [build("p", "page-empty", t("timetable.noLesson"))]);
}

function drawWeek() {
  const weeks = weekCount();
  week = Math.min(week, weeks - 1);
  const first = dayIn(week * WEEK_DAYS);
  const last = dayIn(week * WEEK_DAYS + WEEK_DAYS - 1);
  byId("plan-intro").textContent = t(timetable.length ? "timetable.intro" : "timetable.empty");
  byId("week-range").textContent = t("timetable.range", { from: formatShortDate(first), to: formatShortDate(last) });
  byId("week-back").hidden = weeks < 2;
  byId("week-forward").hidden = weeks < 2;
  byId("week-back").disabled = week === 0;
  byId("week-forward").disabled = week === weeks - 1;
  dayColumns.forEach(drawDay);
}

function turnWeek(step) {
  week += step;
  drawWeek();
  for (const { list } of dayColumns) list.scrollTop = 0;
  turnPage(book, step > 0);
}

function buildEnrolment(lesson) {
  const actions = build("div", "page-actions");
  if (lesson.enrolled && !lesson.own) actions.append(buildAction(t("timetable.unenrol"), () => act("unenrol", { lesson: lesson.id }), true));
  else if (lesson.canEnrol && !lesson.own) actions.append(buildAction(t("timetable.enrol"), () => act("enrol", { lesson: lesson.id }), true));
  actions.append(buildAction(t("close"), () => liftSlip(book)));
  return actions;
}

function enrolmentLine(lesson) {
  if (lesson.own) return [build("p", "", t("timetable.own"))];
  if (lesson.enrolled) return [build("p", "", t("timetable.enrolled"))];
  return lesson.canEnrol ? [] : [build("p", "reason", lesson.reason || t("timetable.cannotEnrol"))];
}

function markSlots() {
  for (const slot of document.querySelectorAll(".slot")) slot.setAttribute("aria-current", String(slot.dataset.key === `slot-${openLesson}`));
}

function openPlanSlip(id) {
  const lesson = timetable.find((entry) => entry.id === id);
  if (!lesson) {
    if (openLesson === id) liftSlip(book);
    return;
  }
  const isRunning = lesson.status === "running";
  const side = dayIndex(lesson) % WEEK_DAYS < LEFT_DAYS ? "right" : "left";
  const facts = buildFacts([
    [t("teaching.fields.subject"), `${lesson.subjectName}, ${yearLabel(lesson)}`],
    [t("timetable.when"), isRunning ? `${formatSoon(lesson.start)}, ${t("timetable.runs")}` : formatSoon(lesson.start)],
    [t("teaching.fields.duration"), t("common.minutes", { minutes: lesson.durationMin })],
    [t("overview.roles.teacher"), lesson.teacher],
    [t("teaching.fields.room"), lesson.room],
    [t("teaching.fields.seats"), t("common.seats", { taken: lesson.taken, seats: lesson.seats })],
  ]);
  const state = build("div", "slip-state");
  state.append(...enrolmentLine(lesson));
  laySlip(book, side, `lesson-${id}`, [buildPageHead(lesson.title), facts, state, buildEnrolment(lesson)], () => {
    openLesson = 0;
    markSlots();
  });
  openLesson = id;
  markSlots();
}

function openWanted() {
  const lesson = timetable?.find((entry) => entry.id === wantedLesson);
  if (!lesson) return;
  wantedLesson = 0;
  week = Math.floor(dayIndex(lesson) / WEEK_DAYS);
  drawWeek();
  openPlanSlip(lesson.id);
}

function openInPlan(id) {
  wantedLesson = id;
  turnTo("timetable");
}

function takeTimetable(data) {
  const snapshot = JSON.stringify([data.lessons, overview?.character.year, dayStart(Date.now())]);
  timetableAt = Date.now();
  if (snapshot !== timetableSnapshot) {
    timetableSnapshot = snapshot;
    timetable = data.lessons;
    drawWeek();
    if (openLesson) openPlanSlip(openLesson);
  }
  openWanted();
  wantedLesson = 0;
}

byId("days-left").append(...dayColumns.slice(0, LEFT_DAYS).map(({ column }) => column));
byId("days-right").append(...dayColumns.slice(LEFT_DAYS).map(({ column }) => column));
byId("week-back").addEventListener("click", () => turnWeek(-1));
byId("week-forward").addEventListener("click", () => turnWeek(1));

onData.timetable = takeTimetable;
onEnter.timetable = () => {
  byId("plan-key")?.remove();
  byId("days-right").append(buildPlanKey());
  openWanted();
};
onRefresh.timetable = () => {
  if (Date.now() - timetableAt >= TIMETABLE_MS) request("timetable");
};
