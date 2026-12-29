// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WHOLE = /^\d{1,6}$/;

function count(amount) {
  return amount.toLocaleString(textCode);
}

function coins(amount) {
  return plural("coins", amount, { amount: count(amount) });
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function hideAll(ids, isHidden = true) {
  for (const id of ids) byId(id).hidden = isHidden;
}

function writeHead(id, title, ...remarks) {
  writePageHead(byId(id), title, ...remarks);
}

function buildEmpty(text) {
  return build("p", "page-empty", text);
}

function keepDigits(input) {
  const digits = input.value.replace(/\D/g, "");
  if (digits !== input.value) input.value = digits;
}

function forgive(form) {
  form.querySelector(".input-error").textContent = "";
  for (const field of form.querySelectorAll(".input.invalid")) field.classList.remove("invalid");
}

function complain(input, text) {
  forgive(input.form);
  input.form.querySelector(".input-error").textContent = text;
  input.closest(".input").classList.add("invalid");
  refuseOnBook(book);
  input.focus();
}

function readNumber(id, max, key) {
  const input = byId(id);
  const amount = WHOLE.test(input.value) ? Number(input.value) : 0;
  if (amount >= 1 && amount <= max) return amount;
  complain(input, t(`errors.${key}`, { max: count(max) }));
  return 0;
}

function takeStep(button) {
  const input = button.parentElement.querySelector("input");
  const wanted = (Number(input.value) || 0) + Number(button.dataset.step);
  input.value = String(Math.max(1, Math.min(Number(input.dataset.max), wanted)));
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

for (const button of document.querySelectorAll(".amount-step")) button.addEventListener("click", () => takeStep(button));
for (const input of document.querySelectorAll('.bill input[inputmode="numeric"]')) {
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", () => {
    keepDigits(input);
    forgive(input.form);
  });
}
