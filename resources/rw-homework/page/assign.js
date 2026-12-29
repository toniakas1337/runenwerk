// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BOOK_KINDS = ["textbook", "history", "reference", "story"];

let library = [];
let plan = null;

function textbookOf(subject, year) {
  return library.find((entry) => entry.kind === "textbook" && entry.subject === subject && entry.year === year) ?? null;
}

function change(next) {
  plan = { ...plan, ...next };
  showSet();
}

function chooseClass(subject, year) {
  change({ subject, class: year, book: textbookOf(subject, year)?.id ?? "", chapter: null });
}

function startPlan() {
  const { subjects, weeks } = view.desk;
  plan = { subject: subjects[0], class: 1, week: weeks[0]?.week ?? null, question: "", book: textbookOf(subjects[0], 1)?.id ?? "", chapter: null };
}

function buildPicks(label, choices, isPressed, run) {
  const box = build("div", "picks");
  const row = build("div", "choice-row");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  row.append(...choices.map(([value, text]) => {
    const button = buildSlipButton("button quiet", text, () => run(value));
    button.dataset.key = `pick-${label}-${value}`;
    button.setAttribute("aria-pressed", String(isPressed(value)));
    return button;
  }));
  box.append(build("p", "caption", label), row);
  return box;
}

function buildQuestionField() {
  const { el, frame, input } = buildFormField({ name: "question", label: t("set.question"), value: plan.question, max: view.rules.questionMax, placeholder: t("set.questionPlaceholder"), isLong: true });
  frame.id = "question-frame";
  input.dataset.key = "question";
  input.addEventListener("input", () => {
    plan = { ...plan, question: input.value };
  });
  return el;
}

function sendPlan() {
  const { subject, class: year, week, book: id, chapter, question } = plan;
  order("set", { subject, class: year, week, book: id, chapter, question });
}

function buildOrder() {
  const { subjects, classes, weeks } = view.desk;
  if (!weeks.length) return [buildPageHead(t("set.title"), t("set.noSchool")), buildPageSigil(1)];
  const submit = buildSlipButton("button", t("set.submit"), sendPlan);
  submit.disabled = !plan.book || plan.chapter === null;
  submit.dataset.key = "submit";
  return [
    buildPageHead(t("set.title")),
    buildScroll(
      buildPicks(t("set.subject"), subjects.map((id) => [id, subjectName(id)]), (id) => id === plan.subject, (id) => chooseClass(id, plan.class)),
      buildPicks(t("set.class"), classes.map((year) => [year, String(year)]), (year) => year === plan.class, (year) => chooseClass(plan.subject, year)),
      buildPicks(t("set.due"), weeks.map(({ week, endsAt }) => [week, dueDay(endsAt)]), (week) => week === plan.week, (week) => change({ week })),
      buildQuestionField(),
      build("p", "remark", t("set.questionHint")),
    ),
    buildActions(submit),
  ];
}

function buildBookEntry({ id, title, subject, year }) {
  return buildEntry({ id: `book-${id}`, name: title, remark: subject ? t("subjectAndClass", { subject: subjectName(subject), year }) : "" }, () => change({ book: id, chapter: null }));
}

function buildShelf() {
  const isFitting = ({ kind, subject }) => kind !== "textbook" || subject === plan.subject;
  const groups = BOOK_KINDS.map((kind) => [kind, library.filter((entry) => entry.kind === kind && isFitting(entry))]).filter(([, books]) => books.length > 0);
  if (!groups.length) return [buildPageHead(t("set.books"), t("set.noBooks")), buildPageSigil(2)];
  return [
    buildPageHead(t("set.books"), t("set.booksRemark")),
    walkByArrows(buildScroll(...groups.flatMap(([kind, books]) => [build("h3", "page-sub", t(`set.kinds.${kind}`)), ...books.map(buildBookEntry)])), ".entry"),
  ];
}

function buildChapters({ title, chapters }) {
  const entries = chapters.map((chapter, index) => {
    const entry = buildEntry({ id: `chapter-${index}`, front: index + 1, name: chapter.title, isCurrent: index === plan.chapter }, () => change({ chapter: index }));
    entry.disabled = !chapter.isUsable;
    return entry;
  });
  return [
    buildPageHead(title, t("set.chapters")),
    walkByArrows(buildScroll(...entries), ".entry"),
    buildActions(buildSlipButton("button quiet", t("set.otherBook"), () => change({ book: "", chapter: null }))),
  ];
}

function keepScroll(box, children) {
  const scrolled = box.querySelector(".page-scroll")?.scrollTop ?? 0;
  refill(box, children);
  const area = box.querySelector(".page-scroll");
  if (area) area.scrollTop = scrolled;
}

function showSet() {
  if (!plan) startPlan();
  const chosen = library.find(({ id }) => id === plan.book);
  keepScroll(byId("order"), buildOrder());
  if (!view.desk.weeks.length) refill(byId("source"), []);
  else keepScroll(byId("source"), chosen ? buildChapters(chosen) : buildShelf());
}
