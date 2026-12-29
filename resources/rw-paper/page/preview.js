// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const [PREVIEW_VARIANT, PREVIEW_AMOUNT] = (window.location.hash.slice(1) || "paper").split("-");
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_RIGHTS = { role: "", isEditor: false, isChief: false, canPublish: false, canAppoint: false, canDismissChief: false, canModerate: false, canStands: false };
const PREVIEW_CHIEF = { ...PREVIEW_RIGHTS, role: "chief", isEditor: true, isChief: true, canPublish: true };
const PREVIEW_STAFF = { ...PREVIEW_RIGHTS, canAppoint: true, canDismissChief: true, canModerate: true, canStands: true };
const PREVIEW_LIMITS = {
  article: { headlineMin: 4, headlineMax: 90, bodyMin: 120, bodyMax: 6000, openMax: 5, perDay: 3 },
  penName: { isAllowed: true, max: 32, editorsSeeAuthor: false },
  remarkMax: 400,
  standTitle: { min: 2, max: 32 },
};
const PREVIEW_PEOPLE = ["Ada Finch", "Edmund Crowhurst", "Wilhelmina Persephone von Quillfeather-Stonebridge", "Hugo Lamprecht", "Tilda Moorhen"];
const PREVIEW_STORIES = [
  ["news", "Das Treppenhaus hat sich verzählt", "Ada Finch", `Am Dienstagabend standen vierzehn Schüler auf dem dritten Stock und kamen nicht mehr herunter. Die große Treppe hatte sich in Bewegung gesetzt, wie sie es jeden Abend tut, nur blieb sie diesmal auf halbem Weg stehen und rührte sich nicht mehr.

Was dann geschah, erzählen alle Beteiligten ein wenig anders. Sicher ist, dass Hugo Lamprecht mit gutem Zureden anfing, dass Tilda Moorhen ein Lied sang und dass die Treppe nach einer Dreiviertelstunde weiterfuhr, allerdings nach oben.

„Ich wollte nur mein Buch holen“, sagt ein Erstklässler, der seinen Namen nicht gedruckt sehen möchte. Er hat das Buch bis heute nicht. Dafür kennt er nun den Westturm, zwei Rüstungen mit Vornamen und eine Abkürzung zur Küche, die er uns leider nicht verraten will.

Der Hausmeister hat die Stufen am nächsten Morgen gezählt. Es sind hunderteinundvierzig, eine mehr als im letzten Jahr. Woher sie kommt, weiß niemand. Wer in einem anderen Treppenhaus eine Stufe vermisst, meldet sich bitte bei der Redaktion.

Bis die Sache geklärt ist, raten wir allen, vor dem Abendessen loszugehen, einen Apfel einzustecken und auf der überzähligen Stufe nicht stehen zu bleiben. Sie soll kitzlig sein.`],
  ["sport", "Unentschieden im Regen", "Edmund Crowhurst", `Wer am Samstag am Spielfeld war, ist vermutlich noch immer nass. Zwei Stunden lang flogen beide Mannschaften durch einen Regen, in dem man die eigene Besenspitze nicht sah, geschweige denn einen Ball.

Es stand lange sechzig zu sechzig. Dann stießen die beiden Sucher zusammen, entschuldigten sich höflich und stritten danach eine Viertelstunde darüber, wer zuerst da gewesen war. Als sie fertig waren, hatte sich das Spiel erledigt, denn es war dunkel.

Das Rückspiel ist in drei Wochen. Bringt Handtücher mit.`],
  ["gossip", "Wer füttert den Geist im zweiten Stock?", "Die Nachteule", `Seit Tagen liegt vor dem Klassenzimmer im zweiten Stock jeden Morgen ein Stück Kürbispastete, ordentlich auf einem Taschentuch. Der Geist, der dort wohnt, kann bekanntlich nichts essen. Er freut sich trotzdem.

Das Taschentuch trägt ein gesticktes W. Wir nennen keine Namen, wir zählen nur auf: Es gibt im Schloss neun Leute, auf die das passt, und einer davon hat neuerdings Krümel am Ärmel.`],
  ["gossip", "Die Eule, die nicht mehr zustellen will", "Tilda Moorhen", `Eine der Schuleulen sitzt seit Montag auf der Uhr über dem Eingang und nimmt keine Briefe mehr an. Wer ihr einen hinhält, bekommt ihn zurück, und zwar gefaltet.

Angeblich hat sie zuletzt elf Liebesbriefe am selben Tag zugestellt, alle von derselben Person und alle an verschiedene Empfänger. Da kann man schon einmal eine Pause brauchen.`],
  ["opinion", "Warum Hausaufgaben im Sitzen gemacht werden sollten", "Hugo Lamprecht", `In der Bibliothek ist eine neue Mode ausgebrochen. Immer mehr Schüler schreiben ihre Aufsätze im Gehen, das Pergament vor der Nase und die Feder hinter dem Ohr. Sie sagen, so kämen ihnen die besten Gedanken.

Mir kommen dabei vor allem Schüler entgegen. Seit Anfang des Monats bin ich dreimal angerempelt worden, einmal mit offenem Tintenfass. Meine Robe hat jetzt einen Fleck, der ein wenig wie Schottland aussieht.

Ich will niemandem das Denken verbieten. Aber Stühle haben sich bewährt, und Tische auch. Wer unbedingt laufen muss, kann das draußen am See tun, dort stört es höchstens die Enten.`],
  ["stories", "Der Mann, der seinen Schatten verlieh", "Wilhelmina Persephone von Quillfeather-Stonebridge", `Es war einmal ein Mann in Hogsmeade, der hatte einen besonders schönen Schatten. Lang war er und dunkel, und selbst mittags wurde er nicht kürzer als nötig. Die Nachbarn beneideten ihn darum.

Eines Tages kam eine Frau und fragte, ob sie den Schatten für einen Nachmittag leihen dürfe. Sie habe Gäste und der Garten sei so hell. Der Mann war gutmütig und sagte ja.

Der Schatten gefiel den Gästen sehr. Er gefiel ihnen so gut, dass eine Tante ihn gleich weiterlieh, an einen Vetter in Schottland, der ihn an einen Wirt gab, der ihn vor seine Tür legte, damit es dort im Sommer kühl war.

Als der Mann seinen Schatten zurückhaben wollte, wusste niemand mehr, wo er geblieben war. Er suchte ihn zwölf Jahre lang. Am Ende fand er ihn in einem Gasthaus, wo er schlief, alt geworden und ein wenig ausgefranst, und als der Mann sich danebensetzte, rückte er ein Stück zur Seite.

Seitdem haben beide wieder einen Platz. Wer im Sommer dort einkehrt, sitzt kühl. Man soll nur nicht fragen, ob man sich etwas leihen darf.`],
  ["notices", "Gesucht und gefunden", "Ada Finch", `Gefunden wurde vor dem Gewächshaus ein linker Handschuh, der auf den Namen Arthur hört. Gesucht wird der rechte.

Der Kochkreis trifft sich am Donnerstag. Wer beim letzten Mal seine Augenbrauen verloren hat, darf kostenlos teilnehmen.`],
];

let previewTexts = {};
let previewView = null;

function previewText(key) {
  return key.split(".").reduce((part, step) => part[step], previewTexts);
}

function previewArticle([section, headline, byline, body], index) {
  const at = Date.now() - index * PREVIEW_DAY_MS;
  const author = byline === "Die Nachteule" ? PREVIEW_PEOPLE[2] : "";
  return { id: index + 1, section, sectionName: previewText(`sections.${section}`), headline, byline, body, author, changedAt: at, submittedAt: at, revision: 1, length: body.length, isUnseen: false };
}

function previewArticles(amount) {
  return Array.from({ length: amount }, (_, index) => previewArticle(PREVIEW_STORIES[index % PREVIEW_STORIES.length], index));
}

function previewPaper(amount, patch = {}) {
  return { id: 7, number: 7, name: previewText("paper.name"), motto: previewText("paper.motto"), dateline: "26. Dezember 1891", isPreview: false, retracted: 0, articles: previewArticles(amount), ...patch };
}

function previewBook(section, rights, data, patch = {}) {
  const allowed = ["issues", "mine", ...(rights.isEditor ? ["desk", "plan"] : []), ...(rights.isEditor || rights.canAppoint ? ["office"] : []), ...(rights.canModerate ? ["texts", "stands"] : [])];
  const sections = Object.entries(previewTexts.sections).map(([id, name]) => ({ id, name }));
  return { section, allowed, rights, unseen: 0, waiting: rights.isEditor ? 3 : 0, reported: 0, paper: { name: previewText("paper.name"), isShownOutside: false }, sections, limits: PREVIEW_LIMITS, data, ...patch };
}

function previewIssues(amount, rights) {
  const issues = Array.from({ length: amount }, (_, index) => ({ id: amount - index, number: amount - index, dateline: `${26 - (index % 25)}. Dezember 1891`, isRetracted: rights.canModerate && index === 2, isNew: index === 0 }));
  const articles = previewArticles(6).map((article, index) => ({ ...article, isRetracted: index === 3, isReported: index === 2 }));
  return previewBook("issues", rights, { issues, issue: amount ? { id: amount, number: amount, isRetracted: false, articles } : null }, { unseen: 1 });
}

function previewMine(state, amount = 6) {
  const states = [state, "draft", "submitted", "accepted", "printed", "retracted"];
  const isReturned = state === "returned";
  const articles = previewArticles(amount).map((article, index) => ({ ...article, status: states[index % states.length], isUnseen: isReturned && index === 0 }));
  const remark = isReturned ? "Schön erzählt. Der Schluss kommt uns aber zu plötzlich. Was ist aus dem Buch geworden?" : "";
  return previewBook("mine", PREVIEW_RIGHTS, { articles, article: articles[0] ? { ...articles[0], penName: "", remark, isCorrected: false, issueNumber: null } : null, writer: PREVIEW_PEOPLE[0] });
}

function previewDesk(amount, patch = {}) {
  const articles = previewArticles(amount).map((article, index) => ({ ...article, author: "", status: index < Math.ceil(amount / 2) ? "submitted" : "accepted", isPlaced: index === amount - 1 }));
  return previewBook("desk", PREVIEW_CHIEF, { articles, article: amount ? { ...articles[1], isCorrected: true, isOwn: false, canAccept: true, ...patch } : null });
}

function previewPlan(amount, free, patch = {}, rights = PREVIEW_CHIEF) {
  const all = previewArticles(amount + free).map((article) => ({ ...article, author: "" }));
  return previewBook("plan", rights, { number: 8, placed: all.slice(0, amount), free: all.slice(amount), stamp: "", waitHours: 0, min: 2, max: 10, fee: { amount: 5, articlesPerAuthor: 1 }, hasChief: true, isStandingIn: false, ...patch });
}

function previewOffice(rights, amount, patch = {}) {
  const roles = ["chief", "deputy", "editor", "editor", "editor"];
  const team = PREVIEW_PEOPLE.slice(0, amount).map((name, index) => ({ id: index + 1, name, role: roles[index], since: Date.now() - 40 * PREVIEW_DAY_MS, seenAt: Date.now() - 3 * PREVIEW_DAY_MS, isHere: index % 2 === 0, isSelf: index === 0 && rights.isEditor }));
  return previewBook("office", rights, { team, near: ["Bartholomäus Featherstonehaugh", "Ida Winterbourne", "Rufus Kettleby"], editorsMax: 4, deputyAfterDays: 7, daysAway: 0, ...patch });
}

function previewVersion({ headline, body }, kind, name, accountId, index) {
  return { kind, name, accountId, headline, body, at: Date.now() - index * PREVIEW_DAY_MS };
}

function previewReports() {
  const reasons = ["Damit ist doch eindeutig jemand Bestimmtes gemeint.", "Das W und die Krümel, da weiß jeder, um wen es geht."];
  return reasons.map((reason, index) => ({ name: PREVIEW_PEOPLE[index + 3], reason, at: Date.now() - index * PREVIEW_DAY_MS }));
}

function previewAllTexts(amount) {
  const states = ["submitted", "accepted", "printed", "returned", "discarded", "draft"];
  const articles = previewArticles(amount).map((article, index) => ({ ...article, penName: article.author ? article.byline : "", author: article.author || article.byline, status: states[index % states.length] }));
  const log = [["return", PREVIEW_PEOPLE[0], "Bitte ohne den gestickten Buchstaben, das erkennt doch jeder."], ["submit", PREVIEW_PEOPLE[2], ""]].map(([action, name, reason], index) => ({ action, name, reason, at: Date.now() - index * PREVIEW_DAY_MS }));
  const chosen = articles[2];
  const versions = [previewVersion(chosen, "corrected", PREVIEW_PEOPLE[0], 9, 1), previewVersion(chosen, "submitted", PREVIEW_PEOPLE[2], 14, 2)];
  const ban = { reason: "Beleidigung in einem Aushang", until: Date.now() + 3 * PREVIEW_DAY_MS };
  const reported = [{ ...chosen, count: 2 }, { ...articles[4], count: 1 }];
  return previewBook("texts", PREVIEW_STAFF, { search: "", reported, articles, article: { ...chosen, accountId: 14, remark: "", ban, versions, reports: previewReports(), log } }, { reported: 2 });
}

function previewStands(amount) {
  const names = ["Große Halle", "Eingangshalle", "Bahnhof Hogsmeade", "Bibliothek"];
  const stands = Array.from({ length: amount }, (_, index) => ({ id: index + 1, title: names[index % names.length], area: index % 3 ? "Hogwarts" : "Hogsmeade" }));
  return previewBook("stands", PREVIEW_STAFF, { stands, stand: stands[1] ?? null, max: 12 });
}

const PREVIEWS = {
  issues: (amount = 9) => previewIssues(Number(amount), PREVIEW_RIGHTS),
  archive: () => previewIssues(30, PREVIEW_STAFF),
  mine: () => previewMine("returned"),
  many: () => previewMine("submitted", 24),
  first: () => previewMine("draft", 0),
  desk: () => previewDesk(6),
  own: () => previewDesk(4, { isOwn: true, canAccept: false }),
  nodesk: () => previewDesk(0),
  plan: () => previewPlan(4, 3),
  fullplan: () => previewPlan(10, 6, { waitHours: 13 }),
  noplan: () => previewPlan(1, 0, {}, { ...PREVIEW_CHIEF, role: "editor", isChief: false, canPublish: false }),
  office: () => previewOffice(PREVIEW_CHIEF, 5),
  appoint: () => previewOffice(PREVIEW_STAFF, 0),
  staff: () => previewOffice({ ...PREVIEW_STAFF, ...PREVIEW_CHIEF, canAppoint: true, canDismissChief: true, canModerate: true, canStands: true }, 5, { daysAway: 9 }),
  texts: () => previewAllTexts(14),
  stands: () => previewStands(9),
  newstand: () => previewStands(0),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-paper:${name}`, { detail }));
}

function previewChosen(id) {
  const { data, section } = previewView;
  const field = { issues: "issue", stands: "stand" }[section] ?? "article";
  const hit = (data.issues ?? data.stands ?? data.articles).find((entry) => entry.id === id);
  return { ...previewView, data: { ...data, [field]: hit ? { ...data[field], ...hit } : null } };
}

function previewBlank() {
  const view = previewMine("draft");
  return { ...view, data: { ...view.data, article: { ...view.data.article, headline: "", body: "" } } };
}

const PREVIEW_ANSWERS = {
  turn: ({ section }) => ({ view: PREVIEWS[section]() }),
  choose: ({ id }) => ({ view: previewChosen(id) }),
  create: () => ({ view: previewBlank() }),
  submit: ({ body }) => {
    const { bodyMin } = PREVIEW_LIMITS.article;
    if (body.trim().length < bodyMin) return { error: previewText("write.tooShort").replace("{min}", bodyMin) };
    return { view: previewMine("submitted"), text: previewText("write.submitted") };
  },
  correct: () => ({ text: previewText("desk.corrected") }),
  accept: () => ({ text: previewText("desk.accepted") }),
  sendBack: () => ({ text: previewText("desk.returned") }),
  read: () => ({ issue: previewPaper(PREVIEW_STORIES.length) }),
  preview: () => ({ issue: previewPaper(4, { id: null, isPreview: true }) }),
  publish: () => ({ text: previewText("plan.published").replace("{number}", "8") }),
  search: ({ text }) => ({ view: { ...previewView, data: { ...previewView.data, search: text, reported: [], articles: [], article: null } } }),
  report: () => ({ text: previewText("reports.sent") }),
  keepArticle: () => ({ text: previewText("reports.dismissed") }),
};

function playPreview(data) {
  const answer = PREVIEW_ANSWERS[data.action]?.(data) ?? {};
  previewView = answer.view ?? previewView;
  window.setTimeout(() => {
    sendPreview("state", { action: data.action, ...answer, view: previewView });
    sendPreview("settled", {});
  }, PREVIEW_ANSWER_MS);
}

function startPreview() {
  const isPaper = PREVIEW_VARIANT === "paper";
  const issue = isPaper ? previewPaper(Number(PREVIEW_AMOUNT) || PREVIEW_STORIES.length, { retracted: PREVIEW_AMOUNT ? 1 : 0 }) : null;
  document.body.classList.add("preview");
  if (!isPaper) previewView = PREVIEWS[PREVIEW_VARIANT](PREVIEW_AMOUNT);
  sendPreview("open", { locale: textCode, texts: textTable, view: previewView, issue });
}

async function loadPreview() {
  previewTexts = await (await fetch(PREVIEW_TEXTS)).json();
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
