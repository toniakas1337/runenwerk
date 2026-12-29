// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const THREADS_MAX = 8;
const CURVE = 0.55;

let network = null;
let chosenId = 0;

function chosenPlace() {
  return network?.places.find(({ id }) => id === chosenId) ?? null;
}

function buildEmber() {
  const mark = network.mode === "floo" ? shape("g", { transform: "translate(16 42) scale(.8)" }, [shape("path", { d: FLAME })]) : shape("circle", { cx: 16, cy: 21, r: 10 });
  return shape("svg", { class: "ember", viewBox: "0 0 32 42", "aria-hidden": "true" }, [mark]);
}

function buildGoal(place) {
  const row = build("li");
  const goal = build("button", "goal");
  const label = build("span", "label");
  goal.type = "button";
  goal.dataset.place = place.id;
  goal.setAttribute("aria-pressed", String(place.id === chosenId));
  label.append(build("strong", "", place.title), build("span", "remark", listOf(farAway(place.metres), place.seconds ? lasting(place.seconds) : "")));
  goal.append(buildEmber(), label);
  goal.addEventListener("click", () => choosePlace(place.id));
  goal.addEventListener("dblclick", setOff);
  row.append(goal);
  return row;
}

function fromFront(a, b) {
  return Math.abs(a.bearing) - Math.abs(b.bearing);
}

function showSide(side, places) {
  const rows = byId(`${side}-rows`);
  const scrolled = rows.scrollTop;
  byId(`${side}-wing`).hidden = !places.length;
  put(`${side}-title`, t(`network.${side}`));
  put(`${side}-hint`, "");
  rows.className = "scroll";
  rows.replaceChildren(...places.map(buildGoal));
  rows.scrollTop = scrolled;
}

function threadFrom(goal, frame, dial) {
  const ember = goal.querySelector(".ember").getBoundingClientRect();
  const isLeft = ember.left < dial.left;
  const x = (isLeft ? ember.right : ember.left) - frame.left;
  const y = ember.top + ember.height / 2 - frame.top;
  const centerX = dial.left + dial.width / 2 - frame.left;
  const centerY = dial.top + dial.height / 2 - frame.top;
  const radius = dial.width * 0.49;
  const slope = Math.max(-0.8, Math.min(0.8, ((y - centerY) / radius) * 0.7));
  const endX = centerX + (isLeft ? -1 : 1) * Math.cos(slope) * radius;
  const endY = centerY + Math.sin(slope) * radius;
  const bend = x + (endX - x) * CURVE;
  const isChosen = goal.getAttribute("aria-pressed") === "true";
  return shape("path", { class: isChosen ? "chosen" : "", d: `M${round(x)} ${round(y)}C${round(bend)} ${round(y)} ${round(bend)} ${round(endY)} ${round(endX)} ${round(endY)}` });
}

function drawThreads() {
  const frame = byId("hearth").getBoundingClientRect();
  const dial = byId("center").getBoundingClientRect();
  const sides = ["left-rows", "right-rows"].map((id) => [...byId(id).querySelectorAll(".goal")]).filter((goals) => goals.length <= THREADS_MAX);
  byId("threads").replaceChildren(...sides.flat().map((goal) => threadFrom(goal, frame, dial)));
}

function describePayment(price) {
  if (price === 0 || network.cash >= price) return "";
  if (network.balance >= price) return t("network.fromAccount");
  return t("network.tooLittle");
}

function showChoice() {
  const { mode, places, title } = network;
  const place = chosenPlace();
  put("here", place ? title : "");
  put("target", place ? place.title : title);
  put("facts", place ? listOf(farAway(place.metres), place.seconds ? lasting(place.seconds) : "", coins(place.price)) : t(places.length ? `${mode}.choose` : `${mode}.empty`));
  put("payment", place ? describePayment(place.price) : "");
  byId("go").hidden = !place;
  byId("go").textContent = t(`${mode}.go`);
  byId("center").classList.toggle("chosen-fire", Boolean(place));
}

function showNetwork(view) {
  network = view;
  if (!chosenPlace()) chosenId = 0;
  byId("network").hidden = false;
  byId("office").hidden = true;
  byId("line").hidden = true;
  showSide("left", view.places.filter(({ bearing }) => bearing < 0).sort(fromFront));
  showSide("right", view.places.filter(({ bearing }) => bearing >= 0).sort(fromFront));
  put("note", view.unknown ? plural("floo.unknown", view.unknown) : "");
  showChoice();
  drawThreads();
}

function choosePlace(id) {
  chosenId = id;
  for (const goal of document.querySelectorAll(".goal")) goal.setAttribute("aria-pressed", String(Number(goal.dataset.place) === id));
  showChoice();
  drawThreads();
  sparkBurst(...centerOf(byId("center")), { count: 14, force: 1.6, color: network.mode === "floo" ? "126,226,160" : SPARK_GOLD });
}

function setOff() {
  const place = chosenPlace();
  if (place) order({ action: "go", to: place.id, price: place.price });
}

function leaveNetwork() {
  network = null;
  chosenId = 0;
  byId("threads").replaceChildren();
}

byId("go").addEventListener("click", setOff);
window.addEventListener("resize", () => {
  if (network) drawThreads();
});
