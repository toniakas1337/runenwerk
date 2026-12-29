// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let placeKinds = [];
let chosenKind = "";
let kindView = null;
let kindsSnapshot = "";
let viewSnapshot = "";

function listMissing() {
  return placeKinds.flatMap((kind) => kind.missing.map((text) => ({ kind, text })));
}

function chooseKind(key) {
  if (key !== chosenKind) {
    chosenKind = key;
    kindView = null;
    viewSnapshot = "";
    byId("place-list").scrollTop = 0;
  }
  drawPlaces();
  byId("place-kinds").querySelector('[aria-current="true"]').scrollIntoView({ block: "nearest" });
  if (key) request("place", { key });
}

function buildKind(kind) {
  const entry = buildEntry({
    id: `places-${kind.key}`,
    name: kind.name,
    value: kind.isBroken ? t("places.brokenShort") : kind.missing.length ? t("places.missing") : "",
    strong: kind.count.toLocaleString(textCode),
    isCurrent: kind.key === chosenKind,
  }, () => chooseKind(kind.key));
  entry.classList.toggle("wanting", kind.isBroken === true || kind.missing.length > 0);
  return entry;
}

function drawKinds() {
  const missing = listMissing().length;
  const todo = buildEntry({ id: "places-todo", name: t("places.todo"), strong: missing.toLocaleString(textCode), isCurrent: !chosenKind }, () => chooseKind(""));
  const groups = [...new Set(placeKinds.map((kind) => kind.group))].flatMap((group) => [
    build("h3", "page-sub", group),
    ...placeKinds.filter((kind) => kind.group === group).map(buildKind),
  ]);
  byId("places-tally").textContent = missing ? plural("places.todoCount", missing) : t(placeKinds.length ? "places.done" : "places.none");
  refill(byId("place-kinds"), [todo, ...groups]);
}

function drawTodo() {
  const missing = listMissing();
  const entries = missing.map(({ kind, text }, index) => buildEntry({ id: `todo-${kind.key}-${index}`, name: kind.name, remark: text }, () => chooseKind(kind.key)));
  writePageHead(byId("place-head"), t("places.todo"), missing.length ? t("places.todoHint") : "");
  refill(byId("place-list"), missing.length ? entries : buildIdlePage(2, t(placeKinds.length ? "places.allDone" : "places.none")));
  byId("place-band").hidden = true;
}

function askRemoval(kind, place) {
  askOnSlip(book, {
    side: "left",
    title: t("places.removeTitle"),
    text: t("places.removeText", { name: place.name }),
    yes: t("places.remove"),
    no: t("question.cancel"),
  }, () => act("place-remove", { key: kind.key, id: place.id }));
}

function askMove(kind) {
  askOnSlip(book, {
    side: "left",
    title: t("places.move"),
    text: t("places.moveText", { name: kind.name }),
    yes: t("places.move"),
    no: t("question.cancel"),
  }, () => act("place-set", { key: kind.key, values: {} }));
}

function buildPlace(kind, place) {
  const distance = place.metres === null ? t("places.otherArea") : t("places.metres", { metres: place.metres.toLocaleString(textCode) });
  const buttons = [];
  if (can("travel") && place.metres !== null) buttons.push(["travel", buildQuietButton(t("places.travel"), () => act("place-travel", { key: kind.key, id: place.id }))]);
  if (kind.canRemove && !place.isFixed) buttons.push(["remove", buildQuietButton(t("places.remove"), () => askRemoval(kind, place), true)]);
  for (const [name, button] of buttons) {
    button.dataset.key = `place-${name}-${place.id}`;
    button.setAttribute("aria-label", `${button.textContent}: ${place.name}`);
  }
  return buildLine({ name: place.name, remark: [place.note, distance].filter(Boolean).join(", ") }, ...buttons.map(([, button]) => button));
}

function setHere(kind) {
  if (kind.isSingle && kind.places.length) askMove(kind);
  else if (kind.fields.length) openPlaceForm(kind);
  else act("place-set", { key: kind.key, values: {} });
}

function drawBand(kind) {
  const actions = build("div", "page-actions");
  const set = build("button", "button", t(kind.isSingle && kind.places.length ? "places.move" : "places.set"));
  set.type = "button";
  set.dataset.key = "place-set";
  set.addEventListener("click", () => setHere(kind));
  if (kind.canSet) actions.append(set);
  if (kind.hasPage) {
    const more = buildQuietButton(t("places.more"), () => act("place-open", { key: kind.key }));
    more.dataset.key = "place-open";
    actions.append(more);
  }
  refill(byId("place-band"), [...(kind.canSet ? [build("p", "remark", t("places.setHere"))] : []), actions]);
  byId("place-band").hidden = false;
}

function drawKind(kind) {
  const notes = kind.missing.map((text) => build("p", "place-missing", text));
  if (kind.here) notes.unshift(build("p", "place-here", kind.here));
  const places = build("ul");
  places.append(...kind.places.map((place) => buildPlace(kind, place)));
  writePageHead(byId("place-head"), kind.name, kind.about);
  refill(byId("place-list"), [...notes, kind.places.length ? places : build("p", "page-empty", t("places.empty"))]);
  drawBand(kind);
}

function drawPlaces() {
  drawKinds();
  if (!chosenKind) {
    drawTodo();
    return;
  }
  if (kindView) {
    drawKind(kindView);
    return;
  }
  const known = placeKinds.find((kind) => kind.key === chosenKind);
  writePageHead(byId("place-head"), known?.name ?? "");
  byId("place-list").replaceChildren(...(known?.isBroken ? [build("p", "page-empty", t("places.broken"))] : []));
  byId("place-band").hidden = true;
}

walkByArrows(byId("place-kinds"), ".entry");
softenEdges(byId("place-kinds"));
softenEdges(byId("place-list"));

receivers.places = (data) => {
  const snapshot = JSON.stringify(data.kinds);
  if (snapshot === kindsSnapshot) return;
  kindsSnapshot = snapshot;
  placeKinds = data.kinds;
  drawPlaces();
};
receivers.place = (data) => {
  if ((data.kind?.key ?? data.key) !== chosenKind) return;
  if (data.isGone) {
    chooseKind("");
    return;
  }
  const snapshot = JSON.stringify(data.kind);
  if (snapshot === viewSnapshot) return;
  viewSnapshot = snapshot;
  kindView = data.kind;
  drawPlaces();
};
entrances.places = drawPlaces;
refreshers.places = () => {
  request("places");
  if (chosenKind) request("place", { key: chosenKind });
};
finishers["place-set"] = () => liftSlip(book);
