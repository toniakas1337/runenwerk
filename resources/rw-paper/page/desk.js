// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function askReturn({ id, revision, headline }) {
  askReason(
    { side: "left", title: t("desk.returnTitle"), text: t("desk.returnText", { headline }), label: t("desk.remark"), yes: t("desk.returnDo"), max: current.limits.remarkMax },
    (remark) => order({ action: "sendBack", id, revision, remark }),
  );
}

function deskActions(article) {
  const { id, revision, status, byline, canAccept } = article;
  return [
    ...(status === "submitted" ? [buildAction("button", "desk.accept", () => order({ action: "accept", id, revision }), !canAccept)] : []),
    buildAction("button quiet", "desk.correct", () => openWriter(article, byline, true), !canAccept),
    buildAction("button quiet", "desk.return", () => askReturn(article)),
  ];
}

function buildPileRow(article, chosen) {
  const { id, headline, sectionName, submittedAt, isPlaced } = article;
  const remark = t("bySection", { section: sectionName, byline: article.byline });
  return buildEntry({ id: `pile-${id}`, name: headline, remark, value: isPlaced ? t("desk.isPlaced") : day(submittedAt), isCurrent: id === chosen?.id }, () => choose(id));
}

function showDesk({ articles, article }) {
  const groups = ["submitted", "accepted"].map((status) => [status, articles.filter((entry) => entry.status === status)]);
  const rows = groups.flatMap(([status, list]) => (list.length ? [build("h3", "page-sub", t(`desk.${status}`)), ...list.map((entry) => buildPileRow(entry, article))] : []));
  fillList("pile-list", rows, t("desk.none"));
  if (!article) {
    fillEmptySheet("pile-sheet", t(articles.length ? "desk.choose" : "desk.noneHint"), 6);
    return;
  }
  fillSheet("pile-sheet", {
    title: article.headline,
    remarks: [`${article.sectionName}, ${signedBy(article)}`, article.isCorrected ? t("desk.isCorrected") : "", article.canAccept ? "" : t("desk.ownHint")],
    parts: [buildCopy(article.body)],
    actions: deskActions(article),
  });
}

walkByArrows(byId("pile-list"), ".entry");
