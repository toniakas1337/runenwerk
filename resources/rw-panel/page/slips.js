// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REASON_MIN = 5;
const REASON_MAX = 200;

let openQuestion = null;
let sentQuestion = null;

function buildSlipField(tag, className, label, preset) {
  const frame = build("label", `input ${className}`);
  const field = build(tag);
  field.autocomplete = "off";
  field.value = preset ?? "";
  frame.append(build("span", "", label), field);
  return { frame, field };
}

function buildNumberField({ label, preset, choices = [] }) {
  const { frame, field } = buildSlipField("input", "large short", label, preset);
  const row = build("div", "choice-row");
  const mark = () => {
    for (const button of row.children) button.setAttribute("aria-pressed", String(field.value.trim() === button.dataset.value));
  };
  row.append(...choices.map(([value, text]) => {
    const button = buildQuietButton(text, () => {
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    button.dataset.value = value;
    return button;
  }));
  field.type = "text";
  field.inputMode = "numeric";
  field.maxLength = 6;
  field.addEventListener("input", mark);
  mark();
  return { parts: choices.length ? [row, frame] : [frame], field };
}

function buildReasonField({ reason, reasonPreset }) {
  const { frame, field } = buildSlipField("textarea", "wide", reason, reasonPreset);
  field.maxLength = REASON_MAX;
  submitOnEnter(field);
  return { parts: [frame], field };
}

function findMistake(question, number, reason) {
  const range = question.number;
  if (range && (number === null || number < range.min || number > range.max)) return { text: t(range.invalid, { min: range.min, max: range.max }), isNumber: true };
  if (question.reason && reason.length < REASON_MIN) return { text: t("reason.short", { min: REASON_MIN }), isNumber: false };
  return null;
}

function ask(question) {
  const form = build("form", "question");
  const number = question.number ? buildNumberField(question.number) : null;
  const reason = question.reason ? buildReasonField(question) : null;
  const error = build("p", "input-error");
  const actions = build("div", "page-actions");
  error.setAttribute("role", "alert");
  actions.append(build("button", question.isRisky ? "button warning" : "button", question.button), buildQuietButton(t("question.cancel"), () => liftSlip(book)));
  form.noValidate = true;
  form.append(buildPageHead(question.title), ...(number?.parts ?? []), ...(reason?.parts ?? []), error, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const answer = { number: number ? readNumber(number.field) : 0, reason: reason ? readText(reason.field) : "" };
    const mistake = findMistake(question, answer.number, answer.reason);
    error.textContent = mistake?.text ?? "";
    if (mistake) {
      const field = mistake.isNumber ? number.field : reason.field;
      field.closest(".input").classList.add("invalid");
      field.focus();
    } else if (question.run(answer)) sentQuestion = question;
  });
  laySlip(book, question.side ?? "left", question.title, [form], () => {
    openQuestion = null;
  });
  openQuestion = question;
  (number && (!reason || !number.field.value) ? number.field : reason.field).focus({ preventScroll: true });
}

function closeAnswered() {
  if (openQuestion && openQuestion === sentQuestion) liftSlip(book);
  sentQuestion = null;
}
