// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHEET_ENDS = ["grade", "miss", "excuse", "remove"];

let leaf = null;

function workOfLeaf() {
  return view.desk.works.find(({ character }) => character === leaf.character) ?? leaf;
}

function openLeaf(sheet) {
  leaf = { ...sheet, mark: sheet.grade ?? "", note: sheet.remark };
  showLeafPages();
  goTo("works", "sheet");
}

function leaveLeaf() {
  leaf = null;
  showWorks();
  goTo("works");
}

function onLeaf(action, data = {}) {
  order(action, { task: leaf.task, character: leaf.character, ...data });
}

function askReason(action, { title, text, submit, isRisky }) {
  const field = { name: "reason", label: t("sheet.reason"), isLong: true, max: 200 };
  layForm(book, { side: "left", title, text, fields: [field], submit, cancel: t("sheet.cancel"), isRisky }, ({ reason }) => onLeaf(action, { reason }));
}

function askToRemove() {
  askReason("remove", { title: t("sheet.remove"), text: t("sheet.removeText"), submit: t("sheet.removeYes"), isRisky: true });
}

function askToMiss() {
  askOnSlip(book, { side: "left", title: t("sheet.missTitle"), text: t("sheet.missText"), yes: t("sheet.miss"), no: t("sheet.cancel") }, () => onLeaf("miss", { remark: leaf.note }));
}

function buildPaper() {
  const task = view.desk.tasks.find(({ id }) => id === leaf.task);
  const empty = t(leaf.status === "missed" ? "sheet.missed" : "sheet.noEssay");
  const remove = view.desk.isStaff && leaf.essay ? [buildSlipButton("button quiet risky", t("sheet.remove"), askToRemove)] : [];
  return [
    buildPageHead(leaf.name, task?.question || task?.chapterTitle),
    buildScroll(leaf.essay ? buildProse(leaf.essay) : build("p", "page-empty", empty)),
    buildActions(buildSlipButton("button quiet", t("back"), leaveLeaf), ...remove),
  ];
}

function buildGrades() {
  const row = build("div", "grades");
  row.setAttribute("role", "radiogroup");
  row.setAttribute("aria-label", t("sheet.grade"));
  row.append(...view.desk.grades.map((grade) => {
    const button = buildSlipButton("grade", grade, () => {
      leaf = { ...leaf, mark: grade };
      showVerdict();
    });
    button.dataset.key = `grade-${grade}`;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(leaf.mark === grade));
    return button;
  }));
  return row;
}

function buildRemarkField() {
  const { frame, input, el } = buildFormField({ name: "remark", label: t("sheet.remark"), value: leaf.note, max: view.rules.remarkMax, placeholder: t("sheet.remarkPlaceholder"), isLong: true });
  frame.id = "remark-frame";
  input.dataset.key = "remark";
  input.addEventListener("input", () => {
    leaf = { ...leaf, note: input.value };
  });
  return el;
}

function saveGrade() {
  if (leaf.mark) {
    onLeaf("grade", { grade: leaf.mark, remark: leaf.note });
    return;
  }
  refuseOnBook(book);
  showToast("error", t("sheet.pickGrade"));
}

function buildDetentionButton({ detention }) {
  if (detention) return buildSlipButton("button quiet", t("sheet.lift"), () => order("lift", { id: detention.id }));
  return buildSlipButton("button quiet", t("sheet.detain"), () => askReason("detain", { title: t("sheet.detain"), text: t("sheet.detainText", { name: leaf.name }), submit: t("sheet.detain") }));
}

function buildVerdict() {
  const work = workOfLeaf();
  const detention = work.detention ? [build("p", "note", t("sheet.detention", { reason: work.detention.reason }))] : [];
  if (work.status === "missed" || work.status === "excused") {
    const excuse = work.status === "missed" ? [buildSlipButton("button", t("sheet.excuse"), () => onLeaf("excuse"))] : [];
    return [buildPageHead(t(`sheet.${work.status}Title`), work.status === "missed" ? t("sheet.missedText") : ""), ...detention, buildActions(...excuse, buildDetentionButton(work))];
  }
  const answers = t("sheet.answers", { right: work.right, count: work.count });
  const suggested = work.status === "handed" && leaf.grade ? t("sheet.suggested", { grade: leaf.grade }) : "";
  return [
    buildPageHead(t("sheet.gradeTitle"), answers, suggested),
    buildGrades(),
    buildRemarkField(),
    ...detention,
    buildActions(buildSlipButton("button", t("sheet.save"), saveGrade)),
    buildActions(buildSlipButton("button quiet", t("sheet.miss"), askToMiss), buildDetentionButton(work)),
  ];
}

function showVerdict() {
  refill(byId("verdict"), buildVerdict());
}

function showLeafPages() {
  refill(byId("paper"), buildPaper());
  showVerdict();
}
