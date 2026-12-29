// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const OPEN_STATES = ["draft", "returned"];
const TAKEN_STATES = ["submitted", "accepted"];

function askDiscard({ id, headline }) {
  askOnSlip(book, { side: "left", title: t("mine.discardTitle"), text: t("mine.discardText", { headline: titleOf(headline) }), yes: t("mine.discardDo"), no: t("back") }, () => order({ action: "discard", id }));
}

function stateNote({ status, issueNumber }) {
  if (status === "printed" && issueNumber) return t("mine.printedIn", { number: issueNumber });
  return t(`mine.notes.${status}`);
}

function draftActions(article) {
  if (OPEN_STATES.includes(article.status)) {
    return [
      buildAction("button", "mine.edit", () => openWriter(article, current.data.writer)),
      buildAction("button quiet risky", "mine.discard", () => askDiscard(article)),
    ];
  }
  return TAKEN_STATES.includes(article.status) ? [buildAction("button quiet", "mine.withdraw", () => order({ action: "withdraw", id: article.id }))] : [];
}

function showDraftSheet(article, writer, hasArticles) {
  if (!article) {
    fillEmptySheet("mine-sheet", t(hasArticles ? "mine.choose" : "mine.how"), 2);
    return;
  }
  const remark = article.remark ? [build("h3", "page-sub", t(article.status === "retracted" ? "mine.reasonTitle" : "mine.remarkTitle")), build("p", "remark-text", article.remark)] : [];
  fillSheet("mine-sheet", {
    title: titleOf(article.headline),
    remarks: [t("bySection", { section: article.sectionName, byline: article.penName || writer }), stateNote(article), article.isCorrected ? t("mine.corrected") : ""],
    parts: [...remark, article.body.trim() ? buildCopy(article.body) : build("p", "page-empty", t("mine.blank"))],
    actions: draftActions(article),
  });
}

function showMine({ articles, article, writer }) {
  const rows = articles.map(({ id, headline, sectionName, status, isUnseen, changedAt }) =>
    buildEntry({ id: `mine-${id}`, name: titleOf(headline), remark: t("mine.changed", { section: sectionName, day: day(changedAt) }), value: t(`status.${status}`), isCurrent: id === article?.id, isUnseen }, () => choose(id)),
  );
  fillList("mine-list", rows, t("mine.none"));
  showDraftSheet(article, writer, articles.length > 0);
}

walkByArrows(byId("mine-list"), ".entry");
byId("write-new").addEventListener("click", () => order({ action: "create" }));
