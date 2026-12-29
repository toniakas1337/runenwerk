// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let chosenTask = 0;

function openTask(id = chosenTask) {
  return view.own.open.find((entry) => entry.id === id) ?? null;
}

function pauseEnd({ pauseMs }) {
  return receivedAt + pauseMs;
}

function isPaused(entry) {
  return pauseEnd(entry) > Date.now();
}

function stateOf({ tries, right, count, isRead }) {
  if (tries) return t("open.best", { right, count });
  return isRead ? t("open.readDone") : "";
}

function buildTask(entry) {
  return buildEntry({ id: `task-${entry.id}`, lead: subjectName(entry.subject), name: entry.chapterTitle, remark: t("until", { date: dueDay(entry.dueAt) }), value: stateOf(entry), isCurrent: entry.id === chosenTask, isUnseen: !entry.isSeen }, () => {
    chosenTask = entry.id;
    showOpen();
  });
}

function buildDetentions() {
  const { detentions } = view.own;
  if (!detentions.length) return [];
  return [
    build("h3", "page-sub", t("open.detention")),
    buildList(...detentions.map(({ reason, by }) => buildLine({ name: reason, remark: t("open.detentionBy", { name: by }) }))),
    build("p", "remark", t("open.detentionRemark")),
  ];
}

function buildReadStep(entry) {
  const button = buildSlipButton("button quiet", t("open.openBook"), () => order("read", { task: entry.id }));
  button.dataset.key = "step-read";
  return buildLine({ front: 1, name: t("open.read"), remark: entry.isRead ? t("open.readDone") : t("open.readRemark") }, button);
}

function questionsRemark(entry) {
  const best = entry.tries ? `${t("open.best", { right: entry.right, count: entry.count })}. ` : "";
  if (!entry.triesLeft) return best + t("open.noTries");
  if (isPaused(entry)) return best + t("open.paused", { time: clockAt(pauseEnd(entry)) });
  return best + plural("open.tries", entry.triesLeft);
}

function buildQuestionsStep(entry) {
  const button = buildSlipButton("button quiet", t(entry.tries ? "open.again" : "open.begin"), () => order("questions", { task: entry.id }));
  button.dataset.key = "step-questions";
  button.disabled = (view.rules.readFirst && !entry.isRead) || isPaused(entry);
  return buildLine({ front: 2, name: t("open.questions"), remark: questionsRemark(entry) }, ...(entry.triesLeft ? [button] : []));
}

function buildEssayStep(entry) {
  const button = buildSlipButton("button quiet", t("open.write"), () => openEssay(entry));
  const { length } = essayOf(entry);
  button.dataset.key = "step-essay";
  return buildLine({ front: 3, name: t("open.essay"), remark: length ? t("open.letters", { count: length }) : t("open.essayRemark", { min: view.rules.essayMin }) }, button);
}

function askToHand(entry) {
  const text = t(entry.triesLeft && entry.right < entry.count ? "open.handWithTries" : "open.handText");
  askOnSlip(book, { side: "right", title: t("open.handTitle"), text, yes: t("open.hand"), no: t("open.keep") }, () => {
    keepDraft();
    order("hand", { task: entry.id, text: entry.question ? essayOf(entry) : "" });
  });
}

function canHand(entry) {
  return entry.tries > 0 && (!entry.question || essayOf(entry).trim().length >= view.rules.essayMin);
}

function buildTaskPage(entry) {
  const hand = buildSlipButton("button", t("open.hand"), () => askToHand(entry));
  hand.disabled = !canHand(entry);
  hand.dataset.key = "hand";
  const steps = [buildReadStep(entry), buildQuestionsStep(entry), ...(entry.question ? [buildEssayStep(entry)] : [])];
  return [
    buildPageHead(entry.chapterTitle, placeOf(entry)),
    buildFacts([
      [t("open.from"), entry.isFromCalendar ? t("open.calendar") : entry.teacher],
      [t("open.due"), dueDay(entry.dueAt)],
    ]),
    buildScroll(...(entry.question ? [build("p", "asked", entry.question)] : []), build("h3", "page-sub", t("open.steps")), buildList(...steps)),
    buildActions(hand),
  ];
}

function openRemark() {
  if (view.own.open.length) return plural("open.remark", view.own.open.length);
  return t(view.own.year ? "open.none" : "open.adult");
}

function showOpen() {
  const entries = view.own.open;
  if (!openTask()) chosenTask = entries[0]?.id ?? 0;
  writePageHead(byId("open-head"), t("open.title"), openRemark());
  refill(byId("open-list"), [...entries.map(buildTask), ...buildDetentions()]);
  refill(byId("task"), openTask() ? buildTaskPage(openTask()) : [buildPageSigil(2)]);
}

walkByArrows(byId("open-list"), ".entry");
