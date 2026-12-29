// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function askIssueRetraction({ id, number }) {
  askReason(
    { side: "left", title: t("issues.retractTitle", { number }), text: t("issues.retractText"), label: t("reason"), yes: t("issues.retractDo"), max: current.limits.remarkMax },
    (reason) => order({ action: "retractIssue", id, reason }),
  );
}

function askReport(issue, { id, headline }) {
  askReason(
    { side: "left", title: t("issues.reportTitle"), text: t("issues.reportText", { headline }), label: t("reason"), yes: t("issues.reportDo"), max: current.limits.remarkMax },
    (reason) => order({ action: "report", id: issue.id, articleId: id, reason }),
  );
}

function buildPiece(issue, article) {
  const { id, headline, byline, sectionName, isRetracted, isReported } = article;
  if (isRetracted) return buildLine({ name: t("issues.gap"), remark: sectionName });
  const remark = t("bySection", { section: sectionName, byline });
  if (isReported) return buildLine({ name: headline, remark: `${remark}. ${t("issues.isReported")}` });
  const action = buildAction("button quiet", "issues.report", () => askReport(issue, article));
  action.dataset.key += `-${id}`;
  return buildLine({ name: headline, remark }, action);
}

function showIssueSheet(issue, dateline) {
  if (!issue) {
    fillEmptySheet("issue-sheet", t("issues.noneHint"), 4);
    return;
  }
  const list = build("ul");
  list.append(...issue.articles.map((article) => buildPiece(issue, article)));
  const canRead = !issue.isRetracted;
  fillSheet("issue-sheet", {
    title: t("issues.number", { number: issue.number }),
    remarks: [dateline, issue.isRetracted ? t("issues.isRetracted") : ""],
    parts: canRead ? [list] : [],
    actions: [
      ...(canRead ? [buildAction("button", "issues.read", () => order({ action: "read", id: issue.id }))] : []),
      ...(canRead && current.rights.canModerate ? [buildAction("button quiet risky", "issues.retract", () => askIssueRetraction(issue))] : []),
    ],
  });
}

function showIssues({ issues, issue }) {
  const rows = issues.map(({ id, number, dateline, isRetracted, isNew }) =>
    buildEntry({ id: `issue-${id}`, name: t("issues.number", { number }), remark: isRetracted ? t("issues.isRetracted") : dateline, isCurrent: id === issue?.id, isUnseen: isNew }, () => choose(id)),
  );
  fillList("issue-list", rows, t("issues.none"));
  showIssueSheet(issue, issues.find(({ id }) => id === issue?.id)?.dateline ?? "");
}

walkByArrows(byId("issue-list"), ".entry");
