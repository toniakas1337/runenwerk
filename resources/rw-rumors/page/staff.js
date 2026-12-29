// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TEXT_KINDS = ["", "note", "notice", "rumor"];

function pickText(id) {
  order({ action: "pick", id });
}

function layReason({ title, text, submit, isRisky, extras = [] }, run) {
  const form = buildForm({ fields: [reasonField("staff.reason")], submit, cancel: t("back"), isRisky, check: checkReason, onCancel: () => liftSlip(book) }, run);
  form.el.querySelector(".input-error").before(...extras);
  laySlip(book, "left", title, [buildPageHead(title), build("p", "", text), form.el]);
  form.focus();
}

function buildBanChoice(onChoose) {
  const row = build("div", "choice-row bans");
  const picks = [0, ...current.days].map((days) => {
    const pick = buildSlipButton("button quiet", days ? plural("staff.banDays", days) : t("staff.banNone"), () => choose(days));
    pick.dataset.days = days;
    return pick;
  });

  function choose(days) {
    for (const pick of picks) pick.setAttribute("aria-pressed", String(Number(pick.dataset.days) === days));
    onChoose(days);
  }

  row.append(build("span", "caption", t("staff.ban")), ...picks);
  choose(0);
  return row;
}

function askRemove({ id }) {
  let days = 0;
  let takesAll = false;
  const all = buildSwitch(t("staff.takeAll"));
  setSwitch(all, false);
  all.addEventListener("click", () => {
    takesAll = !takesAll;
    setSwitch(all, takesAll);
  });
  layReason({ title: t("staff.remove"), text: t("staff.removeText"), submit: t("staff.removeDo"), isRisky: true, extras: [buildBanChoice((wanted) => (days = wanted)), all] }, ({ reason }) => order({ action: "remove", id, reason, days, takesAll }));
}

function askRelease({ id }) {
  layReason({ title: t("staff.release"), text: t("staff.releaseText"), submit: t("staff.releaseDo") }, ({ reason }) => order({ action: "release", id, reason }));
}

function askLift({ account, name }) {
  layReason({ title: t("staff.lift"), text: t("staff.liftText", { name }), submit: t("staff.liftDo") }, ({ reason }) => order({ action: "lift", account, reason }));
}

function buildStep({ action, at, who, other, detail }) {
  return buildLine({ lead: moment(at), name: t(`trail.${action}`, { who, other }), remark: detail });
}

function stateOf({ state, isHidden }) {
  return isHidden ? t("states.hidden") : t(`states.${state}`);
}

function buildDetail(text) {
  const { kind, title, body, author, account, isSigned, isOwn, area, spot, board, at, trail } = text;
  const isReported = text.isHidden || current.reports.some(({ id }) => id === text.id);
  const facts = [
    [t("staff.author"), t("staff.account", { name: author, account })],
    [t("staff.signature"), t(isSigned ? "staff.isSigned" : "staff.isAnonymous")],
    [t("staff.state"), stateOf(text)],
    [t("staff.written"), moment(at)],
    [t("staff.place"), `${board ? `${board}, ` : ""}${area} (${spot.join(", ")})`],
  ];
  const deeds = [
    buildDeed("button warning", "staff.remove", () => askRemove(text)),
    isReported && buildDeed("button quiet", "staff.release", () => askRelease(text)),
  ];
  const scroll = build("div", "page-scroll fills");
  scroll.append(build("p", "evidence", body), buildFacts(facts), build("h3", "page-sub", t("staff.trail")), ...trail.map(buildStep));
  return [buildPageHead(title || t(`kinds.${kind}`), title ? t(`kinds.${kind}`) : ""), softenEdges(scroll), isOwn ? build("p", "remark own-text", t("staff.own")) : buildDeeds(...deeds)];
}

function showDetail(id) {
  const box = byId(id);
  const scrolled = box.querySelector(".page-scroll")?.scrollTop ?? 0;
  const { picked } = current;
  const isSame = Number(box.dataset.text) === picked?.id;
  box.dataset.text = picked?.id ?? 0;
  refill(box, picked ? buildDetail(picked) : [buildPageHead(t("staff.nothing")), build("p", "page-empty", t("staff.choose"))]);
  if (isSame && picked) box.querySelector(".page-scroll").scrollTop = scrolled;
}

function buildTextRow(text, prefix, remark) {
  return buildEntry({
    id: `${prefix}-${text.id}`,
    lead: t(`kinds.${text.kind}`),
    name: shorten(text.title || text.body),
    remark,
    isCurrent: text.id === current.picked?.id,
  }, () => pickText(text.id));
}

function buildKindPick(kind) {
  const pick = buildSlipButton("button quiet", t(kind ? `kindsMany.${kind}` : "staff.allKinds"), () => searchFor(kind));
  pick.dataset.key = `kind-${kind}`;
  pick.setAttribute("aria-pressed", String(kind === current.kind));
  return pick;
}

function searchFor(kind) {
  order({ action: "search", text: byId("search").value, kind });
}

function buildBanRow(ban) {
  const { account, name, reason, until, isOwn } = ban;
  const lift = buildDeed("button quiet", "staff.liftDo", () => askLift(ban));
  lift.dataset.key = `lift-${account}`;
  return buildLine({ lead: t("staff.until", { until: moment(until) }), name: t("staff.account", { name, account }), remark: reason }, ...(isOwn ? [] : [lift]));
}

function showStaff() {
  const { reports, texts, suspensions, canRead, canBuild } = current;
  fillList("report-list", reports.map((text) => buildTextRow(text, "report", `${plural("staff.reportCount", text.reports)}, ${text.author}`)), t("staff.noReports"));
  fillList("text-list", texts.map((text) => buildTextRow(text, "text", `${text.author}, ${moment(text.at)}, ${stateOf(text)}`)), t("staff.noTexts"));
  fillList("ban-list", suspensions.map(buildBanRow), t("staff.noBans"));
  refill(byId("kinds"), TEXT_KINDS.map(buildKindPick));
  for (const id of ["report-detail", "text-detail"]) showDetail(id);
  if (canBuild) showPlaces();
  return [...(canRead ? ["reports", "texts", "bans"] : []), ...(canBuild ? ["boards"] : [])];
}

function settleStaff() {
  placeForm.reset();
}

function setUpStaff() {
  byId("search").value = current.search;
  setUpPlaces();
}

byId("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  searchFor(current.kind);
});
for (const id of ["report-list", "text-list"]) walkByArrows(byId(id), ".entry");
