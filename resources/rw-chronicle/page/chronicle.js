// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SECTIONS = [
  { id: "own", rune: CHRONICLE_RUNE, text: "sections.own" },
  { id: "others", rune: OTHERS_RUNE, text: "sections.others" },
];
const FOLLOWS_PLACE = ["show", "remove"];
const LEAF_KEYS = { ArrowLeft: -1, ArrowRight: 1 };

const book = byId("book");
let current = null;
let isOpen = false;
let isFirstOpening = true;
let isChoosing = false;
let wantsChoice = false;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function act(action, more) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  dispatch("do", { action, ...more });
}

function leaveJournal() {
  if (isOpen) dispatch("close", {});
}

function showNearby({ isOwn, nearby, metres }) {
  if (!isOwn) return;
  const distance = metres.toLocaleString(textCode);
  byId("nearby-hint").textContent = nearby.length ? t("nearby.choose") : t("nearby.nobody", { metres: distance });
  refill(byId("people"), nearby.map(({ id, name }) => buildEntry({ id: `person-${id}`, name }, () => act("read", { characterId: id }))));
  fillBlank(byId("nearby-blank"), t(nearby.length ? "nearby.shown" : "nearby.waiting"), OTHERS_RUNE);
}

function showSection() {
  const isWithOthers = isChoosing || !current.isOwn;
  byId("others").hidden = current.isOwn;
  showSpread(book, isWithOthers ? "others" : "own", isChoosing ? "nearby" : "journal");
}

function show(view, keepsPlace = false) {
  current = view;
  showSection();
  showPerson(view);
  showWriting(view);
  showEntries(view, keepsPlace);
  showNearby(view);
}

function chooseNearby() {
  if (current.isOwn) {
    isChoosing = true;
    showSection();
    act("turn", { schoolYear: current.chapter });
    return;
  }
  wantsChoice = true;
  act("own");
}

function chooseOwn() {
  if (!current.isOwn) {
    wantsChoice = false;
    act("own");
    return;
  }
  isChoosing = false;
  show(current);
}

function chooseSection(id) {
  if (isBookBusy(book)) return;
  if (id === "own") {
    if (isChoosing || !current.isOwn) chooseOwn();
    return;
  }
  if (!isChoosing) chooseNearby();
}

function openJournal({ locale, texts, view }) {
  const intro = isFirstOpening ? "long" : "short";
  setTexts(locale, texts);
  if (isOpen) restBook(book);
  setBookBusy(book, false);
  isOpen = true;
  isFirstOpening = false;
  isChoosing = false;
  resetWriting(view.notes);
  byId("desk").hidden = false;
  playIntro(book, intro);
  show(view);
  sealBurst(book, { count: 24, force: 1.4 });
  loadFonts().then(() => {
    if (current !== view) return;
    findChapter();
    toNewest();
  });
}

function turnWithin(before, wasChoosing) {
  const isOther = before.owner.id !== current.owner.id;
  if (isOther && !current.isOwn) turnPage(book, true);
  else if (isOther && wasChoosing !== isChoosing && isChoosing) turnPage(book, false);
  else if (!isOther && before.chapter !== current.chapter) turnPage(book, (current.chapter ?? 0) > (before.chapter ?? 0));
}

function updateJournal({ action, text, view }) {
  if (!isOpen || !current) return;
  const before = current;
  const wasChoosing = isChoosing;
  setBookBusy(book, false);
  if (action === "read") isChoosing = false;
  if (action === "own") isChoosing = wantsChoice;
  if (action === "note") finishWriting();
  show(view, FOLLOWS_PLACE.includes(action));
  turnWithin(before, wasChoosing);
  if (action === "note") sealBurst(book, { count: 36, force: 2.2 });
  if (text) showToast("success", text);
}

function refuse({ text }) {
  setBookBusy(book, false);
  if (!isOpen) return;
  refuseOnBook(book);
  showToast("error", text);
}

function closeJournal() {
  isOpen = false;
  restBook(book);
  current = null;
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("desk").hidden = true;
}

function pressKey(event) {
  if (!isOpen) return;
  if (event.key === "Escape") {
    event.preventDefault();
    if (!liftSlip(book)) leaveJournal();
    return;
  }
  if (event.target === lineField || isChoosing) return;
  if (LEAF_KEYS[event.key]) leafThrough(LEAF_KEYS[event.key]);
}

setUpBook(book, { sections: SECTIONS, label: "sections.label", onChoose: chooseSection });
for (const id of ["chapters", "entries", "people"]) walkByArrows(byId(id), ".entry");
byId("others").addEventListener("click", chooseNearby);
byId("look-again").addEventListener("click", () => act("turn", { schoolYear: current.chapter }));
byId("close").addEventListener("click", leaveJournal);
window.addEventListener("keydown", pressKey);

fromGame("rw-chronicle:open", openJournal);
fromGame("rw-chronicle:view", updateJournal);
fromGame("rw-chronicle:close", closeJournal);
fromGame("rw-chronicle:refusal", refuse);
toGame("ready", {});
