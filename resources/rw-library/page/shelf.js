// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BOARD_SIZE = 8;
const LEATHERS = ["#4b1d22", "#1f3a33", "#22305a", "#4a3420", "#3a2350", "#5a4218", "#263f4d", "#47202f"];
const FORBIDDEN_LEATHERS = ["#1c1018", "#101a1c", "#17131f", "#221410"];

let shownShelf = null;
let pickedBook = "";

function buildSpine(book, index, isForbidden) {
  const seed = seedOf(book.id);
  const leathers = isForbidden ? FORBIDDEN_LEATHERS : LEATHERS;
  const spine = build("button", `spine${book.isDone ? " finished" : ""}${isForbidden ? " restless" : ""}`);
  spine.type = "button";
  spine.dataset.book = book.id;
  spine.setAttribute("aria-label", book.title);
  spine.append(build("span", "", book.title));
  spine.style.setProperty("--leather", leathers[seed % leathers.length]);
  spine.addEventListener("click", () => pickBook(book.id));
  return setVars(spine, { n: index, wide: 8.4 + (seed % 5) * 0.32, tall: 24.5 + (seed % 7) * 0.7 });
}

function buildBoards({ books, kind }) {
  return [0, 1].map((board) => {
    const row = build("div", "board");
    const part = books.slice(board * BOARD_SIZE, (board + 1) * BOARD_SIZE);
    row.append(...part.map((book, index) => buildSpine(book, board * BOARD_SIZE + index, kind === "forbidden")));
    return setVars(row, { shift: board * 1.5 });
  });
}

function shelfNote({ kind, isChained, lying, books }) {
  const titles = (isRead) => lying.filter((one) => one.isRead === isRead).map((one) => one.title).join(", ");
  if (titles(true)) return t("shelf.isRead", { titles: titles(true) });
  if (titles(false)) return t("shelf.lying", { titles: titles(false) });
  if (isChained) return t("shelf.chained");
  if (!books.length) return "";
  return t(kind === "forbidden" ? "shelf.awake" : "shelf.open");
}

function showNights({ kind, isDone, sittings, needed }) {
  const isForbidden = kind === "forbidden";
  byId("slip-nights").hidden = !isForbidden;
  byId("slip-nights").replaceChildren(...Array.from({ length: isForbidden ? needed : 0 }, (_, night) => buildMoon(night < sittings)));
  if (isDone) return fillLine("slip-progress", t("shelf.done"));
  if (!isForbidden) return fillLine("slip-progress", "");
  return fillLine("slip-progress", sittings ? t("shelf.progress", { done: sittings, needed }) : plural("shelf.nights", needed));
}

function showSlip(book) {
  const isForbidden = book?.kind === "forbidden";
  byId("slip").classList.toggle("blank", !book);
  fillLine("slip-step", book ? t(`steps.${book.step}`) : "");
  fillLine("slip-title", book?.title ?? "");
  fillLine("slip-about", book?.about ?? t(shownShelf.books.length ? "shelf.pick" : "shelf.empty"));
  document.querySelector("#slip .divider").hidden = !book;
  if (book) showNights(book);
  else for (const id of ["slip-nights", "slip-progress"]) byId(id).hidden = true;
  fillLine("slip-teaches", isForbidden ? t(book.isSpell ? "shelf.teaches" : "shelf.tells") : "");
  byId("take-out").textContent = t(book?.isDone ? "shelf.again" : "shelf.read");
  byId("take-out").hidden = !book || Boolean(book.reason);
  fillLine("slip-reason", book?.reason ?? "");
}

function pickBook(id) {
  const book = shownShelf.books.find((one) => one.id === id);
  if (pickedBook !== id) restart(byId("slip"), "changing");
  pickedBook = book ? id : "";
  for (const spine of document.querySelectorAll(".spine")) spine.setAttribute("aria-pressed", String(spine.dataset.book === pickedBook));
  showSlip(book);
}

function showShelf(view) {
  shownShelf = view;
  byId("case-title").textContent = view.title;
  byId("boards").replaceChildren(...buildBoards(view));
  byId("case").classList.toggle("chained", view.isChained);
  byId("case").classList.toggle("awake", view.kind === "forbidden" && !view.isChained);
  byId("chains").toggleAttribute("hidden", !view.isChained);
  fillLine("case-note", shelfNote(view));
  pickBook(pickedBook);
}

byId("take-out").addEventListener("click", () => order({ action: "read", book: pickedBook }));
