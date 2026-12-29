// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SURE_MS = 4000;
const TITLE_MIN = 2;
const KINDS = ["fireplace", "stop"];

const plan = { id: 0, kind: "fireplace", isKnown: false, isTurned: true, to: 0 };
let office = null;
let isSure = false;
let sureTimer = 0;

function currentPlace() {
  return office.places.find(({ id }) => id === plan.id) ?? null;
}

function lineTo(place, to) {
  return place?.lines.find((line) => line.to === to) ?? null;
}

function clearErrors() {
  for (const id of ["office-error", "line-error"]) byId(id).textContent = "";
  for (const id of ["name", "price", "seconds"]) byId(`field-${id}`).classList.remove("invalid");
}

function complain(where, field, text) {
  clearErrors();
  byId(`${where}-error`).textContent = text;
  byId(`field-${field}`).classList.add("invalid");
  byId(`field-${field}`).querySelector("input").focus();
}

function buildPick({ title, remark, isPicked }, onPick) {
  const row = build("li");
  const pick = build("button", "pick");
  pick.type = "button";
  pick.append(build("span", "", title));
  if (remark) pick.append(build("span", "remark", remark));
  pick.addEventListener("click", onPick);
  if (isPicked) row.setAttribute("aria-current", "true");
  row.append(pick);
  return row;
}

function fillList(side, title, hint, rows) {
  const list = byId(`${side}-rows`);
  const scrolled = list.scrollTop;
  byId(`${side}-wing`).hidden = false;
  put(`${side}-title`, title);
  put(`${side}-hint`, hint);
  list.className = "rows scroll";
  list.replaceChildren(...rows);
  list.scrollTop = scrolled;
}

function pickPlace(id) {
  const place = office.places.find((row) => row.id === id);
  Object.assign(plan, { id, to: 0, kind: place?.kind ?? plan.kind, isKnown: place?.isKnown ?? false });
  byId("place-name").value = place?.title ?? "";
  isSure = false;
  clearErrors();
  showStaff(office);
}

function pickLine(id) {
  const line = lineTo(currentPlace(), id);
  plan.to = id;
  byId("price").value = line?.price ?? office.line.price;
  byId("seconds").value = line?.seconds ?? office.line.seconds;
  clearErrors();
  showStaff(office);
}

function showPlaces() {
  const rows = office.places.map((place) =>
    buildPick(
      { title: place.title, remark: listOf(t(`staff.kind.${place.kind}`), farAway(place.metres), place.isKnown ? t("staff.isKnown") : ""), isPicked: place.id === plan.id },
      () => pickPlace(place.id),
    ),
  );
  fillList("left", t("staff.places"), "", [buildPick({ title: t("staff.new"), remark: "", isPicked: plan.id === 0 }, () => pickPlace(0)), ...rows]);
}

function showLines(place) {
  if (place?.kind !== "stop") {
    fillList("right", t("staff.goodToKnow"), t(`staff.about.${plan.kind}`, { coins: coins(office.flooPrice) }), []);
    byId("line").hidden = true;
    return;
  }
  const others = office.places.filter(({ id, kind }) => kind === "stop" && id !== place.id);
  const rows = others.map((other) => {
    const line = lineTo(place, other.id);
    return buildPick({ title: other.title, remark: line ? listOf(lasting(line.seconds), coins(line.price)) : t("staff.noLine"), isPicked: other.id === plan.to }, () => pickLine(other.id));
  });
  const isChosen = others.some(({ id }) => id === plan.to);
  fillList("right", t("staff.lines"), t(others.length ? "staff.linesHint" : "staff.linesEmpty"), rows);
  byId("line").hidden = !isChosen;
  byId("link").textContent = t(lineTo(place, plan.to) ? "staff.relink" : "staff.link");
  byId("unlink").hidden = !lineTo(place, plan.to);
}

function buildToggle(label, field) {
  const toggle = buildSwitch(label);
  setSwitch(toggle, plan[field]);
  toggle.addEventListener("click", () => {
    plan[field] = !plan[field];
    setSwitch(toggle, plan[field]);
  });
  return toggle;
}

function buildKind(kind) {
  const level = buildLevel(t(`staff.kind.${kind}`), "");
  level.setAttribute("aria-checked", String(plan.kind === kind));
  level.addEventListener("click", () => {
    plan.kind = kind;
    showStaff(office);
  });
  return level;
}

function showForm(place) {
  byId("office-title").textContent = place ? t(`staff.kind.${place.kind}`) : t("staff.new");
  byId("kinds").hidden = Boolean(place);
  byId("kinds").replaceChildren(...KINDS.map(buildKind));
  byId("switches").replaceChildren(
    ...(plan.kind === "fireplace" ? [buildToggle(t("staff.knownToAll"), "isKnown")] : []),
    buildToggle(t(place ? "staff.turnedMove" : "staff.turned"), "isTurned"),
  );
  byId("save").textContent = t(place ? "staff.save" : "staff.create");
  byId("more").hidden = !place;
  byId("remove").textContent = t(isSure ? "staff.sure" : "staff.remove");
}

function showStaff(view) {
  office = view;
  const place = currentPlace();
  if (!place) plan.id = 0;
  byId("network").hidden = true;
  byId("office").hidden = false;
  showPlaces();
  showForm(place);
  showLines(place);
  put("note", t(view.isMapTravelOpen ? "staff.mapOpen" : "staff.mapClosed"));
}

function leaveStaff() {
  window.clearTimeout(sureTimer);
  office = null;
  isSure = false;
  Object.assign(plan, { id: 0, kind: "fireplace", isKnown: false, isTurned: true, to: 0 });
  byId("place-name").value = "";
  clearErrors();
}

function savePlace() {
  clearErrors();
  const title = byId("place-name").value.trim();
  if (title.length < TITLE_MIN) {
    complain("office", "name", t("errors.name"));
    return;
  }
  const { id, kind, isKnown, isTurned } = plan;
  if (id) {
    order({ action: "change", id, title, isKnown });
    return;
  }
  order({ action: "create", kind, title, isKnown, isTurned });
  byId("place-name").value = "";
}

function removePlace() {
  window.clearTimeout(sureTimer);
  isSure = !isSure;
  byId("remove").textContent = t(isSure ? "staff.sure" : "staff.remove");
  if (!isSure) {
    order({ action: "remove", id: plan.id });
    byId("place-name").value = "";
    return;
  }
  sureTimer = window.setTimeout(() => {
    isSure = false;
    byId("remove").textContent = t("staff.remove");
  }, SURE_MS);
}

function readNumber(id, min, max) {
  const { value } = byId(id);
  const amount = /^\d{1,6}$/.test(value) ? Number(value) : -1;
  if (amount >= min && amount <= max) return amount;
  complain("line", id, t(`errors.${id}`, { min: min.toLocaleString(textCode), max: max.toLocaleString(textCode) }));
  return null;
}

function saveLine() {
  clearErrors();
  const price = readNumber("price", 0, office.line.maxPrice);
  if (price === null) return;
  const seconds = readNumber("seconds", office.line.minSeconds, office.line.maxSeconds);
  if (seconds !== null) order({ action: "link", from: plan.id, to: plan.to, price, seconds });
}

byId("office").addEventListener("submit", (event) => {
  event.preventDefault();
  savePlace();
});
byId("line").addEventListener("submit", (event) => {
  event.preventDefault();
  saveLine();
});
byId("move").addEventListener("click", () => order({ action: "move", id: plan.id, isTurned: plan.isTurned }));
byId("remove").addEventListener("click", removePlace);
byId("unlink").addEventListener("click", () => order({ action: "unlink", id: lineTo(currentPlace(), plan.to)?.id }));
