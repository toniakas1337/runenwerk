// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHELF_KINDS = ["open", "forbidden"];

let staffView = null;
let staffChapter = "";
let pickedShelf = 0;
let newKind = "open";

function buildShelfRow(shelf) {
  const item = build("li");
  const pick = build("button", "pick");
  pick.type = "button";
  pick.append(build("strong", "", shelf.title), build("span", "remark", `${t(`staff.${shelf.kind}`)}, ${shelf.area}`));
  pick.addEventListener("click", () => {
    pickedShelf = shelf.id;
    showStaff(staffView);
  });
  if (shelf.id === pickedShelf) item.setAttribute("aria-current", "true");
  item.append(pick);
  return item;
}

function buildBookSwitch(book, shelf) {
  const step = book.kind === "forbidden" ? `${book.title}, ${t(`steps.${book.step}`)}` : book.title;
  const toggle = buildSwitch(step);
  setSwitch(toggle, shelf.books.includes(book.id));
  toggle.addEventListener("click", () => order({ action: "toggle", id: shelf.id, book: book.id }));
  return toggle;
}

function readerState({ status, sittings, needed, lastAt }) {
  const day = new Intl.DateTimeFormat(textCode, { dateStyle: "medium", timeStyle: "short" }).format(lastAt);
  return `${day}, ${t(`staff.${status}`, { done: sittings, needed })}`;
}

function buildReader(row) {
  const el = build("div", "reader");
  const words = build("p");
  words.append(build("strong", "", row.name), build("span", "remark", row.title), build("span", "remark", readerState(row)));
  el.append(words);
  if (row.status === "taken") return el;
  const take = build("button", "button quiet");
  take.type = "button";
  confirmTwice(take, "staff.take", () => order({ action: "take", characterId: row.characterId, book: row.book }));
  el.append(take);
  return el;
}

function fillStaffRows(rows) {
  const list = byId("staff-rows");
  const scrolled = list.scrollTop;
  list.hidden = !rows.length;
  list.replaceChildren(...rows);
  list.scrollTop = scrolled;
}

function showShelfBooks() {
  const shelf = staffView.shelves.find((one) => one.id === pickedShelf);
  fillLine("staff-title", shelf ? t("staff.books", { title: shelf.title }) : "");
  fillLine("staff-remark", shelf ? t("staff.booksRemark", { count: shelf.books.filter((id) => !id.startsWith("kind:")).length, max: staffView.maxBooks }) : "");
  fillStaffRows(shelf ? staffView.catalogue.filter((book) => book.kind === shelf.kind).map((book) => buildBookSwitch(book, shelf)) : []);
  byId("no-readers").hidden = true;
  byId("remove-shelf").hidden = !shelf;
}

function showReaders() {
  fillLine("staff-title", t("staff.readers"));
  fillLine("staff-remark", "");
  fillStaffRows(staffView.readers.map(buildReader));
  byId("no-readers").hidden = staffView.readers.length > 0;
  byId("remove-shelf").hidden = true;
}

function showKinds() {
  byId("kinds").replaceChildren(...SHELF_KINDS.map((kind) => {
    const level = buildLevel(t(`staff.${kind}`));
    level.setAttribute("aria-checked", String(kind === newKind));
    level.addEventListener("click", () => {
      newKind = kind;
      showKinds();
    });
    return level;
  }));
}

function pickNewest(view) {
  const known = staffView?.shelves.map((shelf) => shelf.id) ?? [];
  const fresh = staffView ? view.shelves.find((shelf) => !known.includes(shelf.id)) : null;
  if (fresh) byId("shelf-title").value = "";
  if (fresh || !view.shelves.some((shelf) => shelf.id === pickedShelf)) pickedShelf = (fresh ?? view.shelves[0])?.id ?? 0;
}

function showStaff(view) {
  pickNewest(view);
  staffView = view;
  if (!staffChapter) staffChapter = view.maySet ? "shelves" : "readers";
  const isShelves = staffChapter === "shelves";
  byId("to-shelves").hidden = !view.maySet;
  byId("to-readers").hidden = !view.mayTrace;
  byId("to-shelves").setAttribute("aria-pressed", String(isShelves));
  byId("to-readers").setAttribute("aria-pressed", String(!isShelves));
  byId("shelf-rows").replaceChildren(...view.shelves.map(buildShelfRow));
  byId("shelf-rows").hidden = !isShelves || !view.shelves.length;
  byId("no-shelves").hidden = !isShelves || view.shelves.length > 0;
  byId("new-shelf").hidden = !isShelves;
  byId("readers-remark").hidden = isShelves;
  showKinds();
  if (isShelves) showShelfBooks();
  else showReaders();
}

function turnTo(chapter) {
  staffChapter = chapter;
  showStaff(staffView);
}

function leaveStaff() {
  staffView = null;
  staffChapter = "";
  pickedShelf = 0;
}

byId("to-shelves").addEventListener("click", () => turnTo("shelves"));
byId("to-readers").addEventListener("click", () => turnTo("readers"));
byId("new-shelf").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = byId("shelf-title").value.trim();
  byId("field-title").classList.toggle("invalid", !title);
  if (title) order({ action: "create", title, kind: newKind });
  else showToast("error", t("staff.nameMissing"));
});
