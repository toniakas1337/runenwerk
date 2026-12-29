// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let talkForm = null;
let talkChosen = 0;
let isStarting = false;

function chooseTalk(id) {
  talkChosen = id;
  isStarting = id === 0;
  showTalk();
}

function showGossip({ id, text, heardAt, isOwn, freshness, spread, tellsLeft }) {
  const quote = build("p", "gossip", text);
  const facts = [
    [t(isOwn ? "talk.startedAt" : "talk.heardAt"), ago(heardAt)],
    [t("talk.state"), t(`freshness.${freshness}`)],
    ...(spread ? [[t("talk.spread"), t(`spread.${spread}`)]] : []),
  ];
  const tell = buildDeed("button", "talk.tell", () => order({ action: "tell", id }));
  tell.disabled = tellsLeft === 0;
  writePageHead(byId("talk-head"), t(isOwn ? "talk.own" : "talk.heard"));
  refill(byId("talk-body"), [
    quote,
    buildFacts(facts),
    buildDeeds(tell, buildDeed("button quiet", "talk.forget", () => askForget(id)), !isOwn && buildDeed("button quiet risky", "report.do", () => askReport(id, "left"))),
    build("p", "remark deed-hint", tellsLeft ? `${t("talk.tellHint", { time: howLong(limits.talkHours) })} ${plural("talk.tellsLeft", tellsLeft)}` : t("talk.toldEnough")),
  ]);
}

function askForget(id) {
  askOnSlip(book, { side: "left", title: t("talk.forget"), text: t("talk.forgetSure"), yes: t("talk.forgetDo"), no: t("back") }, () => order({ action: "forget", id }));
}

function showTalkForm({ ban }) {
  writePageHead(byId("talk-head"), t("talk.new"), ban ? "" : t("talk.newHint", { time: howLong(limits.talkHours) }));
  keepOrFill(byId("talk-body"), ban ? [buildBan(ban)] : [talkForm.el]);
}

function showTalk() {
  const { heard } = current;
  const chosen = isStarting ? null : (heard.find(({ id }) => id === talkChosen) ?? heard[0]);
  talkChosen = chosen?.id ?? 0;
  fillList("talk-list", heard.map(({ id, text, heardAt, freshness, isOwn }) => buildEntry({
    id: `talk-${id}`,
    name: shorten(text),
    remark: `${t(isOwn ? "talk.fromYou" : "talk.pickedUp", { day: ago(heardAt) })}, ${t(`freshness.${freshness}`)}`,
    isCurrent: id === talkChosen,
  }, () => chooseTalk(id))), t("talk.none"));
  byId("talk-new").setAttribute("aria-pressed", String(!chosen));
  if (chosen) showGossip(chosen);
  else showTalkForm(current);
}

function settleTalk(chosen) {
  if (!chosen) return;
  talkForm.reset();
  talkChosen = chosen;
  isStarting = false;
}

function setUpTalk() {
  talkForm = buildWriting("rumor", "start");
  talkChosen = 0;
  isStarting = false;
}

byId("talk-new").addEventListener("click", () => {
  chooseTalk(0);
  if (!current.ban) talkForm.focus();
});
walkByArrows(byId("talk-list"), ".entry");
