// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LOG_TIME = { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };

let shownSheet = 0;

function buildReasonField(label, isName) {
  const field = build("label", "input wide");
  const entry = build("input");
  Object.assign(entry, { autocomplete: "off", spellcheck: false, maxLength: limits[isName ? "name" : "reason"][1] });
  field.append(build("span", "", t(label)), entry);
  return { field, entry };
}

function laySlipForm({ title, text, yes, name }, run) {
  const form = build("form");
  const naming = name === undefined ? null : buildReasonField("staff.newName", true);
  const reason = buildReasonField("staff.reason");
  const actions = build("div", "page-actions");
  form.noValidate = true;
  if (naming) naming.entry.value = name;
  actions.append(build("button", "button warning", yes), buildAction("button quiet", "cancel", () => liftSlip(book)));
  form.append(build("p", "", text), ...(naming ? [naming.field] : []), reason.field, build("p", "input-error"), actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const newName = naming ? readSocietyName(naming.entry) : "";
    const why = newName === null ? null : readText(reason.entry, "reason");
    if (why !== null) run(why, newName);
  });
  form.addEventListener("input", () => forgive(form));
  laySlip(book, "right", title, [buildPageHead(title), form]);
  (naming ?? reason).entry.focus({ preventScroll: true });
}

function askNoticeReason(id) {
  laySlipForm({ title: t("staff.noticeTitle"), text: t("staff.noticeText"), yes: t("notices.remove") }, (reason) => order({ action: "removeNotice", id, reason }));
}

function askNewName({ name }) {
  laySlipForm({ title: t("staff.renameTitle"), text: t("staff.renameText"), yes: t("staff.rename"), name }, (reason, newName) => order({ action: "rename", name: newName, reason }));
}

function askEnd({ name }) {
  laySlipForm({ title: t("staff.dissolveTitle"), text: t("staff.dissolveText", { name }), yes: t("society.dissolve") }, (reason) => order({ action: "dissolve", reason }));
}

function describeEvent({ kind, actor, target, isStaff }) {
  const text = t(`log.${kind}`, { actor: actor || t("log.nobody"), target });
  return isStaff ? t("log.byStaff", { text }) : text;
}

function buildEvent(entry) {
  const when = new Date(entry.at).toLocaleString(textCode, LOG_TIME);
  return buildLine({ lead: when, name: describeEvent(entry), remark: entry.detail });
}

function buildPart(title, rows) {
  if (!rows.length) return [];
  const list = build("ul", "staff-rows");
  list.append(...rows);
  return [build("h3", "page-sub", title), list];
}

function buildSheet(chosen, canAct) {
  const log = buildPart(t("staff.log"), chosen.log.map(buildEvent));
  if (chosen.isGone) return log;
  const members = chosen.members.map(({ name, rank, seen }) => buildSlimLine(`${name}, ${t(`ranks.${rank}`)}`, daysAgo(seen)));
  const notices = chosen.notices.map((notice) => buildNotice(notice, canAct ? () => askNoticeReason(notice.id) : null));
  return [
    buildFacts([
      [t("staff.entrance"), chosen.hasEntrance ? chosen.hint : t("staff.noEntrance")],
      [t("room.password"), chosen.password || t("staff.noPassword")],
      [t("staff.inside"), String(chosen.inside)],
    ]),
    ...buildPart(t("members.title"), members),
    ...buildPart(t("notices.title"), notices),
    ...log,
  ];
}

function buildStaffActions(chosen, { canAct, canVisit }) {
  if (!chosen || chosen.isGone) return [];
  return [
    ...(canVisit && chosen.hasEntrance ? [buildAction("button quiet", "staff.toEntrance", () => order({ action: "visit", isRoom: false }))] : []),
    ...(canVisit ? [buildAction("button quiet", "staff.toRoom", () => order({ action: "visit", isRoom: true }))] : []),
    ...(canAct ? [buildAction("button quiet", "staff.rename", () => askNewName(chosen)), buildAction("button quiet risky", "society.dissolve", () => askEnd(chosen))] : []),
  ];
}

function describeSociety({ count, at, isGone }) {
  const day = new Date(at).toLocaleDateString(textCode);
  return isGone ? t("staff.goneOn", { day }) : t("staff.foundedOn", { day, members: plural("staff.members", count) });
}

function showStaff(view) {
  const { societies, chosen, canAct } = view;
  const row = societies.find(({ id }) => id === chosen?.id);
  fill("staff-list", societies.map((entry) => buildEntry({
    id: `society-${entry.id}`,
    name: entry.name,
    remark: describeSociety(entry),
    isCurrent: entry.id === chosen?.id,
  }, () => order({ action: "look", id: entry.id }))), t("staff.none"));
  byId("staff-name").textContent = row?.name ?? t("staff.chooseTitle");
  byId("staff-remark").textContent = row ? describeSociety(row) : t("staff.choose");
  refill(byId("staff-sheet"), chosen ? buildSheet(chosen, canAct) : [buildPageSigil(9)]);
  if (chosen?.id !== shownSheet) byId("staff-sheet").scrollTop = 0;
  shownSheet = chosen?.id;
  byId("staff-actions").replaceChildren(...buildStaffActions(chosen, view));
}

walkByArrows(byId("staff-list"), ".entry");
