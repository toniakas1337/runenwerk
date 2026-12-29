// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const STATE_FACTS = { paid: "mine.paidUntil", arrears: "mine.openUntil", leaving: "mine.endsOn" };

const homePicks = { mine: 0, free: 0, stored: 0 };
const storedDeal = setUpDeal("stored-deal", {
  isNamed: false,
  submit: "stored.fetch",
  all: "stored.all",
  run: ({ id }, amount) => order({ action: "fetch", id, amount }),
});

let home = null;
let homeSection = "";

function pickHome(section, id) {
  homePicks[section] = id;
  liftSlip(book);
  showHome(home);
}

function buildMap(id, isMain) {
  const isShown = home.way === id;
  return buildDeed("way", t(isShown ? "map.hide" : "map.show"), () => order({ action: "way", id }), isMain ? "button" : "button quiet");
}

function lodgingFacts(lodging) {
  return [
    [t("facts.rent"), rentText(lodging.rent, home.terms.days)],
    [t(STATE_FACTS[lodging.state]), lodging.until],
    ...(lodging.isTenant ? [] : [[t("facts.tenant"), lodging.tenant]]),
    [t("facts.chest"), chestText(lodging)],
  ];
}

function chestText({ isTenant, canChest, pieces }) {
  if (isTenant) return t("facts.pieces", { pieces: count(pieces) });
  return t(canChest ? "mine.chestOpen" : "mine.chestShut");
}

function askNotice({ id, title, until }) {
  askOnSlip(book, { side: "left", title: t("notice.title"), text: t("notice.text", { title, day: until }), yes: t("notice.yes"), no: t("notice.no") }, () => order({ action: "notice", id, isLeaving: true }));
}

function askReturn({ id, title }) {
  askOnSlip(book, { side: "left", title: t("handBack.title"), text: t("handBack.text", { title }), yes: t("handBack.yes"), no: t("handBack.no") }, () => order({ action: "returnKey", id }));
}

function buildPay({ id, state }) {
  const isLate = state === "arrears";
  return buildDeed("pay", t(isLate ? "mine.payNow" : "mine.payAhead"), () => order({ action: "pay", id }), isLate ? "button" : "button quiet");
}

function mineDeeds(lodging) {
  const { id, isTenant, isLeaving, canPay } = lodging;
  if (!isTenant) return [buildMap(id), buildRisk("return", t("handBack.do"), () => askReturn(lodging))];
  return [
    canPay && buildPay(lodging),
    buildMap(id),
    isLeaving ? buildDeed("notice", t("notice.stay"), () => order({ action: "notice", id, isLeaving: false })) : buildRisk("notice", t("notice.do"), () => askNotice(lodging)),
  ].filter(Boolean);
}

function showMine() {
  const lodging = pickFrom(home.lodgings, homePicks.mine);
  if (!lodging) return;
  homePicks.mine = lodging.id;
  fill("mine-list", ...home.lodgings.map((row) => buildEntry({
    id: row.id,
    name: row.title,
    remark: row.isTenant ? row.kind : t("mine.keyFrom", { name: row.tenant }),
    value: row.state === "arrears" ? t("mine.isOpen") : "",
    isCurrent: row.id === lodging.id,
  }, () => pickHome("mine", row.id))));
  writeHead("mine-head", lodging.title, lodging.kind);
  fill("mine-body", buildFacts(lodgingFacts(lodging)), ...(lodging.state === "arrears" && lodging.isTenant ? [build("p", "late", t("mine.late"))] : []), ...(lodging.isTenant ? buildKeyring(lodging) : []));
  fill("mine-deeds", ...mineDeeds(lodging));
}

function showFree() {
  const lodging = pickFrom(home.free, homePicks.free);
  byId("free-band").hidden = !lodging;
  if (!lodging) {
    fill("free-list", buildEmpty(t("free.empty")));
    byId("free-head").replaceChildren();
    fill("free-body", buildPageSigil(3));
    return;
  }
  homePicks.free = lodging.id;
  fill("free-list", ...home.free.map((row) => buildEntry({
    id: row.id,
    name: row.title,
    remark: `${row.kind}, ${wayText(row.metres)}`,
    value: coins(row.rent),
    isCurrent: row.id === lodging.id,
  }, () => pickHome("free", row.id))));
  writeHead("free-head", lodging.title, lodging.kind);
  fill("free-body", buildFacts([
    [t("facts.rent"), rentText(lodging.rent, home.terms.days)],
    [t("facts.chest"), t("facts.pieces", { pieces: count(lodging.pieces) })],
    [t("facts.keys"), plural("facts.keyCount", lodging.keys)],
    [t("facts.way"), wayText(lodging.metres)],
  ]), build("p", "advice", t("free.how")));
  fill("free-deeds", buildMap(lodging.id, true));
}

function showStored() {
  const row = pickFrom(home.stored, homePicks.stored);
  if (!row) return;
  homePicks.stored = row.id;
  fill("stored-list", ...home.stored.map((goods) => buildEntry({
    id: goods.id,
    name: goods.name,
    strong: count(goods.amount),
    isCurrent: goods.id === row.id,
  }, () => pickHome("stored", goods.id))));
  writeHead("stored-head", row.name);
  byId("stored-note").hidden = home.canFetch;
  storedDeal.show(home.canFetch ? row : null);
}

function homeSections() {
  return [home.lodgings.length && "mine", "free", home.stored.length && "stored"].filter(Boolean);
}

function showHome(data) {
  home = data;
  const sections = homeSections();
  if (!sections.includes(homeSection)) homeSection = sections[0];
  byId("purse").textContent = t("purse", { balance: coins(home.balance), cash: count(home.cash) });
  showBookmarks(book, sections);
  showMine();
  showFree();
  showStored();
  showSpread(book, homeSection);
  redrawPeople();
}

function turnHome(section) {
  homeSection = section;
  showSpread(book, section);
}

function leaveHome() {
  home = null;
  homeSection = "";
  Object.assign(homePicks, { mine: 0, free: 0, stored: 0 });
}

byId("stored-deal").after(buildPageSigil(8));
