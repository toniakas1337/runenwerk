// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ASK_MS = 3000;
const DATE = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" };
const DAY = { day: "numeric", month: "long" };
const EMBER = "--rw-ember-rgb";

function formatDate(time) {
  return new Intl.DateTimeFormat(textCode, DATE).format(time);
}

function formatDay(time) {
  return new Intl.DateTimeFormat(textCode, DAY).format(time);
}

function replay(el) {
  el.hidden = true;
  void el.offsetWidth;
  el.hidden = false;
}

function showBlank({ kind = "", title = "", text }) {
  const blank = byId("blank");
  byId("sheet").hidden = true;
  blank.dataset.kind = kind;
  byId("blank-title").textContent = title;
  byId("blank-text").textContent = text;
  if (blank.hidden || kind) replay(blank);
}

function showSheet({ kind, to, date = "", text = null, from }) {
  const sheet = byId("sheet");
  const isDraft = text === null;
  byId("blank").hidden = true;
  sheet.dataset.kind = kind;
  byId("sheet-to").textContent = to;
  byId("sheet-date").textContent = date;
  byId("sheet-from").textContent = from;
  byId("draft").hidden = !isDraft;
  byId("sheet-body").hidden = isDraft;
  byId("sheet-body").textContent = text ?? "";
  byId("sheet-body").scrollTop = 0;
}

function unrollSheet() {
  byId("sheet").classList.remove("sending");
  replay(byId("sheet"));
}

function buildAction(label, run, className = "button quiet") {
  const button = build("button", className, label);
  button.type = "button";
  button.addEventListener("click", () => run(button));
  return button;
}

function askTwice(label, run) {
  return buildAction(label, (button) => {
    if (button.dataset.asks) {
      run();
      return;
    }
    button.dataset.asks = "yes";
    button.textContent = t("actions.sure");
    setTimeout(() => {
      delete button.dataset.asks;
      button.textContent = label;
    }, ASK_MS);
  });
}

function setActions(...parts) {
  byId("actions").replaceChildren(...parts.filter(Boolean));
}

function buildEntry({ name, remark, mark, rune, className, isCurrent, choose }) {
  const entry = build("button", `entry ${className}`);
  const words = build("span", "entry-words");
  const line = build("span", "remark", remark);
  entry.type = "button";
  entry.setAttribute("aria-current", String(isCurrent));
  if (mark) line.append(" · ", build("em", "", mark));
  words.append(build("strong", "", name), line);
  entry.append(shape("svg", { class: "seal", viewBox: "-34 -34 68 68", "aria-hidden": "true" }, [buildSeal(rune)]), words);
  entry.addEventListener("click", choose);
  const item = build("li");
  item.append(entry);
  return item;
}

function buildNameRow(name, remark, action) {
  const row = build("li");
  row.append(build("span", "", name), build("i", "leader"));
  if (remark) row.append(build("span", "remark", remark));
  if (action) row.append(action);
  return row;
}
