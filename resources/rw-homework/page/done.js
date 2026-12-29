// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DONE_TEXTS = { handed: "done.waits", missed: "done.missed", excused: "done.excused" };
const DONE_NOTES = { handed: "done.waitsText", missed: "done.missedText", excused: "done.excusedText" };

let chosenRecord = 0;

function buildRecordEntry(entry) {
  const mark = entry.grade ? { strong: entry.grade } : { value: t(DONE_TEXTS[entry.status]) };
  return buildEntry({ id: `done-${entry.id}`, lead: subjectName(entry.subject), name: entry.chapterTitle, ...mark, isCurrent: entry.id === chosenRecord, isUnseen: !entry.isSeen }, () => {
    chosenRecord = entry.id;
    showDone();
  });
}

function recordFacts({ grade, right, count, handedAt, gradedBy, points }) {
  return [
    grade && [t("done.grade"), grade],
    count > 0 && [t("done.questions"), t("open.best", { right, count })],
    handedAt > 0 && [t("done.handedAt"), dayOf(handedAt)],
    gradedBy && [t("done.gradedBy"), gradedBy],
    points > 0 && [t("done.points"), String(points)],
  ].filter(Boolean);
}

function buildRecord(entry) {
  const note = DONE_NOTES[entry.status];
  const remark = entry.remark ? [build("h3", "page-sub", t("done.teacherSays")), build("p", "asked", entry.remark)] : [];
  const essay = entry.essay && entry.status !== "missed" ? [build("h3", "page-sub", t("done.essay")), build("p", "asked", entry.question), buildProse(entry.essay)] : [];
  return [
    buildPageHead(entry.chapterTitle, placeOf(entry)),
    ...(note ? [build("p", "note", t(note))] : []),
    buildFacts(recordFacts(entry)),
    buildScroll(...remark, ...essay),
  ];
}

function showDone() {
  const entries = view.own.done;
  const current = entries.find(({ id }) => id === chosenRecord) ?? entries[0];
  chosenRecord = current?.id ?? 0;
  writePageHead(byId("done-head"), t("done.title"), t(entries.length ? "done.remark" : "done.none"));
  refill(byId("done-list"), entries.map(buildRecordEntry));
  refill(byId("record"), current ? buildRecord(current) : [buildPageSigil(4)]);
}

walkByArrows(byId("done-list"), ".entry");
