// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const book = byId("book");

let current = null;

function order(data) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function choose(id) {
  order({ action: "choose", id });
}

function day(ms) {
  return new Date(ms).toLocaleDateString(textCode, { day: "numeric", month: "long" });
}

function moment(ms) {
  return new Date(ms).toLocaleString(textCode, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

function titleOf(headline) {
  return headline.trim() || t("noHeadline");
}

function signedBy({ byline, author }) {
  return author ? t("byPenName", { byline, author }) : byline;
}

function fillList(id, rows, empty) {
  refill(byId(id), rows.length ? rows : [build("p", "page-empty", empty)]);
}

function buildCopy(text) {
  const copy = build("div", "copy");
  copy.append(...text.split(/\n+/).filter(Boolean).map((part) => build("p", "", part)));
  return copy;
}

function buildAction(className, key, run, isDisabled = false) {
  const button = buildSlipButton(className, t(key), run);
  button.dataset.key = key;
  button.disabled = isDisabled;
  return button;
}

function buildScroll(...parts) {
  const area = build("div", "page-scroll fills");
  area.append(...parts);
  return softenEdges(area);
}

function fillSheet(id, { title, remarks = [], parts = [], actions = [] }) {
  const sheet = byId(id);
  const key = `${title}|${remarks.join("|")}`;
  const isSame = sheet.dataset.shown === key;
  const scrolled = isSame ? sheet.querySelector(".page-scroll")?.scrollTop ?? 0 : 0;
  const head = buildPageHead(title, ...remarks);
  const area = buildScroll(...parts);
  const band = build("div", "page-band");
  const row = build("div", "page-actions");
  if (isSame) head.classList.add("still");
  row.append(...actions);
  band.append(row);
  sheet.dataset.shown = key;
  refill(sheet, [head, area, ...(actions.length ? [band] : [])]);
  area.scrollTop = scrolled;
}

function fillEmptySheet(id, text, rune) {
  const sheet = byId(id);
  sheet.dataset.shown = "";
  sheet.replaceChildren(build("p", "page-empty", text), buildPageSigil(rune));
}

function buildField(label, action, onSubmit, max) {
  const part = build("form", "short-form");
  const field = build("label", "input wide");
  const entry = build("input");
  const submit = build("button", "button", t(action));
  part.noValidate = true;
  Object.assign(entry, { autocomplete: "off", spellcheck: false, maxLength: max });
  field.append(build("span", "", t(label)), entry);
  part.append(field, submit);
  part.addEventListener("submit", (event) => {
    event.preventDefault();
    if (entry.value.trim()) onSubmit(entry.value.trim());
    else entry.focus();
  });
  return { part, entry };
}

function askReason({ side, title, text, label, yes, max }, run) {
  const form = build("form");
  const field = build("label", "input wide");
  const entry = build("textarea");
  const actions = build("div", "page-actions");
  const submit = build("button", "button", yes);
  form.noValidate = true;
  entry.maxLength = max;
  entry.spellcheck = false;
  field.append(build("span", "", label), entry);
  actions.append(submit, buildSlipButton("button quiet", t("back"), () => liftSlip(book)));
  form.append(buildPageHead(title), build("p", "", text), field, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (entry.value.trim()) run(entry.value.trim());
    else entry.focus();
  });
  laySlip(book, side, title, [form]);
  entry.focus({ preventScroll: true });
}
