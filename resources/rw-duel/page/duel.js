// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TICK_MS = 200;
const SECOND_MS = 1000;
const URGENT_S = 5;
const NAME_ROOM = 22;
const NAME_SMALLEST = 0.5;
const KINDS = ["challenged", "challenging", "countdown", "running", "end"];
const TIMED = ["challenged", "challenging"];
const COMMAND_ACCEPT = "/accept";
const COMMAND_DECLINE = "/decline";

let card = null;
let until = 0;
let ticker = 0;
let shown = -1;

function readSeconds() {
  return Math.max(0, Math.ceil((until - Date.now()) / SECOND_MS));
}

function buildRemaining(seconds) {
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return build("span", "remaining", card.kind === "running" ? t("remaining.clock", { time }) : t("remaining.seconds", { seconds }));
}

function buildOption(key, purpose, command) {
  const option = build("span", "option");
  option.append(...(key ? [build("kbd", "", key), purpose] : [build("b", "", command)]));
  return option;
}

function buildLine(seconds) {
  const keys = card.keys || {};
  if (card.kind === "challenged") {
    return [buildOption(keys.accept, t("accept"), COMMAND_ACCEPT), buildRemaining(seconds), buildOption(keys.decline, t("decline"), COMMAND_DECLINE)];
  }
  if (card.kind === "challenging") return [buildOption(keys.withdraw, t("withdraw"), COMMAND_DECLINE), buildRemaining(seconds)];
  if (card.kind === "running") return [buildRemaining(seconds), t("forfeitHint")];
  if (card.kind === "end") return [String(card.line || "")];
  return [t("starting")];
}

function strike(seconds) {
  const dial = byId("clock");
  byId("count").textContent = String(seconds);
  dial.classList.remove("beat");
  void dial.offsetWidth;
  dial.classList.add("beat");
  sparkBurst(...centerOf(dial), { count: 44, force: 3 });
}

function smoulder(seconds) {
  byId("card").classList.toggle("urgent", seconds <= URGENT_S);
  for (const head of document.querySelectorAll("#fuse .twinkle")) sparkTrail(...centerOf(head));
}

function stopTicker() {
  clearInterval(ticker);
  ticker = 0;
}

function drawTime() {
  const seconds = readSeconds();
  if (seconds === shown) return;
  shown = seconds;
  byId("line").replaceChildren(...buildLine(seconds));
  if (card.kind === "countdown" && seconds > 0) strike(seconds);
  if (TIMED.includes(card.kind)) smoulder(seconds);
  if (seconds === 0) stopTicker();
}

function drawCard() {
  const box = byId("card");
  const name = String(card.name || "");
  box.dataset.kind = card.kind;
  box.classList.remove("urgent");
  byId("heading").textContent = t(`heading.${card.kind}`);
  setVars(byId("name"), { scale: round(Math.max(NAME_SMALLEST, Math.min(1, NAME_ROOM / name.length))) }).textContent = name;
  setVars(box, { duration: `${Math.max(0, until - Date.now())}ms` });
  playIntro(box, "short");
  shown = -1;
  drawTime();
  if (readSeconds() > 0) ticker = setInterval(drawTime, TICK_MS);
}

function takeCard(data) {
  if (data.texts) setTexts(data.locale, data.texts);
  const isStarting = card && card.kind === "countdown" && data.kind === "running";
  if (isStarting) sparkBurst(...centerOf(byId("clock")), { count: 70, force: 3.2 });
  else clearSparks();
  stopTicker();
  card = KINDS.includes(data.kind) ? data : null;
  until = Date.now() + (Number(data.remaining) || 0);
  byId("card").hidden = !card;
  if (card) drawCard();
}

byId("clock").querySelector("svg").append(rim(98));
fromGame("rw-duel:card", takeCard);
loadFonts();

toGame("ready");
