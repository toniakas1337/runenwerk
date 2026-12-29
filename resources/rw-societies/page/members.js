// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RANKS = [3, 2, 1];

let chosenMember = 0;

function findMember() {
  const { members } = current.society;
  return members.find(({ id }) => id === chosenMember) ?? members.find(({ isMe }) => isMe);
}

function chooseMember(id) {
  chosenMember = id;
  showMembers(current);
}

function askToExpel() {
  const { id, name } = findMember();
  askOnSlip(book, { title: t("members.expelTitle"), text: t("members.expelText", { name }), yes: t("members.expel"), no: t("cancel") }, () => orderOwn("expel", { id }));
}

function askToHandOver() {
  const { id, name } = findMember();
  askOnSlip(book, { title: t("members.handOverTitle"), text: t("members.handOverText", { name }), yes: t("members.handOver"), no: t("cancel") }, () => orderOwn("handOver", { id }));
}

function showMember(society, member) {
  const { rights } = society;
  const isBelow = !member.isMe && member.rank < society.rank;
  const canExpel = rights.expel && isBelow;
  const isLeader = society.rank === LEADER;
  const canRank = rights.ranks && isBelow;
  byId("member-name").textContent = member.name;
  byId("member-facts").replaceChildren(buildFacts([
    ...(canRank ? [] : [[t("members.rank"), t(`ranks.${member.rank}`)]]),
    [t("members.joined"), daysAgo(member.joined)],
    [t("members.seen"), daysAgo(member.seen)],
  ]));
  showIf("member-ranks", canRank);
  buildChoice("rank-list", RANKS.filter((rank) => rank < society.rank).map((rank) => ({ id: rank, name: t(`ranks.${rank}`) })), member.rank, false, (rank) => orderOwn("rank", { id: member.id, rank }));
  showIf("hand-over", isLeader && isBelow);
  showIf("expel", canExpel);
  showIf("member-actions", canExpel || (isLeader && isBelow));
}

function buildStranger({ id, name }) {
  return buildLine({ name }, buildAction("button quiet", "members.inviteDo", () => orderOwn("invite", { to: id })));
}

function showMembers({ society }) {
  const member = findMember();
  chosenMember = member.id;
  byId("member-count").textContent = t("members.count", { count: society.members.length, max: society.max });
  refill(byId("member-list"), society.members.map((entry) => buildEntry({
    id: `member-${entry.id}`,
    name: entry.name,
    remark: t(`ranks.${entry.rank}`),
    value: entry.isMe ? t("members.you") : daysAgo(entry.seen),
    isCurrent: entry.id === member.id,
  }, () => chooseMember(entry.id))));
  showMember(society, member);
  showIf("invite", society.rights.invite);
  fill("stranger-list", society.strangers.map(buildStranger), t("members.nobodyNear"));
}

walkByArrows(byId("member-list"), ".entry");
byId("expel").addEventListener("click", askToExpel);
byId("hand-over").addEventListener("click", askToHandOver);
byId("invite-look").addEventListener("click", () => order({ action: "look" }));
