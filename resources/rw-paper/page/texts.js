// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SEARCH_MS = 400;
const RETRACTABLE = ["submitted", "returned", "accepted", "printed"];

let searchTimer = 0;

function askRetraction({ id, headline, status }) {
  askReason(
    { side: "left", title: t("texts.retractTitle"), text: t(status === "printed" ? "texts.retractPrinted" : "texts.retractText", { headline }), label: t("reason"), yes: t("texts.retractDo"), max: current.limits.remarkMax },
    (reason) => order({ action: "retractArticle", id, reason }),
  );
}

function askKeeping({ id, headline }) {
  askReason(
    { side: "left", title: t("texts.keepTitle"), text: t("texts.keepText", { headline }), label: t("reason"), yes: t("texts.keepDo"), max: current.limits.remarkMax },
    (reason) => order({ action: "keepArticle", id, reason }),
  );
}

function buildReports(reports) {
  if (!reports.length) return [];
  const list = build("ul");
  list.append(...reports.map(({ name, at, reason }) => buildLine({ name: reason, remark: `${name}, ${moment(at)}` })));
  return [build("h3", "page-sub", t("texts.reportsTitle")), list];
}

function buildVersion({ kind, name, accountId, at, headline, body }) {
  const author = t("texts.account", { name, id: accountId });
  return [build("h3", "page-sub", t(`texts.versions.${kind}`)), build("p", "remark", `${author}, ${moment(at)}`), build("p", "version-headline", headline), buildCopy(body)];
}

function buildTextRow({ id, headline, author, penName }, group, value, chosen) {
  return buildEntry({ id: `${group}-${id}`, name: headline, remark: penName ? t("byPenName", { byline: penName, author }) : author, value, isCurrent: id === chosen?.id }, () => choose(id));
}

function buildLogRow({ at, action, name, reason }) {
  return buildLine({ name: t(`texts.log.${action}`), remark: [`${name}, ${moment(at)}`, reason].filter(Boolean).join(". ") });
}

function showTextSheet(article, hasArticles) {
  if (!article) {
    fillEmptySheet("text-sheet", t(hasArticles ? "texts.choose" : "texts.hint"), 9);
    return;
  }
  const facts = buildFacts([
    [t("texts.author"), t("texts.account", { name: article.author, id: article.accountId })],
    ...(article.penName ? [[t("texts.penName"), article.penName]] : []),
    [t("texts.state"), t(`status.${article.status}`)],
    [t("write.section"), article.sectionName],
    ...(article.ban ? [[t("texts.ban"), t("texts.banNote", { moment: moment(article.ban.until), reason: article.ban.reason })]] : []),
  ]);
  const log = build("ul");
  log.append(...article.log.map(buildLogRow));
  fillSheet("text-sheet", {
    title: article.headline,
    parts: [facts, ...buildReports(article.reports), ...article.versions.flatMap(buildVersion), build("h3", "page-sub", t("texts.logTitle")), log],
    actions: [
      ...(article.reports.length ? [buildAction("button", "texts.keep", () => askKeeping(article))] : []),
      ...(RETRACTABLE.includes(article.status) ? [buildAction("button quiet risky", "texts.retract", () => askRetraction(article))] : []),
    ],
  });
}

function showTexts({ reported, articles, article, search }) {
  const others = articles.filter(({ id }) => !reported.some((entry) => entry.id === id));
  const rows = [
    ...(reported.length ? [build("h3", "page-sub", t("texts.reported"))] : []),
    ...reported.map((entry) => buildTextRow(entry, "reported", plural("texts.reports", entry.count), article)),
    ...(reported.length && others.length ? [build("h3", "page-sub", t("texts.others"))] : []),
    ...others.map((entry) => buildTextRow(entry, "text", t(`status.${entry.status}`), article)),
  ];
  fillList("text-list", rows, t(search ? "texts.noHits" : "texts.none"));
  showTextSheet(article, rows.length > 0);
}

function searchTexts() {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    if (isBookBusy(book)) searchTexts();
    else if (current?.section === "texts") order({ action: "search", text: byId("texts-search").value.trim() });
  }, SEARCH_MS);
}

function clearTexts() {
  window.clearTimeout(searchTimer);
  byId("texts-search").value = "";
}

walkByArrows(byId("text-list"), ".entry");
byId("texts-search").addEventListener("input", searchTexts);
