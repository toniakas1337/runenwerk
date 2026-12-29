// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DAY_WORDS = ["today", "yesterday"];
const NAME_SHAPE = /^[\p{L}\p{N}][\p{L}\p{N} '’.,&-]*$/u;

const book = byId("book");

let signs = {};
let limits = {};
let current = null;
let sent = "";

function order(data) {
  if (isBookBusy(book)) return;
  sent = data.action;
  setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function orderOwn(action, data = {}) {
  order({ action, society: current.society.id, ...data });
}

function daysAgo(days) {
  return DAY_WORDS[days] ? t(`days.${DAY_WORDS[days]}`) : plural("days.ago", days);
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function showIf(id, isShown) {
  byId(id).hidden = !isShown;
}

function fill(id, rows, empty) {
  const box = byId(id);
  const blank = build(box.tagName === "UL" ? "li" : "p", "page-empty", empty);
  refill(box, rows.length ? rows : [blank]);
}

function tidyText(text) {
  return text.trim().replace(/\s+/g, " ");
}

function forgive(form) {
  form.querySelector(".input-error").textContent = "";
  for (const field of form.querySelectorAll(".input.invalid")) field.classList.remove("invalid");
}

function complain(form, text, input) {
  forgive(form);
  form.querySelector(".input-error").textContent = text;
  refuseOnBook(book);
  if (!input) return;
  input.closest(".input").classList.add("invalid");
  input.focus();
}

function readText(input, what) {
  const [min, max] = limits[what];
  const text = tidyText(input.value);
  const { length } = [...text];
  if (length >= min && length <= max) return text;
  complain(input.form, t(`errors.${what}`, { min, max }), input);
  return null;
}

function readSocietyName(input) {
  const name = readText(input, "name");
  if (name === null || NAME_SHAPE.test(name)) return name;
  complain(input.form, t("errors.nameLetters"), input);
  return null;
}

function buildCrest(sign, isFramed) {
  const lines = (signs[sign] ?? []).map((line) => shape("polyline", { class: "drawn", points: line.map((point) => point.join(",")).join(" ") }));
  const box = isFramed ? "-110 -110 220 220" : "-56 -56 112 112";
  const frame = isFramed ? [rim(98), runeWreath(66, 16, 0.6)] : [];
  return shape("svg", { class: "crest", viewBox: box, "aria-hidden": "true" }, [...frame, ...lines]);
}

function buildAction(className, key, run) {
  const button = build("button", className, t(key));
  button.type = "button";
  button.dataset.key = key;
  button.addEventListener("click", run);
  return button;
}

function buildNotice(notice, onRemove) {
  const row = build("li", "notice");
  const head = build("p", "notice-head");
  head.append(build("strong", "", notice.author), build("span", "", daysAgo(notice.days)));
  if (onRemove) head.append(buildAction("button quiet", "notices.remove", onRemove));
  row.append(head, build("p", "notice-text", notice.text));
  return row;
}

function buildChoice(box, options, chosen, isLocked, onChoose) {
  refill(byId(box), options.map(({ id, name }) => {
    const level = buildLevel(name, "");
    level.dataset.key = `${box}-${id}`;
    level.setAttribute("aria-checked", String(id === chosen));
    level.disabled = isLocked;
    level.addEventListener("click", () => (id === chosen ? undefined : onChoose(id)));
    return level;
  }));
}

for (const form of document.querySelectorAll("form")) form.addEventListener("input", () => forgive(form));
