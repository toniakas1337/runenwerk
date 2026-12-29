// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SEARCH_MS = 350;
const TITLE_MIN = 2;
const TITLE_MAX = 32;

const newStall = buildField("fields.title", "staff.create", createStall);
const newName = buildField("fields.newName", "home.renameDo", renameAnimal);
const nameSigil = buildPageSigil(5);

let staffData = null;
let staffSection = "";
let pickedStall = 0;
let pickedAnimal = 0;
let searchTimer = 0;

function createStall(text) {
  const title = text.trim();
  if (title.length < TITLE_MIN) newStall.complain(t("errors.title", { min: TITLE_MIN, max: TITLE_MAX }));
  else order({ action: "createShop", title });
}

function renameAnimal(text) {
  const { name, error } = readName(text, staffData.name);
  if (error) newName.complain(error);
  else order({ action: "rename", id: pickedAnimal, name });
}

function pickStall(id) {
  pickedStall = id;
  newStall.complain("");
  showStalls(staffData);
}

function pickAnimal({ id, name }) {
  pickedAnimal = id;
  newName.set(name);
  showNames(staffData);
}

function askRemoval() {
  const { id, title } = staffData.shops.find((shop) => shop.id === pickedStall);
  askOnSlip(book, { side: "left", title, text: t("staff.removeSure"), yes: t("staff.removeDo"), no: t("back") }, () => order({ action: "removeShop", id }));
}

function showStalls({ shops }) {
  const stall = shops.find(({ id }) => id === pickedStall);
  if (!stall) pickedStall = 0;
  const rows = shops.map(({ id, title, area }) => buildEntry({ id: `stall-${id}`, name: title, remark: area, isCurrent: id === pickedStall }, () => pickStall(id)));
  refill(byId("stall-list"), [buildEntry({ id: "stall-new", name: t("staff.new"), isCurrent: !stall }, () => pickStall(0)), ...rows]);
  put("stall-name", stall ? stall.title : t("staff.new"));
  put("stall-area", stall ? stall.area : "");
  put("stall-hint", t(stall ? "staff.shopHint" : "staff.newHint"));
  byId("stall-new").hidden = Boolean(stall);
  byId("stall-old").hidden = !stall;
}

function showNames({ animals, search, name: limits }) {
  const animal = animals.find(({ id }) => id === pickedAnimal);
  if (!animal) pickedAnimal = 0;
  fillList("name-list", animals.map((pet) => buildEntry({ id: `animal-${pet.id}`, name: pet.name, remark: t("home.belongs", pet), isCurrent: pet.id === pickedAnimal }, () => pickAnimal(pet))), t(search ? "staff.noHits" : "staff.noAnimals"));
  put("animal-name", animal ? animal.name : t("home.rename"));
  put("animal-owner", animal ? t("home.belongs", animal) : "");
  put("animal-hint", animal ? t("staff.renameHint") : animals.length ? t("staff.chooseAnimal") : "");
  newName.entry.maxLength = limits.max;
  byId("animal-form").hidden = !animal;
  nameSigil.toggleAttribute("hidden", Boolean(animal));
}

function staffSections({ canShops, canNames }) {
  return [...(canShops ? ["stalls"] : []), ...(canNames ? ["names"] : [])];
}

function turnStaff(section) {
  staffSection = section;
  showSpread(book, section);
}

function showStaff(data) {
  const sections = staffSections(data);
  staffData = data;
  if (!sections.includes(staffSection)) [staffSection] = sections;
  if (data.canShops) showStalls(data);
  if (data.canNames) showNames(data);
  showBookmarks(book, sections.length > 1 ? sections : []);
  showSpread(book, staffSection);
}

function searchAnimals() {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    if (isBookBusy(book)) searchAnimals();
    else if (staffData) order({ action: "search", text: byId("search").value.trim() });
  }, SEARCH_MS);
}

function leaveStaff() {
  window.clearTimeout(searchTimer);
  staffData = null;
  staffSection = "";
  pickedStall = 0;
  pickedAnimal = 0;
  byId("search").value = "";
  newStall.set("");
}

newStall.entry.maxLength = TITLE_MAX;
byId("stall-new").append(newStall.part);
byId("animal-form").append(newName.part);
byId("name-sheet").append(nameSigil);
byId("stall-remove").addEventListener("click", askRemoval);
byId("search").addEventListener("input", searchAnimals);
for (const id of ["stall-list", "name-list"]) walkByArrows(byId(id), ".entry");
