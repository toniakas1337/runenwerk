// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const NEED_FULL = 100;
const NEEDS = ["hunger", "thirst"];

function canLife() {
  return Boolean(record.character) && (Boolean(record.needs && record.can.includes("needs")) || record.can.includes("knock-out"));
}

function canLessons() {
  return Boolean(record.school) && ["year", "topic", "teaching"].some((action) => record.can.includes(action));
}

function askNeed(need) {
  const number = record.number;
  ask({
    title: t(`life.${need}Title`, { name: recordName() }),
    button: t("life.set"),
    number: { label: t("life.value"), invalid: "life.range", preset: "", min: 0, max: NEED_FULL },
    run: ({ number: value }) => act("needs", { number, [need]: value }),
  });
}

function buildNeed(need) {
  const number = record.number;
  const full = buildQuietButton(t("life.full"), () => act("needs", { number, [need]: NEED_FULL }));
  const set = buildQuietButton(t("life.set"), () => askNeed(need));
  full.dataset.key = `${need}-full`;
  set.dataset.key = `${need}-set`;
  for (const button of [full, set]) button.setAttribute("aria-label", `${t(`life.${need}`)}: ${button.textContent}`);
  return buildLine({ name: t(`life.${need}`), remark: t("life.level", { value: Math.round(record.needs[need]) }) }, full, set);
}

function buildKnockOut() {
  const number = record.number;
  const text = t("life.knockOutText", { name: recordName() });
  const button = buildQuietButton(t("life.knockOut"), () => askLoss(t("life.knockOut"), t("life.knockOutTitle"), text, () => act("knock-out", { number })), true);
  button.dataset.key = "knock-out";
  button.hidden = record.dead;
  return [build("p", "life-state", t(record.dead ? "life.down" : "life.awake", { name: recordName() })), button];
}

function buildLife() {
  const needs = build("ul");
  if (record.needs && record.can.includes("needs")) needs.append(...NEEDS.map(buildNeed));
  return [needs, ...(record.can.includes("knock-out") ? buildKnockOut() : [])];
}

function buildToggle(key, label, isOn, run) {
  const toggle = buildSwitch(label);
  toggle.dataset.key = key;
  setSwitch(toggle, isOn);
  toggle.addEventListener("click", () => run(!isOn));
  return toggle;
}

function buildYears() {
  const number = record.number;
  const { year: current, years, isGraduated } = record.school;
  const row = build("div", "choice-row");
  row.append(...Array.from({ length: years }, (_, index) => {
    const year = index + 1;
    const button = buildQuietButton(t("lessons.yearName", { year }), () => act("year", { number, year }));
    button.dataset.key = `year-${year}`;
    button.setAttribute("aria-pressed", String(!isGraduated && year === current));
    return button;
  }));
  return [build("h3", "page-sub", t("lessons.year")), ...(isGraduated ? [build("p", "", t("lessons.graduated"))] : []), row];
}

function buildTopics() {
  const number = record.number;
  const { topics } = record.school;
  const years = [...new Set(topics.map(({ year }) => year))].sort((a, b) => a - b);
  return years.flatMap((year) => [
    build("h3", "page-sub", t("lessons.topics", { year })),
    ...topics.filter((topic) => topic.year === year).map(({ id, name, isLearned }) => buildToggle(`topic-${id}`, name, isLearned, (on) => act("topic", { number, topic: id, on }))),
  ]);
}

function buildTeaching() {
  const number = record.number;
  return [
    build("h3", "page-sub", t("lessons.teaching")),
    ...record.school.subjects.map(({ id, name, isTaught }) => buildToggle(`subject-${id}`, name, isTaught, (on) => act("teaching", { number, subject: id, on }))),
  ];
}

function buildLessons() {
  return [
    ...(record.can.includes("year") ? buildYears() : []),
    ...(record.can.includes("teaching") ? buildTeaching() : []),
    ...(record.can.includes("topic") ? buildTopics() : []),
  ];
}

function buildChief() {
  const number = record.number;
  const change = (on) => {
    const run = () => act("chief", { number, on });
    if (on) askOnSlip(book, { side: "left", title: t("chief.title"), text: t("chief.text", { name: recordName() }), yes: t("chief.confirm"), no: t("question.cancel") }, run);
    else run();
  };
  return buildToggle("chief", t("chief.name"), record.chief, change);
}
