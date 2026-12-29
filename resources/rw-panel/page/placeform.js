// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function buildPlaceText({ label, hint, value, max }) {
  const { frame, field } = buildSlipField("input", "wide", label, value);
  const parts = hint ? [frame, build("p", "remark place-hint", hint)] : [frame];
  field.type = "text";
  field.maxLength = max;
  field.spellcheck = false;
  return { parts, field, read: () => readText(field), findMistake: () => (readText(field) ? "" : t("places.empties")) };
}

function buildPlaceNumber({ label, value, min, max }) {
  const { frame, field } = buildSlipField("input", "short", label, value);
  const isOutside = (number) => number === null || number < min || number > max;
  field.type = "text";
  field.inputMode = "numeric";
  field.maxLength = String(max).length;
  return { parts: [frame], field, read: () => readNumber(field), findMistake: () => (isOutside(readNumber(field)) ? t("places.badNumber", { min, max }) : "") };
}

function buildPlaceChoice({ id, label, value, options }, onChange) {
  const row = build("div", "choice-row page-scroll place-choice");
  let chosen = value;
  const mark = () => {
    for (const button of row.children) button.setAttribute("aria-pressed", String(button.dataset.value === chosen));
  };
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  row.append(...options.map((option) => {
    const button = buildQuietButton(option.name, () => {
      chosen = option.id;
      mark();
      onChange();
    });
    button.dataset.value = option.id;
    button.dataset.key = `${id}-${option.id}`;
    return button;
  }));
  mark();
  return { parts: [build("p", "place-label", label), softenEdges(row)], read: () => chosen, findMistake: () => "" };
}

function buildPlaceSwitch({ label, value }) {
  const toggle = buildSwitch(label);
  let isOn = value === true;
  setSwitch(toggle, isOn);
  toggle.addEventListener("click", () => {
    isOn = !isOn;
    setSwitch(toggle, isOn);
  });
  return { parts: [toggle], read: () => isOn, findMistake: () => "" };
}

const PLACE_FIELDS = { text: buildPlaceText, slug: buildPlaceText, number: buildPlaceNumber, choice: buildPlaceChoice, switch: buildPlaceSwitch };

function openPlaceForm(kind) {
  const form = build("form", "question place-form");
  const error = build("p", "input-error");
  const actions = build("div", "page-actions");
  const title = t("places.formTitle", { kind: kind.name });
  const inputs = new Map();
  const isAsked = ({ only }) => !only || inputs.get(only.field).read() === only.value;
  const showAsked = () => {
    for (const field of kind.fields) for (const part of inputs.get(field.id).parts) part.hidden = !isAsked(field);
    error.textContent = "";
  };

  for (const field of kind.fields) inputs.set(field.id, PLACE_FIELDS[field.kind](field, showAsked));
  showAsked();
  error.setAttribute("role", "alert");
  actions.append(build("button", "button", t("places.set")), buildQuietButton(t("question.cancel"), () => liftSlip(book)));
  form.noValidate = true;
  form.append(buildPageHead(title, t("places.setHere")), ...[...inputs.values()].flatMap(({ parts }) => parts), error, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const asked = kind.fields.filter(isAsked);
    const wrong = asked.find(({ id }) => inputs.get(id).findMistake());
    error.textContent = wrong ? inputs.get(wrong.id).findMistake() : "";
    if (!wrong) {
      act("place-set", { key: kind.key, values: Object.fromEntries(asked.map(({ id }) => [id, inputs.get(id).read()])) });
      return;
    }
    const { field } = inputs.get(wrong.id);
    field.closest(".input").classList.add("invalid");
    field.focus();
  });
  laySlip(book, "left", title, [form]);
  (form.querySelector("input") ?? form.querySelector("button")).focus({ preventScroll: true });
}
