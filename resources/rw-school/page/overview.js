// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TRACK_FROM = 12;
const TRACK_TO = 584;
const TRACK_Y = 22;
const WEEK_SIZE = 7;
const POINTER_SIZE = 13;
const TERMS = ["first", "second"];
const UPCOMING_LIMIT = 3;

let overviewSnapshot = "";
let chosenKind = "subject";
let chosenId = "";

function trackPoint(share) {
  return round(TRACK_FROM + (TRACK_TO - TRACK_FROM) * share);
}

function buildWeek(calendar, index, share) {
  const { start, end, examStart, weeks } = calendar;
  const middle = (index + 0.5) / weeks;
  const x = trackPoint(middle);
  const isExam = start + (end - start) * middle >= examStart;
  const className = `week${middle <= share ? " past" : ""}${isExam ? " exam" : ""}`;
  return shape("path", { class: className, d: `M${x} ${TRACK_Y - WEEK_SIZE}L${x + WEEK_SIZE} ${TRACK_Y}L${x} ${TRACK_Y + WEEK_SIZE}L${x - WEEK_SIZE} ${TRACK_Y}Z` });
}

function drawYearTrack(calendar) {
  const duration = calendar.end - calendar.start;
  const isRunning = calendar.schoolYear > 0 && duration > 0;
  const share = isRunning ? Math.max(0, Math.min(1, (Date.now() - calendar.start) / duration)) : 0;
  const weeks = Array.from({ length: Math.max(1, calendar.weeks) }, (_, index) => buildWeek(calendar, index, share));
  byId("year-track").replaceChildren(
    shape("path", { class: "way", d: `M${TRACK_FROM} ${TRACK_Y}H${TRACK_TO}` }),
    shape("path", { class: "walked", d: `M${TRACK_FROM} ${TRACK_Y}H${trackPoint(share)}` }),
    ...weeks,
    ...(isRunning ? [shape("path", { class: "pointer", d: glintPath(trackPoint(share), TRACK_Y, POINTER_SIZE) })] : []),
  );
}

function examNote(calendar, character) {
  if (character.graduated) return t("overview.exam.graduated");
  if (calendar.schoolYear < 1) return t("overview.exam.beforeFirstYear");
  if (calendar.examWeek) return t("overview.exam.week");
  const days = Math.max(1, Math.ceil((calendar.examStart - Date.now()) / DAY_MS));
  return plural("overview.exam.startsIn", days, { date: formatDate(calendar.examStart) });
}

function weekLine(calendar) {
  if (calendar.schoolYear > 0) return t("overview.week", { week: calendar.week, weeks: calendar.weeks, date: formatDate(calendar.end - 1) });
  return t("overview.firstYearStarts", { date: formatDate(calendar.start) });
}

function schoolYearLine(calendar) {
  if (calendar.schoolYear > 0) return t(`overview.schoolYear.${TERMS[calendar.term - 1] ?? "plain"}`, { schoolYear: calendar.schoolYear });
  return t("overview.beforeFirstYear");
}

function standingLine(character) {
  return character.graduated ? t("common.graduated") : t("common.year", { year: character.year });
}

function drawCalendar() {
  const { calendar, character } = overview;
  const note = byId("exam-note");
  byId("character-name").textContent = character.name;
  byId("character-standing").textContent = `${standingLine(character)} · ${schoolYearLine(calendar)}`;
  byId("school-week").textContent = weekLine(calendar);
  note.textContent = examNote(calendar, character);
  note.classList.toggle("lit", calendar.examWeek === true && !character.graduated);
  drawYearTrack(calendar);
}

function shareLabel(lesson) {
  if (lesson.own) return t("overview.youTeach");
  return lesson.enrolled ? lesson.room : t("overview.notEnrolled");
}

function buildUpcoming(lesson) {
  const isRunning = lesson.status === "running";
  const entry = buildEntry({
    id: `lesson-${lesson.id}`,
    lead: isRunning ? t("common.runningNow") : formatSoon(lesson.start),
    name: t("common.subjectTitle", { subject: lesson.subjectName, title: lesson.title }),
    value: shareLabel(lesson),
  }, () => openInPlan(lesson.id));
  entry.classList.toggle("running", isRunning);
  return entry;
}

function drawUpcoming() {
  const lessons = overview.upcoming.slice(0, UPCOMING_LIMIT);
  refill(byId("upcoming"), lessons.length ? lessons.map(buildUpcoming) : [build("p", "page-empty", t("overview.noUpcoming"))]);
}

function visitLabel(attended, required) {
  return required > 0 ? t("overview.visit", { attended, required }) : String(attended);
}

function isChosen(kind, id) {
  return chosenKind === kind && chosenId === id;
}

function choose(kind, id) {
  chosenKind = kind;
  chosenId = id;
  drawSubjects();
  drawReports();
  drawChosen();
  byId("chosen-body").scrollTop = 0;
}

function settleChoice() {
  const { reports, subjects } = overview;
  const isThere = chosenKind === "report" ? reports.some((report) => reportId(report) === chosenId) : subjects.some((subject) => subject.id === chosenId);
  if (isThere) return;
  chosenKind = "subject";
  chosenId = subjects[0]?.id ?? "";
}

function drawSubjects() {
  const { character, subjects } = overview;
  const hasGrades = subjects.some((subject) => subject.grade);
  byId("subjects-title").textContent = character.graduated ? t("overview.subjects") : t("overview.subjectsOfYear", { year: character.year });
  byId("overview-key").hidden = !hasGrades;
  refill(byId("subject-list"), subjects.length ? subjects.map((subject) => buildEntry({
    id: `subject-${subject.id}`,
    name: subject.name,
    value: t("overview.progress", { learned: subject.topics.filter((topic) => topic.learned).length, count: subject.topics.length }),
    strong: hasGrades ? subject.grade ?? "" : undefined,
    isCurrent: isChosen("subject", subject.id),
  }, () => choose("subject", subject.id))) : [build("p", "page-empty", t("overview.noSubjects"))]);
}

function buildSubjectSheet(subject) {
  const visits = build("ul");
  const topics = build("ul");
  const reports = reportLines(subject);
  const past = build("ul");
  const byState = [...subject.topics.filter((topic) => !topic.learned), ...subject.topics.filter((topic) => topic.learned)];
  visits.append(...subject.attended.map((attended, term) => buildSlimLine(t(`overview.visits.${TERMS[term]}`), visitLabel(attended, subject.required[term]))));
  topics.append(...byState.map((topic) => buildSlimLine(topic.name, topic.learned ? t("overview.learned") : t("overview.open"), topic.learned)));
  past.append(...reports);
  return {
    head: buildPageHead(subject.name, t(subject.compulsory ? "overview.compulsory" : "overview.elective", { grade: gradeLabel(subject.grade) })),
    body: [
      build("h3", "page-sub", t("overview.topics")),
      topics,
      build("h3", "page-sub", t("overview.lessons")),
      visits,
      ...(reports.length ? [build("h3", "page-sub", t("overview.reports")), past] : []),
    ],
  };
}

function drawChosen() {
  const report = chosenKind === "report" ? overview.reports.find((entry) => reportId(entry) === chosenId) : null;
  const subject = overview.subjects.find((entry) => entry.id === chosenId);
  const sheet = report ? buildReportSheet(report) : subject ? buildSubjectSheet(subject) : { head: "", body: [] };
  byId("chosen-head").replaceChildren(sheet.head);
  refill(byId("chosen-body"), sheet.body);
}

function roleLine() {
  const { character, roles } = overview;
  return [standingLine(character), roles.teacher ? t("overview.roles.teacher") : "", roles.staff ? t("overview.roles.staff") : ""].filter(Boolean).join(" · ");
}

function takeOverview(data, isOpening) {
  if (isOpening) {
    unseenReports = [];
    overviewSnapshot = "";
  }
  if (!data) return;
  const snapshot = JSON.stringify([data, dayStart(Date.now())]);
  const unseen = data.reports.filter((report) => !report.seen).map(reportId);
  unseenReports = [...new Set([...unseenReports, ...unseen])];
  if (snapshot === overviewSnapshot) return;
  overviewSnapshot = snapshot;
  overview = data;
  arrangeBookmarks();
  settleChoice();
  byId("role").textContent = roleLine();
  drawCalendar();
  drawUpcoming();
  drawSubjects();
  drawReports();
  drawChosen();
  if (section && !isVisible(section)) turnTo("overview", true);
}

walkByArrows(byId("index"), ".entry");
walkByArrows(byId("upcoming"), ".entry");

onData.overview = (data) => takeOverview(data, false);
