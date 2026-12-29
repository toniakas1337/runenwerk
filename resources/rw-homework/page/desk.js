// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WORK_TEXTS = { open: "works.open", handed: "works.waits", graded: "works.graded", missed: "works.missed", excused: "works.excused" };

function taskRemark({ counts, isRunning, dueAt }) {
  if (counts.handed) return plural("works.toGrade", counts.handed);
  return isRunning ? t("until", { date: dueDay(dueAt) }) : t("works.over");
}

function buildSetTask(task) {
  const { counts } = task;
  const all = counts.open + counts.handed + counts.graded + counts.missed;
  const lead = t("subjectAndClass", { subject: subjectName(task.subject), year: task.class });
  return buildEntry({ id: `set-${task.id}`, lead, name: task.chapterTitle, remark: taskRemark(task), value: all ? t("works.handed", { handed: counts.handed + counts.graded, all }) : "", isCurrent: task.id === view.desk.look, isUnseen: counts.handed > 0 }, () =>
    order("look", { task: task.id }),
  );
}

function buildWork(work) {
  const remark = [t(WORK_TEXTS[work.status]), work.detention ? t("works.detention") : ""].filter(Boolean).join(", ");
  const mark = work.status === "graded" ? { strong: work.grade } : {};
  const entry = buildEntry({ id: `work-${work.character}`, name: work.name, remark, ...mark, isUnseen: work.status === "handed" }, () => order("leaf", { task: view.desk.look, character: work.character }));
  entry.disabled = work.status === "open";
  return entry;
}

function askToWithdraw(task) {
  askOnSlip(book, { side: "right", title: t("works.withdrawTitle"), text: t("works.withdrawText"), yes: t("works.withdraw"), no: t("works.keep") }, () => order("withdraw", { task: task.id }));
}

function buildPapers(task) {
  const { works } = view.desk;
  const canWithdraw = task.isRunning && works.every(({ status }) => status === "open");
  const list = walkByArrows(buildScroll(...(works.length ? works.map(buildWork) : [build("p", "page-empty", t("works.nobody"))])), ".entry");
  return [
    buildPageHead(task.chapterTitle, placeOf(task), task.question ? t("works.question", { question: task.question }) : ""),
    list,
    ...(canWithdraw ? [buildActions(buildSlipButton("button quiet risky", t("works.withdraw"), () => askToWithdraw(task)))] : []),
  ];
}

function worksRemark(tasks) {
  if (!tasks.length) return t("works.none");
  return tasks.some(({ counts }) => counts.handed > 0) ? t("works.remark") : "";
}

function showWorks() {
  const { tasks, look } = view.desk;
  const task = tasks.find(({ id }) => id === look);
  writePageHead(byId("works-head"), t("works.title"), worksRemark(tasks));
  refill(byId("works-list"), tasks.map(buildSetTask));
  refill(byId("papers"), task ? buildPapers(task) : [buildPageSigil(9)]);
}

walkByArrows(byId("works-list"), ".entry");
