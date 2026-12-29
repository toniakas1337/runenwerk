// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HERE = ["shoulder", "follow", "waiting", "coming"];
const SHOWN = ["shoulder", "follow", "waiting"];
const WALKING = ["follow", "waiting"];
const MEDALLION_RIM = 98;
const SATIETY_RADIUS = 77;
const FULL_CIRCLE = 359.9;

const satietyArc = shape("path", { class: "satiety" });
const medallionPet = shape("g", { class: "portrait" });

let homeData = null;
let homeSection = "pet";
let giftFor = 0;
let renaming = null;

function showSatiety(percent) {
  satietyArc.setAttribute("d", percent > 0 ? arcPath(SATIETY_RADIUS, 0, (FULL_CIRCLE * percent) / 100) : "");
}

function buildPlace(place, chosen) {
  const level = buildLevel(t(`places.${place}`), "");
  level.dataset.key = place;
  level.setAttribute("aria-checked", String(place === chosen));
  level.addEventListener("click", () => order({ action: "place", place }));
  return level;
}

function showBearing({ kind, name, kindName, state, mood, satiety }) {
  const sheet = byId("bearing");
  put("pet-name", name);
  put("pet-kind", kindName);
  put("pet-state", t(`states.${state}`, { name }));
  put("pet-mood", state === "starving" ? "" : t(`moods.${mood}`, { name }));
  drawAnimal(medallionPet, kind);
  showSatiety(satiety);
  sheet.dataset.mood = mood;
  sheet.classList.toggle("away", !HERE.includes(state));
}

function showDeeds({ pet, name }) {
  put("company", pet.state === "starving" ? "" : t(pet.isOut ? "home.dismiss" : "home.call"));
  put("waiting", WALKING.includes(pet.state) ? t(pet.state === "waiting" ? "home.goOn" : "home.wait") : "");
  byId("place").hidden = pet.places.length < 2;
  refill(byId("places"), pet.places.map((place) => buildPlace(place, pet.place)));
  byId("introduce").disabled = !SHOWN.includes(pet.state);
  byId("rename").disabled = pet.renameIn > 0;
  put("rename-hint", pet.renameIn > 0 ? plural("home.renameWait", pet.renameIn) : plural("home.renameHint", name.renameDays));
}

function showFood({ food, pet }) {
  put("food-hint", food.length ? t("home.foodHint", { name: pet.name }) : "");
  fillList("food", food.map(({ item, name, amount }) => buildEntry({ id: item, name, value: `${amount} ×` }, () => order({ action: "feed", item }))), t("home.noFood"), 8);
}

function askGift({ id, name }) {
  const values = { name: homeData.pet.name, taker: name };
  askOnSlip(book, { side: "right", title: t("home.give"), text: t("home.giveSure", values), yes: t("home.giveDo"), no: t("back") }, () => order({ action: "give", to: id }));
  giftFor = id;
}

function showGift({ pet, people, metres }) {
  const isOut = pet.state === "post";
  const rows = isOut ? [] : people.map((person) => buildEntry({ id: `person-${person.id}`, name: person.name }, () => askGift(person)));
  put("give-hint", rows.length ? t("home.giveHint") : "");
  fillList("people", rows, isOut ? t("home.giveLater") : t("home.giveNobody", { metres }), 3);
}

function showStrangers(id, animals) {
  fillList(id, animals.map(({ name, kind, owner }) => buildLine({ name, remark: t("home.belongs", { kind, owner }) })), t("home.nobodyNear"));
}

function askNewName() {
  const { pet, name: limits } = homeData;
  renaming = buildField("fields.newName", "home.renameDo", (text) => {
    const { name, error } = readName(text, limits);
    if (error) renaming.complain(error);
    else order({ action: "rename", name });
  });
  renaming.entry.maxLength = limits.max;
  renaming.set(pet.name);
  renaming.part.querySelector(".page-actions").append(buildSlipButton("button quiet", t("back"), () => liftSlip(book)));
  laySlip(book, "right", t("home.rename"), [buildPageHead(t("home.rename")), renaming.part], () => (renaming = null));
  renaming.entry.focus({ preventScroll: true });
  renaming.entry.select();
}

function liftStaleSlip({ pet, people }) {
  const isGiftStale = giftFor && (pet?.state === "post" || !people.some(({ id }) => id === giftFor));
  if (!pet || isGiftStale || (renaming && pet.renameIn > 0)) liftSlip(book);
  if (isGiftStale) giftFor = 0;
}

function turnHome(section) {
  homeSection = section;
  giftFor = 0;
  showHome(homeData);
}

function showHome(data) {
  const { pet, animals } = data;
  homeData = data;
  liftStaleSlip(data);
  if (!pet) {
    homeSection = "pet";
    showStrangers("strangers", animals);
    showBookmarks(book, []);
    showSpread(book, "pet", "none");
    return;
  }
  showBearing(pet);
  showDeeds(data);
  showFood(data);
  showGift(data);
  showStrangers("animals", animals);
  showBookmarks(book, ["pet", "near"]);
  showSpread(book, homeSection);
}

function leaveHome() {
  homeData = null;
  homeSection = "pet";
  giftFor = 0;
}

byId("medallion").append(rim(MEDALLION_RIM), shape("circle", { class: "satiety-track", r: SATIETY_RADIUS }), satietyArc, medallionPet);
drawAnimal(byId("paw"), "paw");
byId("company").addEventListener("click", () => order({ action: homeData.pet.isOut ? "dismiss" : "call" }));
byId("waiting").addEventListener("click", () => order({ action: "wait" }));
byId("introduce").addEventListener("click", () => order({ action: "introduce" }));
byId("rename").addEventListener("click", askNewName);
for (const id of ["food", "people"]) walkByArrows(byId(id), ".entry");
