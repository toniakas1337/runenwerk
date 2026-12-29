// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SCROLL_SHARE = 0.85;

let openEntry = null;

function formatDay(at) {
  return new Date(at).toLocaleDateString(textCode, { day: "numeric", month: "long" });
}

function formatFullDay(at) {
  return new Date(at).toLocaleDateString(textCode, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function rowKey(id) {
  return `entry-${id}`;
}

function markOpenEntry() {
  for (const row of byId("entries").querySelectorAll(".entry")) {
    row.setAttribute("aria-current", String(openEntry !== null && row.dataset.key === rowKey(openEntry)));
  }
}

function forgetEntry() {
  openEntry = null;
  markOpenEntry();
}

function askToRemove(entry) {
  askOnSlip(book, {
    side: "left",
    title: t("entry.sure"),
    text: t("entry.warning", { text: entry.text }),
    yes: t("entry.removeNow"),
    no: t("entry.keep"),
  }, () => act("remove", { id: entry.id }));
}

function buildEntryActions(entry) {
  const actions = build("div", "page-actions");
  if (current.isOwn) {
    const label = t(entry.isPublic ? "entry.hide" : "entry.show");
    actions.append(buildSlipButton("button", label, () => act("show", { id: entry.id, isPublic: !entry.isPublic })));
  }
  if (current.canRemove) {
    const remove = buildSlipButton("button quiet risky", t("entry.remove"), () => askToRemove(entry));
    remove.dataset.key = rowKey(entry.id);
    actions.append(remove);
  }
  actions.append(buildSlipButton("button quiet", t("putAway"), () => liftSlip(book)));
  return actions;
}

function layEntry(entry) {
  const day = formatFullDay(entry.at);
  const state = current.isOwn ? t(entry.isPublic ? "entry.public" : "entry.secret") : "";
  laySlip(book, "left", `${day}: ${entry.text}`, [
    buildPageHead(day, state),
    build("p", "told", entry.text),
    buildEntryActions(entry),
  ], forgetEntry);
  openEntry = entry.id;
  markOpenEntry();
}

function followOpenEntry({ entries }) {
  if (openEntry === null) return;
  const entry = entries.find(({ id }) => id === openEntry);
  if (entry) layEntry(entry);
  else liftSlip(book);
}

function buildMoment(entry, canOpen) {
  const words = { id: rowKey(entry.id), lead: formatDay(entry.at), name: entry.text, value: entry.isPublic ? "" : t("entry.private") };
  if (!canOpen) {
    const line = buildLine(words);
    line.prepend(buildSeal(entry.kind));
    return line;
  }
  const row = build("li");
  const button = buildEntry(words, () => layEntry(entry));
  button.prepend(buildSeal(entry.kind));
  row.append(button);
  return row;
}

function showChapterHead({ chapters, chapter }) {
  const index = chapters.findIndex(({ schoolYear }) => schoolYear === chapter);
  const entry = chapters[index];
  byId("chapter").textContent = entry ? chapterTitle(entry) : t("firstPage");
  byId("chapter-remark").textContent = entry
    ? t("chapterRemark", { number: roman(index + 1), amount: plural("contentsAmount", entry.amount) })
    : "";
}

function toNewest() {
  byId("entries").scrollTop = byId("entries").scrollHeight;
}

function showEntries(view, keepsPlace) {
  const { entries, isOwn, canRemove } = view;
  const list = byId("entries");
  const isEmpty = entries.length === 0;
  showChapterHead(view);
  list.hidden = isEmpty;
  byId("empty").hidden = !isEmpty;
  if (isEmpty) fillBlank(byId("empty"), t(isOwn ? "empty.own" : "empty.other"), CHRONICLE_RUNE);
  refill(list, entries.map((entry) => buildMoment(entry, isOwn || canRemove)));
  if (!keepsPlace) toNewest();
  followOpenEntry(view);
}

function leafThrough(step) {
  const list = byId("entries");
  list.scrollBy({ top: step * list.clientHeight * SCROLL_SHARE, behavior: isReducedMotion ? "auto" : "smooth" });
}
