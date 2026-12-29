// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const KIND_RUNES = {
  arrival: 7, wand: 0, house: 9, prefect: 2, job: 4, pay: 8, learned: 11, school: 1, duel: 3, combat: 6, help: 5, points: 6, post: 7, potion: 2, note: 10, curfew: 10, travel: 6, prank: 3, pet: 8, library: 1, home: 9, society: 10, paper: 5, rumor: 4, homework: 2,
};
const PLAIN_RUNE = 11;
const CHRONICLE_RUNE = 9;
const OTHERS_RUNE = 4;

function buildSeal(kind) {
  const rune = RUNES[KIND_RUNES[kind] ?? PLAIN_RUNE];
  return shape("svg", { class: kind === "note" ? "seal note" : "seal", viewBox: "-26 -26 52 52", "aria-hidden": "true" }, [
    shape("circle", { class: "disc", r: 21 }),
    shape("path", { class: "ticks", d: tickPath(15, 17, 18.5, 20, 6) }),
    shape("path", { class: "sign", d: rune, transform: "translate(-8 -11)" }),
  ]);
}

function fillBlank(box, text, rune) {
  box.replaceChildren(build("p", "page-empty", text), buildPageSigil(rune));
}
