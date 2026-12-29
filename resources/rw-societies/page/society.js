// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LEADER = 4;

function askToLeave() {
  const { name, members } = current.society;
  const isLast = members.length === 1;
  askOnSlip(book, {
    side: "left",
    title: t("society.leaveTitle"),
    text: t(isLast ? "society.leaveLast" : "society.leaveText", { name }),
    yes: t("society.leaveYes"),
    no: t("cancel"),
  }, () => orderOwn("leave"));
}

function askToDissolve() {
  const { name } = current.society;
  askOnSlip(book, { side: "left", title: t("society.dissolveTitle"), text: t("society.dissolveText", { name }), yes: t("society.dissolve"), no: t("cancel") }, () => orderOwn("dissolve"));
}

function buildOwnNotice(notice) {
  return buildNotice(notice, notice.canRemove ? () => orderOwn("unpost", { id: notice.id }) : null);
}

function showSociety({ society, mine }) {
  const isLeader = society.rank === LEADER;
  const isAlone = society.members.length === 1;
  byId("society-name").textContent = society.name;
  byId("society-remark").textContent = t("society.remark", { rank: t(`ranks.${society.rank}`), founded: daysAgo(society.founded) });
  byId("society-sign").replaceChildren(buildCrest(society.sign, true));
  showIf("others", mine.length > 1);
  refill(byId("other-list"), mine.filter(({ id }) => id !== society.id).map(({ id, name }) => buildEntry({ id: `other-${id}`, name }, () => order({ action: "turn", id }))));
  put("leave-society", isLeader && !isAlone ? "" : t("society.leave"));
  showIf("dissolve-society", isLeader && !isAlone);
  fill("notice-list", society.notices.map(buildOwnNotice), t("notices.none"));
  showIf("notice-form", society.rights.notice);
  byId("notice-text").maxLength = limits.notice[1];
}

byId("give-sign").addEventListener("click", () => orderOwn("signal"));
byId("leave-society").addEventListener("click", askToLeave);
byId("dissolve-society").addEventListener("click", askToDissolve);
byId("notice-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = readText(byId("notice-text"), "notice");
  if (text) orderOwn("post", { text });
});
