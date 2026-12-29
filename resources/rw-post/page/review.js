// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REVIEW_RUNE = 6;

let review = { reports: [], suspensions: [], days: [] };
let chosenReport = 0;

function currentReport() {
  return review.reports.find((entry) => entry.id === chosenReport) ?? null;
}

function buildReport(entry) {
  return buildEntry({
    name: t("review.fromTo", { from: entry.from, to: entry.to }),
    remark: t("review.reportedAt", { date: formatDate(entry.reportedAt) }),
    mark: entry.earlier ? plural("review.earlier", entry.earlier) : "",
    rune: entry.kind === "howler" ? HOWLER_RUNE : REVIEW_RUNE,
    className: `${entry.kind} unread`,
    isCurrent: entry.id === chosenReport,
    choose: () => chooseReport(entry.id),
  });
}

function buildSuspension({ account, name, until }) {
  return buildNameRow(name, t("review.until", { date: formatDay(until) }), askTwice(t("review.lift"), () => request("review", { action: "lift", account })));
}

function buildSuspend(id, days) {
  return askTwice(plural("review.suspend", days), () => request("review", { action: "suspend", id, days }));
}

function renderReport() {
  const entry = currentReport();
  if (!entry) {
    showBlank({ text: review.reports.length ? t("review.choose") : "" });
    setActions();
    return;
  }
  showSheet({ kind: entry.kind, to: t("mailbox.greeting", { name: entry.to }), date: t("review.sentAt", { date: formatDate(entry.sentAt) }), text: entry.text, from: entry.from });
  setActions(
    buildAction(t("review.dismiss"), () => request("review", { action: "dismiss", id: entry.id }), "button"),
    ...review.days.map((days) => buildSuspend(entry.id, days)),
  );
}

function renderReview() {
  byId("reports-empty").hidden = review.reports.length > 0;
  byId("reports").replaceChildren(...review.reports.map(buildReport));
  byId("suspensions").hidden = !review.suspensions.length;
  byId("suspension-list").replaceChildren(...review.suspensions.map(buildSuspension));
  renderReport();
}

function chooseReport(id) {
  chosenReport = id;
  renderReview();
  unrollSheet();
}

function takeReports(data) {
  setBusy(false);
  review = data;
  if (tab === "review") renderReview();
}
