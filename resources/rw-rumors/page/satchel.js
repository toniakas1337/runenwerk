// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let noteForm = null;
let noteChosen = 0;
let slipping = 0;

function chooseNote(id) {
  noteChosen = id;
  showNotes();
  if (current.notes.find((note) => note.id === id)?.isUnread) order({ action: "read", id });
}

function askTear(id) {
  askOnSlip(book, { side: "left", title: t("notes.tear"), text: t("notes.tearSure"), yes: t("notes.tearDo"), no: t("back") }, () => order({ action: "tear", id }));
}

function layPeople(id) {
  const { people } = current;
  const list = build("div", "page-scroll takers");
  list.append(...people.map((person) => buildEntry({ id: `person-${person.id}`, name: person.name }, () => order({ action: "hand", id, to: person.id }))));
  laySlip(book, "left", t("notes.slip"), [
    buildPageHead(t("notes.slip")),
    build("p", "", people.length ? t("notes.slipHint") : t("notes.slipNobody", { metres: limits.slipMetres.toLocaleString(textCode) })),
    ...(people.length ? [softenEdges(walkByArrows(list, ".entry"))] : []),
    buildDeeds(buildDeed("button quiet", "notes.lookAgain", () => order({ action: "look" })), buildDeed("button quiet", "back", () => liftSlip(book))),
  ], () => (slipping = 0));
  slipping = id;
}

function showNote(note) {
  const { id, isOwn } = note;
  writePageHead(byId("note-head"), t(isOwn ? "notes.own" : "notes.found"));
  refill(byId("note-body"), [
    buildSheet(note),
    buildDeeds(
      buildDeed("button", "notes.lay", () => order({ action: "lay", id })),
      buildDeed("button", "notes.slip", () => layPeople(id)),
    ),
    buildDeeds(
      buildDeed("button quiet", "notes.door", () => order({ action: "lay", id, isUnderDoor: true })),
      buildDeed("button quiet", "notes.tear", () => askTear(id)),
      !isOwn && buildDeed("button quiet risky", "report.do", () => askReport(id, "left")),
    ),
    build("p", "remark deed-hint", t("notes.layHint", { time: howLong(limits.noteHours) })),
  ]);
}

function showNoteForm({ ban }) {
  writePageHead(byId("note-head"), t("notes.new"), ban ? "" : t("notes.newHint"));
  keepOrFill(byId("note-body"), ban ? [buildBan(ban)] : [noteForm.el]);
}

function showNotes() {
  const { notes } = current;
  const chosen = notes.find(({ id }) => id === noteChosen);
  noteChosen = chosen?.id ?? 0;
  fillList("note-list", notes.map((note) => buildEntry({
    id: `note-${note.id}`,
    name: note.isUnread ? t("notes.folded") : shorten(note.title || note.text),
    remark: note.isUnread ? t("notes.unread") : note.signature || t(note.isOwn ? "notes.yours" : "sheet.unsigned"),
    isUnseen: note.isUnread,
    isCurrent: note.id === noteChosen,
  }, () => chooseNote(note.id))), t("notes.none"));
  byId("note-new").setAttribute("aria-pressed", String(!chosen));
  if (chosen) showNote(chosen);
  else showNoteForm(current);
  if (slipping && slipping === noteChosen) layPeople(slipping);
  else if (slipping) liftSlip(book);
}

function settleNotes(chosen) {
  if (!chosen) return;
  noteForm.reset();
  noteChosen = chosen;
}

function setUpNotes() {
  noteForm = buildWriting("note", "write");
  noteChosen = 0;
}

byId("note-new").addEventListener("click", () => {
  chooseNote(0);
  if (!current.ban) noteForm.focus();
});
walkByArrows(byId("note-list"), ".entry");
