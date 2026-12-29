// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let readTimer = 0;

function letFinish(isAllowed) {
  byId("finish").disabled = !isAllowed;
  byId("finish").textContent = t(isAllowed ? "tome.finish" : "tome.wait");
}

function showBook(view) {
  window.clearTimeout(readTimer);
  drawSigil(byId("book-sigil"), seedOf(view.id));
  byId("book-title").textContent = view.title;
  fillLine("book-about", view.about);
  byId("book-known").hidden = !view.isDone;
  byId("book-text").replaceChildren(...view.pages.map((text) => build("p", "", text)));
  byId("book-text").scrollTop = 0;
  byId("finish").hidden = view.isDone;
  letFinish(view.leastMs <= 0);
  if (view.leastMs > 0) readTimer = window.setTimeout(() => letFinish(true), view.leastMs);
}

function buildRead(book) {
  const item = build("li");
  const isForbidden = book.kind === "forbidden";
  const state = book.isDone ? t("shelf.done") : t("shelf.progress", { done: book.sittings, needed: book.needed });
  item.append(build("strong", "", book.title), build("i", "leader"), build("span", "remark", isForbidden ? state : ""));
  return item;
}

function showReadBooks({ books }) {
  for (const [kind, blank] of [["forbidden", "list-no-forbidden"], ["open", "list-no-open"]]) {
    const rows = books.filter((book) => book.kind === kind).map(buildRead);
    byId(`list-${kind}`).replaceChildren(...rows);
    byId(`list-${kind}`).hidden = !rows.length;
    byId(blank).hidden = rows.length > 0;
  }
}

byId("finish").addEventListener("click", () => order({ action: "finish" }));
