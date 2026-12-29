// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DESK_RUNE = 8;

let deskList = [];
let chosenDesk = "";
let desksSnapshot = "";

function chooseDesk(key) {
  chosenDesk = key;
  drawDesks();
}

function buildDeskEntry({ key, name }) {
  return buildEntry({ id: `desk-${key}`, name, isCurrent: key === chosenDesk }, () => chooseDesk(key));
}

function buildDeskPage(desk) {
  const actions = build("div", "page-actions");
  const open = build("button", "button", t("desks.open"));
  open.type = "button";
  open.dataset.key = "desk-open";
  open.addEventListener("click", () => act("desk-open", { key: desk.key }));
  actions.append(open);
  return [build("p", "desk-about", desk.about), actions, build("p", "remark", t("desks.closes"))];
}

function drawDesks() {
  const desk = deskList.find(({ key }) => key === chosenDesk);
  const groups = [...new Set(deskList.map(({ group }) => group))].flatMap((group) => [
    build("h3", "page-sub", group),
    ...deskList.filter((entry) => entry.group === group).map(buildDeskEntry),
  ]);
  byId("desks-tally").textContent = plural("desks.tally", deskList.length);
  refill(byId("desk-list"), groups);
  writePageHead(byId("desk-head"), desk?.name ?? "");
  byId("desk-head").hidden = !desk;
  byId("desk-page").classList.toggle("idle", !desk);
  refill(byId("desk-page"), desk ? buildDeskPage(desk) : buildIdlePage(DESK_RUNE, t(deskList.length ? "desks.hint" : "desks.none")));
}

walkByArrows(byId("desk-list"), ".entry");
softenEdges(byId("desk-list"));

receivers.desks = (data) => {
  const snapshot = JSON.stringify(data.desks);
  if (snapshot === desksSnapshot) return;
  desksSnapshot = snapshot;
  deskList = data.desks;
  drawDesks();
};
entrances.desks = drawDesks;
refreshers.desks = () => request("desks");
