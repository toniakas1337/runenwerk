// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ROW_MAX = 6.4;
const ROW_MIN = 4;
const ROW_USUAL = 5.2;
const GROUP_GAP = 1.7;
const LIST_HEIGHT = 63;
const NIB = { x: 0.45, y: 10.7 };
const TILT = { letter: 8, note: 40 };
const RULE_REST = 2.4;

let entries = [];
let picked = "";

function choices() {
  const place = byId("note").hidden ? byId("letter") : byId("note");
  return [...place.querySelectorAll(".choice")];
}

function choiceOf(id) {
  return choices().find((el) => el.dataset.id === id);
}

function buildSketch(id) {
  return svg("svg", { viewBox: "-52 -52 104 104", "aria-hidden": "true" }, [motif(motifOf(id), "")]);
}

function buildRow({ id, name }) {
  const row = build("button", "choice");
  row.type = "button";
  row.dataset.id = id;
  row.append(buildSketch(id), build("span", "name", name));
  return row;
}

function buildGroup(group) {
  const box = build("div", "group");
  box.append(...group.map(buildRow));
  return box;
}

function rowHeight() {
  const rows = entries.flat().length;
  const room = (LIST_HEIGHT - (entries.length - 1) * GROUP_GAP) / Math.max(rows, 1);
  return room >= ROW_USUAL ? Math.min(ROW_MAX, room) : Math.max(ROW_MIN, room);
}

function describePick(id) {
  if (id === "resume") return t("resume.about");
  return entries.flat().find((entry) => entry.id === id)?.about ?? "";
}

function rem() {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
}

function measure(el) {
  let [x, y] = [0, 0];
  for (let box = el; box && box !== byId("desk"); box = box.offsetParent) {
    x += box.offsetLeft;
    y += box.offsetTop;
  }
  return { x: x / rem(), y: y / rem(), width: el.offsetWidth / rem(), height: el.offsetHeight / rem() };
}

function movePen(choice) {
  const sheet = choice.closest("section");
  if (byId("pen").parentElement !== sheet) sheet.append(byId("pen"));
  const own = measure(sheet);
  const name = measure(choice.querySelector(".name"));
  const [x, y] = [name.x - own.x - 0.6, name.y - own.y + name.height + 0.3];
  const end = name.width + RULE_REST;
  const size = rem();
  byId("rule").style.transform = `translate(${x * size}px, ${y * size}px)`;
  byId("rule").firstElementChild.setAttribute("d", `M0 0Q${end * 5} 8 ${end * 10} -4Q${end * 5} 13 0 0Z`);
  byId("quill").style.transform = `translate(${(x + end - NIB.x) * size}px, ${(y - 0.4 - NIB.y) * size}px) rotate(${TILT[sheet.id]}deg)`;
  byId("quill").hidden = choice.id === "resume";
}

function pick(id) {
  const choice = choiceOf(id);
  if (!choice) return;
  picked = id;
  for (const el of document.querySelectorAll(".choice")) el.classList.toggle("on", el === choice);
  choice.focus({ preventScroll: true });
  movePen(choice);
  if (!byId("note").hidden) return;
  byId("picture").src = `art/wash-${motifOf(id)}.webp`;
  byId("about").textContent = describePick(id);
}

function step(way) {
  const ids = choices().map((el) => el.dataset.id);
  const next = (ids.indexOf(picked) + way + ids.length) % ids.length;
  pick(ids[next]);
}

function say(text) {
  byId("about").textContent = text;
}

function takeEntries(next) {
  const isSame = JSON.stringify(next) === JSON.stringify(entries);
  if (isSame && byId("list").children.length) return;
  entries = Array.isArray(next) ? next : [];
  byId("list").replaceChildren(...entries.map(buildGroup));
  byId("list").style.setProperty("--row", `${rowHeight()}rem`);
  if (byId("note").hidden) pick(choiceOf(picked) ? picked : choices()[0].dataset.id);
}
