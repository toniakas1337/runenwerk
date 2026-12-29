// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHEETS = {
  history: { isAvailable: () => true, build: buildHistory },
  school: { isAvailable: canSchool, build: buildSchool },
  lessons: { isAvailable: canLessons, build: buildLessons },
  life: { isAvailable: canLife, build: buildLife },
  job: { isAvailable: canJob, build: buildJobs },
  money: { isAvailable: canMoney, build: buildMoney },
};
const PURSES = [
  { where: "pouch", value: "cash" },
  { where: "account", value: "balance" },
];

function canSchool() {
  return Boolean(record.character) && ["house", "prefect", "chief"].some((action) => record.can.includes(action));
}

function canJob() {
  return record.can.includes("job") && Boolean(record.character) && state.jobs.length > 0;
}

function hasPurse() {
  return record.can.includes("money") && record.cash !== undefined;
}

function canMoney() {
  return hasPurse() || (record.can.includes("item") && Boolean(record.character));
}

function askLoss(yes, title, text, run) {
  askOnSlip(book, { side: "left", title, text, yes, no: t("question.cancel") }, run);
}

function buildHouseChoice() {
  const number = record.number;
  const choice = build("div", "house-choice");
  choice.append(...HOUSES.map((house) => {
    const button = build("button", "house-button");
    button.type = "button";
    button.dataset.house = house;
    button.dataset.key = `house-${house}`;
    button.setAttribute("aria-pressed", String(record.house === house));
    button.append(buildCrest(house), build("span", "", houseName(house)));
    button.addEventListener("click", () => act("house", { number, house }));
    return button;
  }));
  return choice;
}

function buildClearHouse() {
  const number = record.number;
  const text = t("school.clearText", { name: recordName(), house: houseName(record.house) });
  const button = buildQuietButton(t("school.clearHouse"), () => askLoss(t("school.clearHouse"), t("school.clearTitle"), text, () => act("house", { number, house: "" })), true);
  button.dataset.key = "house-none";
  return button;
}

function buildPrefect() {
  const number = record.number;
  const on = !record.prefect;
  const toggle = buildSwitch(t("school.prefect"));
  toggle.dataset.key = "prefect";
  setSwitch(toggle, record.prefect);
  toggle.addEventListener("click", () => act("prefect", { number, on }));
  return toggle;
}

function buildSchool() {
  return [
    ...(record.can.includes("house") ? [buildHouseChoice()] : []),
    ...(record.can.includes("house") && record.house ? [buildClearHouse()] : []),
    ...(record.can.includes("prefect") ? [buildPrefect()] : []),
    ...(record.can.includes("chief") && record.chief !== null ? [buildChief()] : []),
  ];
}

function buildJob(job) {
  const number = record.number;
  const position = record.positions.find((entry) => entry.id === job.id);
  const row = build("li", "job");
  const head = build("div", "job-head");
  const grades = build("div", "choice-row");
  head.append(build("span", "entry-name", job.name));
  if (position) {
    const text = t("jobs.removeText", { name: recordName(), job: job.name });
    const remove = buildQuietButton(t("jobs.remove"), () => askLoss(t("jobs.remove"), t("jobs.removeTitle"), text, () => act("job", { number, job: job.id, grade: null })), true);
    remove.dataset.key = `job-${job.id}-none`;
    head.append(remove);
  }
  grades.append(...job.grades.map((rank) => {
    const button = buildQuietButton(rank.name, () => act("job", { number, job: job.id, grade: rank.grade }));
    button.dataset.key = `job-${job.id}-${rank.grade}`;
    button.setAttribute("aria-pressed", String(position?.grade === rank.grade));
    return button;
  }));
  row.setAttribute("aria-current", String(Boolean(position)));
  row.append(head, grades);
  return row;
}

function buildJobs() {
  const jobs = build("ul");
  jobs.append(...state.jobs.map(buildJob));
  return [jobs];
}

function askMoney(where, sign) {
  const number = record.number;
  const way = sign > 0 ? "give" : "take";
  ask({
    title: t(`money.${where}.${way}Title`, { name: recordName() }),
    button: t(`money.${way}`),
    number: { label: t("money.galleons"), invalid: "money.range", preset: "", min: 1, max: state.limits.money },
    reason: t("money.reason"),
    isRisky: sign < 0,
    run: ({ number: galleons, reason }) => act("money", { number, where, amount: sign * galleons, reason }),
  });
}

function buildMoneyButton(where, sign) {
  const way = sign > 0 ? "give" : "take";
  const button = buildQuietButton(t(`money.${way}`), () => askMoney(where, sign), sign < 0);
  button.dataset.key = `money-${where}-${way}`;
  button.setAttribute("aria-label", t(`money.${where}.${way}`));
  return button;
}

function buildPurses() {
  const purses = build("ul", "purses");
  purses.append(...PURSES.map(({ where, value }) => buildLine(
    { name: t(`money.${where}.name`), strong: record[value].toLocaleString(textCode) },
    buildMoneyButton(where, 1),
    buildMoneyButton(where, -1),
  )));
  return purses;
}

function buildMoney() {
  return [...(hasPurse() ? [buildPurses()] : []), ...(record.can.includes("item") ? buildItemPart() : [])];
}

function buildLedger(rows, className) {
  const ledger = build("div", `ledger ${className}`);
  ledger.setAttribute("role", "table");
  ledger.append(...rows);
  return ledger;
}

function buildHistory() {
  const warnings = record.warnings.map((entry) => buildLedgerRow([build("time", "", formatTime(entry.at)), build("span", "", entry.reason)]));
  const past = [
    build("h3", "page-sub", t("history.warnings")),
    warnings.length ? buildLedger(warnings, "warnings") : build("p", "page-empty", t("history.noWarnings")),
  ];
  if (record.log) {
    past.push(build("h3", "page-sub", t("history.log")), record.log.length ? buildLedger(record.log.map((entry) => buildLogLine(entry, false)), "own") : build("p", "page-empty", t("history.noLog")));
  }
  if (record.account) past.push(build("p", "account", t("file.account", { account: record.account })));
  return past;
}
