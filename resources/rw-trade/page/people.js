// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PEOPLE_RUNE = 4;

let nearPeople = [];

function drawPeople(people, name) {
  refill(byId("people"), people.map((person) => {
    const entry = buildEntry({ ...person, isCurrent: person.name === name }, () => order({ action: "invite", to: person.id }));
    entry.disabled = Boolean(name);
    return entry;
  }));
}

function showPeople({ near, metres }) {
  nearPeople = near;
  showSpread(book, "people");
  drawPeople(near, "");
  put("people-empty", near.length ? "" : t("people.empty", { metres: count(metres) }));
  hideAll(["people-hint"], !near.length);
  hideAll(["people-again", "steps"], false);
  hideAll(["waiting-actions"]);
  book.classList.remove("waiting");
  writeHead("people-head", t("people.how"));
}

function showWaiting({ name }) {
  const isKnown = nearPeople.some((person) => person.name === name);
  showSpread(book, "people");
  drawPeople(isKnown ? nearPeople : [{ id: 0, name }], name);
  put("people-empty", "");
  hideAll(["people-again", "people-hint", "steps"]);
  hideAll(["waiting-actions"], false);
  book.classList.add("waiting");
  writeHead("people-head", t("waiting.title"), t("waiting.text", { name }));
}

function leavePeople() {
  nearPeople = [];
  book.classList.remove("waiting");
}

byId("people-head").parentElement.append(buildPageSigil(PEOPLE_RUNE));
byId("look-again").addEventListener("click", () => order({ action: "look" }));
byId("withdraw").addEventListener("click", () => order({ action: "withdraw" }));
walkByArrows(byId("people"), ".entry");
