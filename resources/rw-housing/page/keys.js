// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let drawPeople = null;

function buildKeyring(lodging) {
  const { id, holders, keys, guests } = lodging;
  const parts = [build("h3", "page-sub", t("keys.title")), build("p", "remark", t("keys.sum", { used: count(holders.length), max: count(keys) }))];
  parts.push(...holders.map((holder) => buildEntry({
    id: `holder-${holder.id}`,
    name: holder.name,
    remark: t(holder.canChest ? "keys.withChest" : "keys.doorOnly"),
    value: t("keys.change"),
  }, () => layHolder(id, holder))));
  if (holders.length < keys) parts.push(buildRow(buildDeed("give", t("keys.give"), () => layPeople(id))));
  if (guests.length) {
    parts.push(build("h3", "page-sub", t("guests.title")), build("p", "", guests.join(", ")));
    parts.push(buildRow(buildDeed("guests", t("guests.out"), () => order({ action: "turnOut", id }))));
  }
  return parts;
}

function buildRow(...buttons) {
  const row = build("div", "page-row");
  row.append(...buttons);
  return row;
}

function layHolder(id, { id: holderId, name, canChest }) {
  const actions = build("div", "page-actions");
  actions.append(
    buildSlipButton("button", t(canChest ? "keys.shutChest" : "keys.openChest"), () => order({ action: "allowChest", id, to: holderId, isAllowed: !canChest })),
    buildSlipButton("button quiet risky", t("keys.take"), () => order({ action: "takeKey", id, from: holderId })),
    buildSlipButton("button quiet", t("cancel"), () => liftSlip(book)),
  );
  laySlip(book, "left", name, [buildPageHead(name), build("p", "", t(canChest ? "keys.withChestText" : "keys.doorOnlyText")), actions]);
}

function layPeople(id) {
  const title = t("keys.give");
  const list = build("div", "page-scroll people");
  const actions = build("div", "page-actions");
  const { metres, lodgings } = home;
  const holders = lodgings.find((lodging) => lodging.id === id)?.holders ?? [];
  const people = home.people.filter((person) => !holders.some((holder) => holder.id === person.id));
  list.append(...people.map((person) => buildEntry({ id: `person-${person.id}`, name: person.name }, () => order({ action: "giveKey", id, to: person.id }))));
  actions.append(buildDeed("look", t("keys.look"), () => order({ action: "look" })), buildSlipButton("button quiet", t("cancel"), () => liftSlip(book)));
  const text = people.length ? t("keys.whom") : t("keys.nobody", { metres: count(metres) });
  laySlip(book, "left", title, [buildPageHead(title), build("p", "", text), list, actions], () => (drawPeople = null));
  drawPeople = () => layPeople(id);
}

function redrawPeople() {
  if (drawPeople) drawPeople();
}
