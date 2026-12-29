// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const NEW = 0;
const TENANCY_FACTS = { paid: "mine.paidUntil", arrears: "mine.openUntil", leaving: "mine.endsOn" };

const staffPicks = { lodgings: null, rooms: null };
const draft = { kind: "", roomId: 0 };

let staff = null;
let staffSection = "";
let lodgingForm = null;

function pickStaff(section, id) {
  staffPicks[section] = id;
  liftSlip(book);
  showStaff(staff);
}

function staffPick(section, rows) {
  const id = staffPicks[section];
  if (id === NEW && staff.canManage) return null;
  return pickFrom(rows, id);
}

function buildNewEntry(section, text, isCurrent) {
  return staff.canManage ? [buildEntry({ id: `${section}-new`, front: "+", name: text, isCurrent }, () => pickStaff(section, NEW))] : [];
}

function checkTitle({ title }) {
  return title.length < TITLE_MIN ? { name: "title", text: t("errors.title", { min: TITLE_MIN }) } : null;
}

function checkRent({ rent }) {
  return rent === null || rent > staff.maxRent ? { name: "rent", text: t("errors.rent", { max: count(staff.maxRent) }) } : null;
}

function titleField(value = "") {
  return { name: "title", label: t("fields.title"), value, max: TITLE_MAX };
}

function rentField(value = "") {
  return { name: "rent", label: t("fields.rent"), value: String(value), max: 7, isNumber: true };
}

function buildChoices(label, rows, chosen, onPick) {
  const box = build("div");
  box.setAttribute("role", "radiogroup");
  box.setAttribute("aria-label", label);
  box.append(...rows.map(({ id, name, extra }) => {
    const level = buildLevel(name, extra);
    level.dataset.key = `${label}-${id}`;
    level.setAttribute("aria-checked", String(id === chosen));
    level.addEventListener("click", () => onPick(id));
    return level;
  }));
  return box;
}

function chooseKind(id) {
  const before = staff.kinds.find((kind) => kind.id === draft.kind);
  const { rent } = lodgingForm.inputs;
  if (!rent.value || Number(rent.value) === before?.rent) rent.value = String(staff.kinds.find((kind) => kind.id === id).rent);
  draft.kind = id;
  showNewLodging();
}

function createLodging({ title, rent }) {
  order({ action: "create", title, rent, kind: draft.kind, roomId: draft.roomId });
}

function showNewLodging() {
  const ready = staff.rooms.filter(({ hasChest }) => hasChest);
  writeHead("lodging-head", t("lodgings.new"), t(ready.length ? "lodgings.newHint" : "lodgings.noRoom"));
  byId("lodging-band").hidden = true;
  if (!ready.length) {
    fill("lodging-body", buildDeed("to-rooms", t("lodgings.toRooms"), () => turnStaff("rooms"), "button"));
    return;
  }
  draft.kind ||= staff.kinds[0].id;
  draft.roomId = pickFrom(ready, draft.roomId).id;
  lodgingForm ??= buildForm({
    fields: [titleField(), rentField(staff.kinds.find(({ id }) => id === draft.kind).rent)],
    submit: t("lodgings.create"),
    check: (values) => checkTitle(values) ?? checkRent(values),
  }, createLodging);
  fill(
    "lodging-body",
    build("h3", "page-sub", t("fields.kind")),
    buildChoices(t("fields.kind"), staff.kinds.map(({ id, name, pieces, keys }) => ({ id, name, extra: t("lodgings.kindNote", { pieces: count(pieces), keys: count(keys) }) })), draft.kind, chooseKind),
    build("h3", "page-sub", t("fields.room")),
    buildChoices(t("fields.room"), ready.map(({ id, title, area }) => ({ id, name: title, extra: area })), draft.roomId, (id) => {
      draft.roomId = id;
      showNewLodging();
    }),
    lodgingForm.el,
  );
}

function tenancyFacts({ tenancy, rent }) {
  if (!tenancy) return [[t("facts.tenant"), t("lodgings.nobody")], [t("facts.rent"), coins(rent)]];
  return [
    [t("facts.tenant"), tenancy.tenant],
    [t(TENANCY_FACTS[tenancy.state]), tenancy.until],
    [t("facts.rent"), coins(tenancy.rent)],
    [t("facts.given"), count(tenancy.holders)],
    ...(tenancy.rent === rent ? [] : [[t("facts.nextRent"), coins(rent)]]),
  ];
}

function layChange({ id, title, rent, tenancy }) {
  layForm(book, {
    side: "left",
    title: t("lodgings.change"),
    text: tenancy ? t("lodgings.changeHint") : "",
    fields: [titleField(title), rentField(rent)],
    submit: t("save"),
    cancel: t("cancel"),
    check: (values) => checkTitle(values) ?? checkRent(values),
  }, (values) => order({ action: "change", id, ...values }));
}

function askEnd({ id, tenancy }) {
  askReason({ title: t("end.title"), text: t("end.text", { name: tenancy.tenant }), submit: t("end.yes"), isRisky: true }, ({ reason }) => order({ action: "end", id, reason }));
}

function askRemove({ id, title, tenancy }) {
  if (tenancy) {
    askReason({ title: t("remove.title"), text: t("remove.rented", { name: tenancy.tenant, title }), submit: t("remove.yes"), isRisky: true }, ({ reason }) => order({ action: "remove", id, reason }));
    return;
  }
  askOnSlip(book, { side: "left", title: t("remove.title"), text: t("remove.free", { title }), yes: t("remove.yes"), no: t("remove.no") }, () => order({ action: "remove", id }));
}

function askVisit({ id }) {
  askReason({ title: t("visit.title"), text: t("visit.text"), submit: t("visit.yes") }, ({ reason }) => order({ action: "visit", id, reason }));
}

function askInspect({ id }) {
  askReason({ title: t("inspect.title"), text: t("inspect.text"), submit: t("inspect.yes") }, ({ reason }) => {
    staffSection = "inspection";
    order({ action: "inspect", id, reason });
  });
}

function lodgingDeeds(lodging) {
  const checks = staff.canInspect ? [buildDeed("inspect", t("inspect.do"), () => askInspect(lodging)), buildDeed("visit", t("visit.do"), () => askVisit(lodging))] : [];
  if (!staff.canManage) return checks;
  return [
    ...checks,
    buildDeed("change", t("lodgings.change"), () => layChange(lodging)),
    buildDeed("move-door", t("lodgings.moveDoor"), () => order({ action: "moveDoor", id: lodging.id })),
    ...(lodging.tenancy ? [buildRisk("end", t("end.do"), () => askEnd(lodging))] : []),
    buildRisk("remove", t("remove.do"), () => askRemove(lodging)),
  ];
}

function showLodging(lodging) {
  writeHead("lodging-head", lodging.title, lodging.kind);
  byId("lodging-band").hidden = false;
  fill("lodging-body", buildFacts([
    ...tenancyFacts(lodging),
    [t("fields.room"), lodging.room],
    [t("facts.area"), lodging.area],
  ]));
  fill("lodging-deeds", ...lodgingDeeds(lodging));
}

function lodgingValue({ tenancy, rent }) {
  if (!tenancy) return coins(rent);
  return tenancy.state === "arrears" ? t("mine.isOpen") : "";
}

function showLodgings() {
  const { lodgings } = staff;
  const lodging = staffPick("lodgings", lodgings);
  const late = lodgings.filter(({ tenancy }) => tenancy?.state === "arrears").length;
  const rented = lodgings.filter(({ tenancy }) => tenancy).length;
  byId("lodgings-sum").textContent = t("lodgings.sum", { rented: count(rented), all: count(lodgings.length), late: count(late) });
  fill(
    "lodging-list",
    ...buildNewEntry("lodgings", t("lodgings.new"), !lodging),
    ...lodgings.map((row) => buildEntry({
      id: `lodging-${row.id}`,
      name: row.title,
      remark: row.tenancy ? `${row.kind}, ${row.tenancy.tenant}` : `${row.kind}, ${t("lodgings.free")}`,
      value: lodgingValue(row),
      isCurrent: row.id === lodging?.id,
    }, () => pickStaff("lodgings", row.id))),
    ...(lodgings.length || staff.canManage ? [] : [buildEmpty(t("lodgings.empty"))]),
  );
  if (lodging) {
    showLodging(lodging);
    return;
  }
  if (staff.canManage) {
    showNewLodging();
    return;
  }
  byId("lodging-head").replaceChildren();
  byId("lodging-body").replaceChildren();
  byId("lodging-band").hidden = true;
}

function staffSections() {
  return ["lodgings", staff.canManage && "rooms", staff.inspection && "inspection"].filter(Boolean);
}

function showStaff(data) {
  staff = data;
  const sections = staffSections();
  const section = sections.includes(staffSection) ? staffSection : sections[0];
  showBookmarks(book, sections);
  showLodgings();
  showRooms();
  showInspection();
  showSpread(book, section);
}

function turnStaff(section) {
  staffSection = section;
  showSpread(book, section);
}

function settleStaff(before, after) {
  staffSection = after.inspection || staffSection !== "inspection" ? staffSection : "";
  const isNew = (list) => after[list].length > before[list].length;
  if (isNew("lodgings")) {
    lodgingForm = null;
    staffPicks.lodgings = after.lodgings.at(-1).id;
  }
  if (isNew("rooms")) {
    roomForm = null;
    staffPicks.rooms = after.rooms.at(-1).id;
  }
}

function leaveStaff() {
  staff = null;
  staffSection = "";
  lodgingForm = null;
  roomForm = null;
  Object.assign(staffPicks, { lodgings: null, rooms: null });
  Object.assign(draft, { kind: "", roomId: 0 });
}
