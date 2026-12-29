// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WEEK_DAYS = 7;
const REASON_MIN = 3;
const REASON_MAX = 120;
const TITLE_MIN = 2;
const TITLE_MAX = 40;

const book = byId("book");

function order(data) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function count(amount) {
  return amount.toLocaleString(textCode);
}

function coins(amount) {
  return plural("coins", amount, { amount: count(amount) });
}

function rentText(rent, days = WEEK_DAYS) {
  return days === WEEK_DAYS ? t("rent.week", { coins: coins(rent) }) : t("rent.days", { coins: coins(rent), days: count(days) });
}

function daysText(days) {
  return plural("days", days, { days: count(days) });
}

function wayText(metres) {
  return metres === null ? t("free.otherArea") : plural("metres", metres, { metres: count(metres) });
}

function fill(id, ...children) {
  return refill(byId(id), children);
}

function writeHead(id, title, ...remarks) {
  writePageHead(byId(id), title, ...remarks);
}

function buildEmpty(text) {
  return build("p", "page-empty", text);
}

function buildDeed(id, text, run, className = "button quiet") {
  const button = buildSlipButton(className, text, run);
  button.dataset.key = id;
  return button;
}

function buildRisk(id, text, run) {
  return buildDeed(id, text, run, "button quiet risky");
}

function pickFrom(rows, id) {
  return rows.find((row) => row.id === id) ?? rows[0] ?? null;
}

function checkReason({ reason }) {
  return reason.length < REASON_MIN ? { name: "reason", text: t("reason.short") } : null;
}

function askReason({ side = "left", title, text, submit, isRisky }, run) {
  const reason = { name: "reason", label: t("reason.label"), max: REASON_MAX };
  layForm(book, { side, title, text, fields: [reason], submit, cancel: t("cancel"), isRisky, check: checkReason }, run);
}

function setUpDeal(id, { submit, all, run, isNamed = true }) {
  const box = byId(id);
  let row = null;
  let field = null;

  function send(amount) {
    if (row && amount) run(row, amount);
  }

  function show(next) {
    const isSame = next !== null && next.id === row?.id;
    row = next;
    box.hidden = !next;
    if (!next) return;
    if (isSame) field.setMax(next.amount);
    else field = buildAmount({ max: next.amount, label: t("amount.label"), less: t("amount.less"), more: t("amount.more") });
    const line = build("div", "deal-line");
    line.append(field.el, build("button", "button", t(submit)));
    if (next.amount > 1) line.append(buildDeed(`${id}-all`, t(all, { amount: count(next.amount) }), () => send(row.amount)));
    refill(box, isNamed ? [build("p", "entry-name", next.name), line] : [line]);
  }

  box.addEventListener("submit", (event) => {
    event.preventDefault();
    send(field.read());
  });
  return { show };
}
