// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PERSON_MAX = 80;

function askDismissal({ id, name, isSelf }) {
  const kind = isSelf ? "resign" : "dismiss";
  askOnSlip(book, { side: "right", title: t(`office.${kind}Title`), text: t(`office.${kind}Text`, { name }), yes: t(`office.${kind}Do`), no: t("back") }, () => order({ action: "dismiss", id }));
}

function memberActions(member) {
  const { isChief, canDismissChief } = current.rights;
  const { id, role, isSelf } = member;
  const canDismiss = canDismissChief || (isChief && role !== "chief");
  const actions = [];
  if (isChief && role !== "chief") actions.push(buildAction("button quiet", role === "deputy" ? "office.deputyOff" : "office.deputyOn", () => order({ action: "deputise", id })));
  if (isSelf || canDismiss) actions.push(buildAction("button quiet risky", isSelf ? "office.resign" : "office.dismiss", () => askDismissal(member)));
  for (const action of actions) action.dataset.key += `-${id}`;
  return actions;
}

function buildMember(member) {
  const { name, role, since, isHere, seenAt } = member;
  const presence = isHere ? t("office.here") : t("office.seen", { day: day(seenAt) });
  return buildLine({ name, remark: `${t(`office.roles.${role}`)}, ${t("office.since", { day: day(since) })}. ${presence}` }, ...memberActions(member));
}

function buildNearRow(name, entry) {
  return buildEntry({ id: `near-${name}`, name }, () => {
    entry.value = name;
    entry.focus();
  });
}

function buildOfficeForm(kind, near) {
  const { part, entry } = buildField("office.name", `office.${kind}Do`, (name) => order({ action: kind, name }), PERSON_MAX);
  const section = build("div", "office-form");
  section.append(buildPageHead(t(`office.${kind}Title`), t(`office.${kind}Text`, { max: current.data.editorsMax })), part);
  if (near.length) section.append(build("p", "remark near-title", t("office.near")), ...near.map((name) => buildNearRow(name, entry)));
  return section;
}

function officeHint({ team, daysAway, deputyAfterDays }) {
  if (!team.some(({ role }) => role === "chief")) return t("office.noChief");
  return daysAway >= deputyAfterDays && daysAway > 0 ? plural("office.away", daysAway) : "";
}

function showOffice(data) {
  const { isChief, canAppoint } = current.rights;
  const typed = [...byId("office-forms").querySelectorAll("input")].map(({ value }) => value);
  const kinds = [...(canAppoint ? ["appoint"] : []), ...(isChief ? ["hire"] : [])];
  put("office-hint", officeHint(data));
  fillList("team-list", data.team.map(buildMember), t("office.none"));
  byId("office-forms").replaceChildren(...kinds.map((kind, index) => buildOfficeForm(kind, index === kinds.length - 1 ? data.near : [])));
  byId("office-forms").querySelectorAll("input").forEach((entry, index) => {
    entry.value = typed[index] ?? "";
  });
  byId("office-rules").replaceChildren(build("h3", "page-sub", t("office.rulesTitle")), ...["chief", "deputy", "editor"].map((role) => build("p", "", t(`office.rules.${role}`, { days: data.deputyAfterDays }))));
}

function clearOffice() {
  byId("office-forms").replaceChildren();
}
