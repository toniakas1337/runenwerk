// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PRACTICE_STATES = ["none", "running", "completed", "failed"];

let runningSnapshot = "";

function distanceLabel(person) {
  if (!person.online) return t("lesson.offline");
  return person.near ? t("lesson.near") : t("lesson.away");
}

function standingLabel(person) {
  if (person.knows && person.practice !== "completed") return t("lesson.knows");
  return t(`lesson.practice.${PRACTICE_STATES.includes(person.practice) ? person.practice : "none"}`);
}

function buildGrades(person) {
  const grades = build("div", "choice-row");
  grades.setAttribute("role", "group");
  grades.setAttribute("aria-label", t("lesson.gradeFor", { name: person.name }));
  grades.append(...(teaching.grades ?? GRADES).map((grade) => {
    const button = buildAction(grade, () => act("lesson:grade", { characterId: person.characterId, grade }));
    button.title = gradeWord(grade);
    button.dataset.key = `grade-${person.characterId}-${grade}`;
    button.setAttribute("aria-pressed", String(person.grade === grade));
    return button;
  }));
  return grades;
}

function buildRelease(person) {
  const button = buildAction(t("lesson.release"), () => act("lesson:practice", { characterId: person.characterId }));
  button.dataset.key = `release-${person.characterId}`;
  button.disabled = !person.online || !person.near || person.knows || person.practice === "running";
  return button;
}

function buildParticipant(person, lesson) {
  const presence = plural(person.present ? "lesson.therePresent" : "lesson.there", person.minutes);
  const side = build("div", "participant-side");
  if (lesson.kind === "exam") side.append(buildGrades(person));
  else if (lesson.topic) side.append(build("span", "entry-value", standingLabel(person)), buildRelease(person));
  const row = buildLine({ name: person.name, remark: `${t("common.year", { year: person.year })}, ${distanceLabel(person)}, ${presence}` }, side);
  row.classList.add("participant");
  row.classList.toggle("near", person.near);
  row.prepend(build("i", "orb"));
  return row;
}

function hintFor(lesson) {
  if (lesson.kind === "exam") return t("lesson.hint.exam");
  return lesson.topic ? t("lesson.hint.practice") : t("lesson.hint.free");
}

function drawRunning() {
  const running = teaching?.running;
  const snapshot = JSON.stringify(running ?? null);
  if (!running || snapshot === runningSnapshot) return;
  const { lesson, sinceMin, participants } = running;
  const near = participants.filter((person) => person.near).length;
  const empty = build("li", "page-empty", t("lesson.empty"));
  runningSnapshot = snapshot;
  byId("run-sheet").replaceChildren(
    buildPageHead(lesson.title, `${lesson.subjectName}, ${yearLabel(lesson)}`),
    buildFacts([
      [t("teaching.fields.room"), lesson.room],
      [t("teaching.fields.duration"), `${t("common.minutes", { minutes: lesson.durationMin })}, ${plural("lesson.since", sinceMin)}`],
    ]),
    build("p", "", hintFor(lesson)),
  );
  byId("run-near").textContent = t("lesson.nearCount", { near, enrolled: participants.length });
  byId("run-key").hidden = lesson.kind !== "exam";
  byId("run-practice").hidden = lesson.kind === "exam" || !lesson.topic;
  refill(byId("participants"), participants.length ? participants.map((person) => buildParticipant(person, lesson)) : [empty]);
}

byId("run-practice").addEventListener("click", () => act("lesson:practice"));
byId("run-plan").addEventListener("click", showPlanning);
byId("run-end").addEventListener("click", () => {
  askOnSlip(book, { side: "left", title: t("lesson.endAsk"), text: teaching.running?.lesson.title ?? "", yes: t("lesson.end"), no: t("common.keep") }, () => act("lesson:end"));
});
