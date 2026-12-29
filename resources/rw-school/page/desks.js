// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const deskState = { studyDesk: null, examDesk: null };
const deskChoice = { studyDesk: "", examDesk: "" };

function drawSelection(box, entries, desk, draw, emptyText) {
  refill(box, entries.length ? entries.map((entry) => buildEntry({ ...entry, isCurrent: entry.id === deskChoice[desk] }, () => {
    deskChoice[desk] = entry.id;
    draw();
  })) : [build("p", "page-empty", emptyText)]);
}

function drawDeskSheet(box, { title, remark, intro, block, start, run, rune }) {
  const text = build("div", "chosen");
  const actions = build("div", "page-actions");
  const button = buildAction(start, run, true);
  button.dataset.key = "start";
  button.disabled = Boolean(block);
  text.append(build("p", "", intro));
  if (block) text.append(build("p", "reason", block));
  actions.append(button);
  refill(box, [buildPageHead(title, remark), text, actions, buildPageSigil(rune)]);
}

function studyBlock(state, choice) {
  if (!choice) return t("studyDesk.block.nothingLeft");
  if (!state.atDesk) return t("studyDesk.block.notAtDesk");
  if (state.learnedToday) return t("studyDesk.block.learnedToday");
  if (state.attempts >= state.attemptsPerDay) return t("studyDesk.block.noAttempts");
  return "";
}

function drawStudyDesk() {
  const state = deskState.studyDesk;
  if (!state) return;
  const choice = state.topics.find((topic) => topic.id === deskChoice.studyDesk) ?? state.topics[0] ?? null;
  deskChoice.studyDesk = choice?.id ?? "";
  byId("study-status").textContent = plural("studyDesk.attempts", state.attemptsPerDay, { used: state.attempts });
  drawSelection(byId("study-topics"), state.topics.map((topic) => ({ id: topic.id, name: topic.name, value: topic.subjectName })), "studyDesk", drawStudyDesk, t("studyDesk.nothingMissing"));
  drawDeskSheet(byId("study-sheet"), {
    title: choice?.name ?? t("sections.studyDesk"),
    remark: choice ? t("studyDesk.chosen", { subject: choice.subjectName, kind: kindWord(choice.kind) }) : "",
    intro: t("studyDesk.intro"),
    block: studyBlock(state, choice),
    start: t("studyDesk.start"),
    rune: runeOf("studyDesk"),
    run: () => act("selfStudy:start", { topic: deskChoice.studyDesk }),
  });
}

function examBlock(state, choice) {
  if (!choice) return t("examDesk.block.noSubject");
  if (!choice.open) return choice.reason || t("examDesk.block.closed");
  if (!state.atDesk) return t("examDesk.block.notAtDesk");
  return "";
}

function attemptsLabel(subject) {
  return plural("examDesk.attempts", subject.maxAttempts, { used: subject.attempts });
}

function drawExamDesk() {
  const state = deskState.examDesk;
  if (!state) return;
  const { subjects } = state;
  const choice = subjects.find((subject) => subject.id === deskChoice.examDesk) ?? subjects.find((subject) => subject.open) ?? subjects[0] ?? null;
  const hasGrades = subjects.some((subject) => subject.grade);
  deskChoice.examDesk = choice?.id ?? "";
  byId("exam-status").textContent = state.examWeek ? t("examDesk.week") : t("examDesk.weekStarts", { date: formatDate(state.examStart) });
  byId("exam-key").hidden = !hasGrades;
  drawSelection(byId("exam-subjects"), subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    remark: attemptsLabel(subject),
    strong: hasGrades ? subject.grade ?? "" : undefined,
  })), "examDesk", drawExamDesk, t("examDesk.noSubjects"));
  drawDeskSheet(byId("exam-sheet"), {
    title: choice?.name ?? t("sections.examDesk"),
    remark: choice ? t("examDesk.chosen", { grade: gradeLabel(choice.grade), attempts: attemptsLabel(choice) }) : "",
    intro: t("examDesk.intro"),
    block: examBlock(state, choice),
    start: t("examDesk.start"),
    rune: runeOf("examDesk"),
    run: () => act("exam:start", { subject: deskChoice.examDesk }),
  });
}

function takeDesk(desk, draw) {
  return (data) => {
    deskState[desk] = data;
    if (data.atDesk && !deskOpen[desk]) {
      deskOpen[desk] = true;
      arrangeBookmarks();
    }
    draw();
  };
}

walkByArrows(byId("study-topics"), ".entry");
walkByArrows(byId("exam-subjects"), ".entry");

onData.studyDesk = takeDesk("studyDesk", drawStudyDesk);
onData.examDesk = takeDesk("examDesk", drawExamDesk);
