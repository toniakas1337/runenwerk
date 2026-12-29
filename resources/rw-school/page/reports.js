// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REPORT_KINDS = ["interim", "annual"];

let unseenReports = [];

function reportId(report) {
  return `${report.schoolYear}-${report.term}`;
}

function reportTitle(report) {
  const kind = REPORT_KINDS.includes(report.kind) ? report.kind : "other";
  return t(`overview.report.${kind}`, { schoolYear: report.schoolYear });
}

function promotionLabel(report) {
  if (report.promoted === null || report.promoted === undefined) return "";
  return report.promoted ? t("overview.promoted") : t("overview.notPromoted");
}

function reportRemark(report) {
  return [t("common.year", { year: report.year }), promotionLabel(report), t("overview.issued", { date: formatShortDate(report.issued) })].filter(Boolean).join(" · ");
}

function reportVisits(subject) {
  const required = [subject.required].flat();
  const visits = [subject.attended].flat().map((attended, term) => visitLabel(attended, required[term]));
  const lessons = visits.length > 1 ? t("overview.visitPair", { first: visits[0], second: visits[1] }) : String(visits[0] ?? "");
  return t("overview.reportLessons", { lessons });
}

function drawReports() {
  const { reports } = overview;
  byId("reports-empty").hidden = reports.length > 0;
  refill(byId("reports"), reports.map((report) => {
    const id = reportId(report);
    const isUnseen = unseenReports.includes(id);
    const remark = [reportRemark(report), isUnseen ? t("overview.newForYou") : ""].filter(Boolean).join(" · ");
    return buildEntry({ id, name: reportTitle(report), remark, isUnseen, isCurrent: isChosen("report", id) }, () => choose("report", id));
  }));
}

function buildReportSheet(report) {
  const list = build("ul");
  const key = build("p", "grade-key");
  const hasGrades = report.subjects.some((subject) => subject.grade);
  key.append(...buildGradeKey());
  applyTexts(key);
  list.append(...report.subjects.map((subject) => buildLine({ name: subject.name, value: reportVisits(subject), strong: hasGrades ? subject.grade ?? "" : undefined })));
  return { head: buildPageHead(reportTitle(report), reportRemark(report)), body: hasGrades ? [list, key] : [list] };
}

function reportLines(subject) {
  return overview.reports.flatMap((report) => {
    const entry = report.subjects.find((own) => own.name === subject.name);
    if (!entry) return [];
    return [buildSlimLine(reportTitle(report), entry.grade ? t("overview.reportGrade", { grade: entry.grade }) : reportVisits(entry))];
  });
}
