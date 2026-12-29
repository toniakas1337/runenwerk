// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const THINKING_MS = 5200;
const SECTIONS = ["choice", "thinking", "result"];
const MOTTOS = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

let houses = [];
let wish = "";
let alternative = "";
let sentAt = 0;
let resultTimer = 0;

function nameOf(key) {
  return houses.find((house) => house.key === key)?.label ?? key;
}

function mottoOf(key) {
  return MOTTOS.includes(key) ? t(`motto.${key}`) : "";
}

function buttonOf(key) {
  return [...byId("houses").children].find((button) => button.dataset.house === key);
}

function showSection(section) {
  for (const id of SECTIONS) byId(id).hidden = id !== section;
  for (const button of byId("houses").children) button.disabled = section !== "choice";
  device.dataset.state = section;
}

function promptText() {
  if (!wish) return t("prompt.wish");
  if (!alternative) return t("prompt.alternative");
  return t("prompt.both", { wish: nameOf(wish), alternative: nameOf(alternative) });
}

function render() {
  for (const button of byId("houses").children) {
    const key = button.dataset.house;
    const role = key === wish ? "wish" : key === alternative ? "alternative" : "";
    button.dataset.role = role;
    button.setAttribute("aria-pressed", String(Boolean(role)));
    button.querySelector(".rank").textContent = role ? t(`role.${role}`) : "";
  }
  byId("prompt").textContent = promptText();
  byId("put-on").disabled = !wish || !alternative;
}

function complain(text) {
  byId("error").textContent = text;
}

function aimPointer() {
  if (wish) pointAt(buttonOf(wish));
  else restPointer();
}

function sparkle(key) {
  const button = buttonOf(key);
  const isWish = key === wish;
  sparkBurst(...centerOf(button), { count: isWish ? 28 : 12, force: isWish ? 1.6 : 0.9, color: colorOf(button) });
}

function pick(key) {
  const before = wish;
  if (key === wish) wish = "";
  else if (key === alternative) alternative = "";
  else if (!wish) wish = key;
  else alternative = key;
  complain("");
  render();
  if (key === wish || key === alternative) sparkle(key);
  if (wish !== before) aimPointer();
}

function openHat(data) {
  window.clearTimeout(resultTimer);
  setTexts(data.locale, data.texts);
  houses = data.houses || [];
  wish = "";
  alternative = "";
  delete document.documentElement.dataset.house;
  byId("greeting").textContent = data.name ? t("greeting.named", { name: data.name }) : t("greeting.plain");
  byId("houses").replaceChildren(...houses.map((house, index) => buildHouse({ ...house, motto: mottoOf(house.key) }, index, pick)));
  complain("");
  render();
  showSection("choice");
  byId("hall").hidden = false;
  openDevice();
}

function crown(data) {
  const name = nameOf(data.house);
  const button = buttonOf(data.house);
  document.documentElement.dataset.house = data.house;
  byId("seal").replaceChildren(buildCrest(data.house));
  byId("house-name").textContent = name;
  byId("welcome").textContent = data.isWish ? t("welcome", { house: name }) : t("full", { wish: nameOf(data.wish), house: name });
  showSection("result");
  if (button) {
    button.classList.add("chosen");
    pointAt(button);
  }
  sparkBurst(...centerOf(device), { count: 70, force: 2.8, color: colorOf(device) });
  byId("continue").focus();
}

function proclaim(data) {
  const remaining = Math.max(0, THINKING_MS - (Date.now() - sentAt));
  window.clearTimeout(resultTimer);
  resultTimer = window.setTimeout(() => crown(data), remaining);
}

function putOn() {
  if (!wish || !alternative) return;
  sentAt = Date.now();
  complain("");
  showSection("thinking");
  ponder(THINKING_MS);
  toGame("choice", { wish, alternative });
}

function fail(data) {
  window.clearTimeout(resultTimer);
  showSection("choice");
  aimPointer();
  complain(data.message || t("error.unsure"));
}

function finish() {
  byId("hall").hidden = true;
  closeDevice();
  toGame("done");
}

byId("put-on").addEventListener("click", putOn);
byId("continue").addEventListener("click", finish);

fromGame("rw-arrival:hat", openHat);
fromGame("rw-arrival:house", proclaim);
fromGame("rw-arrival:error", fail);

loadFonts();
toGame("ready");
