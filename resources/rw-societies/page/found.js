// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let chosenSign = "";
let chosenFounders = [];

function pickSign(id) {
  chosenSign = id;
  forgive(byId("found-form"));
  showFounding(current);
}

function pickFounder(id, needed) {
  const others = chosenFounders.filter((entry) => entry !== id);
  chosenFounders = others.length < chosenFounders.length ? others : [...others, id].slice(-needed);
  showFounding(current);
}

function buildSignPick(id, isLocked) {
  const pick = build("button", "sign-pick");
  pick.type = "button";
  pick.dataset.key = `sign-${id}`;
  pick.disabled = isLocked;
  pick.setAttribute("role", "radio");
  pick.setAttribute("aria-checked", String(id === chosenSign));
  pick.append(buildCrest(id, false), build("span", "", t(`signs.${id}`)));
  pick.addEventListener("click", () => pickSign(id));
  return pick;
}

function buildFounder({ id, name }, needed) {
  const toggle = buildSwitch(name);
  const state = toggle.querySelector("em");
  const isChosen = chosenFounders.includes(id);
  toggle.dataset.key = `founder-${id}`;
  toggle.setAttribute("aria-checked", String(isChosen));
  state.textContent = isChosen ? t("found.joins") : "";
  toggle.addEventListener("click", () => pickFounder(id, needed));
  return toggle;
}

function describeFee({ fee, cash, takesAccount }) {
  if (fee === 0) return t("found.free");
  const note = cash >= fee ? "" : t(takesAccount ? "found.fromAccount" : "found.tooLittle");
  return `${plural("found.fee", fee)} ${note}`.trim();
}

function showPending(pending) {
  const field = byId("found-name");
  field.disabled = pending !== null;
  byId("found-do").disabled = pending !== null;
  showIf("found-look", pending === null);
  if (pending) {
    field.value = pending.name;
    chosenSign = pending.sign;
  }
}

function showFounding({ found }) {
  const { needed, people, pending } = found;
  chosenFounders = chosenFounders.filter((id) => people.some((person) => person.id === id));
  showPending(pending);
  byId("found-needed").textContent = pending ? t("found.waiting") : needed > 0 ? plural("found.needed", needed) : t("found.alone");
  fill("founder-list", pending ? pending.people.map((name) => buildLine({ name })) : needed > 0 ? people.map((person) => buildFounder(person, needed)) : [], t("found.nobodyNear"));
  byId("found-name").maxLength = limits.name[1];
  refill(byId("sign-grid"), Object.keys(signs).map((id) => buildSignPick(id, pending !== null)));
  byId("found-fee").textContent = describeFee(found);
}

function resetFounding() {
  chosenSign = "";
  chosenFounders = [];
  byId("found-form").reset();
  forgive(byId("found-form"));
}

byId("found-look").addEventListener("click", () => order({ action: "look" }));
byId("found-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = byId("found-form");
  const { needed } = current.found;
  const name = readSocietyName(byId("found-name"));
  if (name === null) return;
  if (!chosenSign) complain(form, t("errors.sign"));
  else if (chosenFounders.length !== needed) complain(form, plural("errors.founders", needed));
  else order({ action: "found", name, sign: chosenSign, founders: chosenFounders });
});
byId("knock-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = byId("knock-text");
  const password = tidyText(input.value);
  if (!password) complain(input.form, t("errors.knock"), input);
  else order({ action: "knock", password });
});
