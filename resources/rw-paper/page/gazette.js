// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHEET_TURN_MS = 420;
const SHEETS_MAX = 40;
const ROD_RUNES = [0, 3, 7, 11, 5, 9];

let gazette = null;

function buildMasthead({ number, name, motto, dateline }) {
  const head = build("header", "masthead");
  const line = build("p", "masthead-line");
  line.append(build("span", "", t("issues.number", { number })), build("span", "", motto), build("span", "", dateline));
  head.append(build("h1", "", name), line);
  return head;
}

function buildRunningHead({ name, dateline }, pageNumber) {
  const head = build("header", "running-head");
  head.append(build("span", "", t("reader.pageNumber", { number: pageNumber })), build("strong", "", name), build("span", "", dateline));
  return head;
}

function buildLead({ headline, byline }) {
  const lead = build("div", "lead");
  lead.append(build("h2", "", headline), build("p", "print-byline", byline));
  return lead;
}

function buildIndex(articles) {
  const index = build("div", "index");
  const list = build("ol");
  list.append(...articles.map(({ headline }) => {
    const row = build("li");
    row.append(build("span", "", headline), build("em", "", "1"));
    return row;
  }));
  index.append(build("h3", "", t("reader.index")), list);
  return index;
}

function buildColophon() {
  const colophon = build("footer", "colophon");
  colophon.append(shape("svg", { viewBox: "-40 -40 80 80", "aria-hidden": "true" }, [
    shape("circle", { r: 36 }),
    shape("circle", { r: 20 }),
    runeWreath(28, 12, 0.4),
    shape("path", { class: "glint", d: glintPath(0, 0, 12) }),
  ]), build("p", "", t("reader.colophon")));
  return colophon;
}

function buildSheet(...parts) {
  const sheet = build("article", "sheet");
  const area = build("div", "columns");
  sheet.append(...parts, area);
  byId("newsprint").replaceChildren(sheet);
  return { sheet, area };
}

function numberIndex(sheets, index, articles) {
  const pages = articles.map(({ headline }, position) => {
    if (!position) return 1;
    return sheets.findIndex((sheet) => [...sheet.querySelectorAll(".print-headline")].some((el) => el.textContent === headline)) + 1;
  });
  index.querySelectorAll("em").forEach((el, position) => {
    el.textContent = pages[position] || 1;
  });
}

function setIssue(issue) {
  const { articles } = issue;
  const [lead, ...others] = articles;
  const index = others.length ? buildIndex(articles) : null;
  const sheets = [];
  let rest = flowOf(articles);
  do {
    const isFront = !sheets.length;
    const { sheet, area } = buildSheet(...(isFront ? [buildMasthead(issue), buildLead(lead)] : [buildRunningHead(issue, sheets.length + 1)]));
    rest = pourPage(area, rest, isFront ? index : null);
    if (!rest.length) sheet.append(buildColophon());
    sheets.push(sheet);
  } while (rest.length && sheets.length < SHEETS_MAX);
  if (index) numberIndex(sheets, index, articles);
  return sheets;
}

function turnSheet(from, isForward) {
  if (isReducedMotion || !from) return;
  const flying = (isForward ? from : gazette.sheets[gazette.page]).cloneNode(true);
  flying.classList.add("flying");
  byId("newsprint").append(flying);
  const [start, end] = isForward ? [0, -96] : [-96, 0];
  flying.animate([{ transform: `perspective(240rem) rotateY(${start}deg)` }, { transform: `perspective(240rem) rotateY(${end}deg)` }], { duration: SHEET_TURN_MS, easing: "cubic-bezier(.4,.05,.4,1)", fill: "both" }).onfinish = () => flying.remove();
}

function showSheet(page) {
  const { sheets } = gazette;
  if (page < 0 || page >= sheets.length) return;
  const before = gazette.page;
  gazette = { ...gazette, page };
  byId("newsprint").replaceChildren(sheets[page]);
  if (before !== page) turnSheet(sheets[before], page > before);
  put("reader-page", t("reader.page", { page: page + 1, pages: sheets.length }));
  byId("reader-back").disabled = page === 0;
  byId("reader-forward").disabled = page === sheets.length - 1;
}

function readerNote({ isPreview, retracted }) {
  if (isPreview) return t("reader.preview");
  return retracted ? plural("reader.retracted", retracted) : "";
}

function layOutGazette() {
  if (!gazette) return;
  const { issue, page } = gazette;
  const sheets = setIssue(issue);
  gazette = { issue, sheets, page: Math.min(page, sheets.length - 1) };
  showSheet(gazette.page);
}

function openGazette(issue) {
  gazette = { issue, sheets: [], page: 0 };
  byId("reading").hidden = false;
  byId("reader-issues").hidden = issue.isPreview;
  byId("reader-write").hidden = issue.isPreview;
  byId("reader-report").hidden = issue.isPreview;
  put("reader-note", readerNote(issue));
  layOutGazette();
  document.fonts.ready.then(() => {
    if (gazette?.issue === issue) layOutGazette();
  });
  playIntro(byId("reading"), "short");
}

function closeGazette() {
  gazette = null;
  byId("reading").hidden = true;
  byId("reading").classList.remove("open");
  byId("newsprint").replaceChildren();
}

function layDownGazette() {
  if (isBookBusy(book)) return;
  if (current) order({ action: "layDown" });
  else leavePaper();
}

function buildRod() {
  const caps = [[14, 1], [866, -1]].map(([y, side]) => shape("g", { transform: `translate(30 ${y}) scale(1 ${side})` }, [
    shape("circle", { class: "rod-cap", r: 13 }),
    shape("rect", { class: "rod-cap", x: -17, y: 10, width: 34, height: 9, rx: 3 }),
    shape("rect", { class: "rod-cap", x: -14, y: 23, width: 28, height: 26, rx: 2 }),
  ]));
  const runes = ROD_RUNES.map((rune, index) => shape("path", { class: "rod-rune", transform: `translate(20 ${150 + index * 110}) scale(1.25)`, d: RUNES[rune] }));
  byId("rod").append(shape("rect", { class: "rod-wood", x: 18, y: 30, width: 24, height: 820, rx: 6 }), shape("path", { class: "rod-grain", d: "M24 70V810M31 60V820M37 80V800" }), ...runes, ...caps);
}

buildRod();
byId("reader-back").addEventListener("click", () => showSheet(gazette.page - 1));
byId("reader-forward").addEventListener("click", () => showSheet(gazette.page + 1));
for (const id of ["reader-issues", "reader-report"]) byId(id).addEventListener("click", () => order({ action: "turn", section: "issues", id: gazette.issue.id }));
byId("reader-write").addEventListener("click", () => order({ action: "turn", section: "mine" }));
byId("reader-leave").addEventListener("click", layDownGazette);
window.addEventListener("resize", layOutGazette);
