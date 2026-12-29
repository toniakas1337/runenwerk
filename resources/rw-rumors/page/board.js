// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BOARD_BOX = "0 0 1500 880";
const BOARD_CORNERS = ["", "translate(1500 0) scale(-1 1)", "translate(0 880) scale(1 -1)", "translate(1500 880) scale(-1 -1)"];
const BOARD_RUNES = [3, 8, 0, 5, 9, 2, 6, 1, 7, 4];
const BOARD_RUNE_GAP = 34;

let noticeForm = null;
let noticeChosen = 0;
let isWriting = false;
let isAsking = false;

function buildCorner(placement) {
  return shape("g", { transform: placement }, [
    shape("path", { class: "fitting-metal", d: FITTING_PATH, fill: "url(#board-metal)" }),
    ...FITTING_LINES.map((d) => shape("path", { class: "fitting-line", d })),
    shape("circle", { class: "fitting-rivet", cx: 19, cy: 19, r: 4.4 }),
  ]);
}

function buildBoardFrame() {
  const start = 1440 - BOARD_RUNES.length * BOARD_RUNE_GAP;
  return shape("svg", { viewBox: BOARD_BOX, "aria-hidden": "true" }, [
    shape("defs", {}, [buildTone("board-metal", false, [[0, "var(--rw-gold-light)"], [0.5, "var(--rw-gold)"], [1, "var(--rw-gold-deep)"]])]),
    shape("rect", { class: "board-wood", x: 4, y: 4, width: 1492, height: 872, rx: 10 }),
    shape("rect", { class: "board-line", x: 14, y: 14, width: 1472, height: 852, rx: 6 }),
    shape("rect", { class: "board-cloth", x: 30, y: 30, width: 1440, height: 820 }),
    shape("rect", { class: "board-line", x: 30, y: 30, width: 1440, height: 820 }),
    shape("path", { class: "board-line faint", d: "M1000 60V812" }),
    shape("g", { class: "rune" }, BOARD_RUNES.map((rune, index) => shape("path", { d: RUNES[rune], transform: `translate(${start + index * BOARD_RUNE_GAP} 58)` }))),
    ...BOARD_CORNERS.map(buildCorner),
  ]);
}

function chooseNotice(id) {
  noticeChosen = id;
  isWriting = id === 0;
  isAsking = false;
  showBoard();
}

function buildPinned(notice) {
  const { id, title, text, hand, signature, at, isFresh } = notice;
  const button = build("button", `pinned sheet ${hand}`);
  button.type = "button";
  button.dataset.key = `notice-${id}`;
  button.setAttribute("aria-current", String(id === noticeChosen));
  button.append(build("i", "slip-pin"), build("span", "sheet-title", title), build("span", "sheet-text", text), build("span", "sheet-name", signature || t("sheet.unsigned")), build("span", isFresh ? "sheet-day fresh" : "sheet-day", ago(at)));
  button.addEventListener("click", () => chooseNotice(id));
  return setVars(button, { tilt: tiltOf(id) });
}

function buildScrap(_, index) {
  const scrap = build("div", "scrap");
  scrap.append(build("i", "slip-pin"), build("p", "", t("board.scrap")));
  return setVars(scrap, { tilt: tiltOf(index + 3) });
}

function stopAsking() {
  isAsking = false;
  showBoard();
}

function askOnBoard(key, action, id) {
  const box = build("div", "inline-form");
  const keep = buildDeed("button quiet", "back", stopAsking);
  isAsking = true;
  box.append(build("p", "", t(`board.${key}Sure`)), buildDeeds(buildDeed("button warning", `board.${key}Do`, () => {
    isAsking = false;
    order({ action, id });
  }), keep));
  byId("board-deeds").replaceChildren(box);
  keep.focus({ preventScroll: true });
}

function reportNotice(id) {
  const report = buildReport(id, stopAsking);
  isAsking = true;
  byId("board-deeds").replaceChildren(report.el);
  report.focus();
}

function showNotice(notice) {
  const { id, isOwn } = notice;
  refill(byId("board-read"), [buildSheet(notice)]);
  if (isAsking) return;
  byId("board-deeds").replaceChildren(buildDeeds(
    isOwn && buildDeed("button", "board.unpin", () => askOnBoard("unpin", "unpin", id)),
    !isOwn && current.isWarden && buildDeed("button", "board.confiscate", () => askOnBoard("confiscate", "confiscate", id)),
    !isOwn && buildDeed("button quiet risky", "report.do", () => reportNotice(id)),
  ));
}

function showNoticeForm({ ban, isFull }) {
  const blocked = ban ? buildBan(ban) : isFull && build("p", "", t("board.fullHint"));
  if (!blocked && byId("board-read").contains(noticeForm.el)) return;
  refill(byId("board-read"), [buildPageHead(t("board.write"), blocked ? "" : t("board.writeHint", { time: howLong(limits.boardHours) })), blocked || noticeForm.el]);
  byId("board-deeds").replaceChildren();
}

function showInvitation() {
  refill(byId("board-read"), [build("p", "page-empty", t(current.notices.length ? "board.choose" : "board.none"))]);
  byId("board-deeds").replaceChildren();
}

function showBoard() {
  const { title, notices, scraps, isFull } = current;
  const chosen = isWriting ? null : notices.find(({ id }) => id === noticeChosen);
  if (!chosen) isAsking = false;
  noticeChosen = chosen?.id ?? 0;
  put("board-title", title);
  put("board-state", isFull ? t("board.full") : plural("board.count", notices.length));
  refill(byId("board-sheets"), [...notices.map(buildPinned), ...Array.from({ length: scraps }, buildScrap)]);
  byId("board-write").setAttribute("aria-pressed", String(isWriting));
  if (chosen) showNotice(chosen);
  else if (isWriting) showNoticeForm(current);
  else showInvitation();
}

function settleBoard(chosen) {
  isAsking = false;
  if (!chosen) return;
  noticeForm.reset();
  noticeChosen = chosen;
  isWriting = false;
}

function setUpBoard() {
  noticeForm = buildWriting("notice", "pin");
  noticeChosen = 0;
  isWriting = false;
  isAsking = false;
}

byId("board-frame").append(buildBoardFrame());
byId("board-write").addEventListener("click", () => {
  chooseNotice(0);
  if (byId("board-read").contains(noticeForm.el)) noticeForm.focus();
});
for (const id of ["board-sheets", "board-read"]) softenEdges(byId(id));
walkByArrows(byId("board-sheets"), ".pinned");
