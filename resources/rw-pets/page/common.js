// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const NAME_SHAPE = /^\p{Script=Latin}+(?:[ '’-]\p{Script=Latin}+)*$/u;

const book = byId("book");

let nextTry = null;

function order(data) {
  if (isBookBusy(book)) {
    if (data.action === "try") nextTry = data;
    return;
  }
  setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function dropOrders() {
  setBookBusy(book, false);
  nextTry = null;
}

function takeNext() {
  const next = nextTry;
  dropOrders();
  if (next) order(next);
}

function coins(amount) {
  return plural("coins", amount, { amount: amount.toLocaleString(textCode) });
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function readName(text, { min, max }) {
  const name = text.trim().replace(/\s+/g, " ");
  const { length } = [...name];
  if (length < min || length > max) return { error: t("errors.nameLength", { min, max }) };
  return NAME_SHAPE.test(name) ? { name } : { error: t("errors.nameLetters") };
}

function buildField(label, action, onSubmit) {
  const part = build("form", "name-form");
  const field = build("label", "input wide");
  const caption = build("span", "", t(label));
  const entry = build("input");
  const flaw = build("p", "input-error");
  const actions = build("div", "page-actions");
  const submit = build("button", "button", t(action));

  function complain(text) {
    flaw.textContent = text;
    field.classList.toggle("invalid", Boolean(text));
    if (!text) return;
    refuseOnBook(book);
    entry.focus();
  }

  function set(value) {
    entry.value = value;
    complain("");
  }

  part.noValidate = true;
  caption.dataset.t = label;
  submit.dataset.t = action;
  Object.assign(entry, { autocomplete: "off", spellcheck: false });
  flaw.setAttribute("role", "alert");
  field.append(caption, entry);
  actions.append(submit);
  part.append(field, flaw, actions);
  entry.addEventListener("input", () => complain(""));
  part.addEventListener("submit", (event) => {
    event.preventDefault();
    onSubmit(entry.value);
  });
  return { part, entry, set, complain };
}

function fillList(id, rows, empty, rune) {
  const blank = [build("p", "page-empty", empty), ...(rune === undefined ? [] : [buildPageSigil(rune)])];
  refill(byId(id), rows.length ? rows : blank);
}
