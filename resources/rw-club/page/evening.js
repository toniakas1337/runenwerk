// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const CLOCK_MS = 1000;
const DEEDS = { signup: ["signup-deeds", "leader-deeds"], tree: ["tree-deeds", "call-foot"] };
const STEPS = ["open", "sign", "draw", "duel", "win"];

let deadlines = new Map();
let isSlipValid = () => true;

function eveningSpread({ evening }) {
  if (!evening) return "none";
  return evening.status === "signup" ? "signup" : "tree";
}

function buildDeed(key, className, run) {
  const button = build("button", `button ${className}`.trim(), t(key));
  button.type = "button";
  button.dataset.key = key;
  button.addEventListener("click", run);
  return button;
}

function askFirst(side, key, values, isValid, run) {
  askOnSlip(book, { side, title: t(`${key}Sure`), text: t(`${key}Text`, values), yes: t(key), no: t("keep") }, run);
  isSlipValid = isValid;
}

function formatRest(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function paintClocks() {
  const now = performance.now();
  for (const el of book.querySelectorAll("[data-clock]")) {
    const deadline = deadlines.get(el.dataset.clock);
    if (!deadline) continue;
    const time = formatRest(deadline.until - now);
    el.textContent = el.dataset.isSentence ? t(deadline.isLate ? "bout.late" : "bout.rest", { time }) : time;
    el.classList.toggle("late", deadline.isLate);
  }
}

function setClocks(bouts) {
  const now = performance.now();
  deadlines = new Map(bouts.map((bout) => [clockKey(bout), { until: now + bout.remaining, isLate: bout.status === "late" }]));
}

function activeBouts(evening) {
  return evening?.status === "running" ? evening.bouts.filter(isActive) : [];
}

function isIn(bout, id) {
  return bout.a === id || bout.b === id;
}

function openToDecide({ evening, canLead, me }) {
  return canLead ? activeBouts(evening).filter((bout) => !isIn(bout, me.id)) : [];
}

function versusOf(evening, bout) {
  return t("bout.versus", { a: nameOf(evening, bout.a), b: nameOf(evening, bout.b) });
}

function hasBout(bout) {
  return ({ evening }) => activeBouts(evening).some((other) => clockKey(other) === clockKey(bout));
}

function buildVerdict(evening, bout) {
  const box = build("li", "verdict");
  const rest = build("p", "remark");
  const row = build("div", "page-actions");
  const settle = (winner) => {
    liftSlip(book);
    act("decide", { tournamentId: evening.id, round: bout.round, slot: bout.slot, winner });
  };
  rest.dataset.clock = clockKey(bout);
  rest.dataset.isSentence = "yes";
  row.append(...[bout.a, bout.b].map((id) => buildSlipButton("button", t("bout.winner", { name: nameOf(evening, id) }), () => settle(id))));
  const values = { a: nameOf(evening, bout.a), b: nameOf(evening, bout.b) };
  const nobody = buildDeed("bout.nobody", "quiet risky", () => askFirst("left", "bout.nobody", values, hasBout(bout), () => settle(null)));
  nobody.dataset.key = "bout.decide";
  row.append(nobody);
  box.append(build("h3", "entry-name", versusOf(evening, bout)), rest, row);
  return box;
}

function layVerdicts(view) {
  const bouts = openToDecide(view);
  const signature = bouts.map(clockKey).join();
  const list = build("ol", "page-scroll verdicts");
  list.append(...bouts.map((bout) => buildVerdict(view.evening, bout)));
  laySlip(book, "left", t("bout.decide"), [buildPageHead(t("bout.decide")), softenEdges(list)]);
  isSlipValid = (next) => {
    const left = openToDecide(next);
    if (left.length === 0) return false;
    if (left.map(clockKey).join() !== signature) layVerdicts(next);
    return true;
  };
  paintClocks();
}

function isRunningEvening(id) {
  return ({ evening }) => evening?.id === id && ["signup", "running"].includes(evening.status);
}

function cancelDeed({ evening }) {
  return buildDeed("evening.cancel", "quiet risky", () => askFirst("right", "evening.cancel", { title: evening.title }, isRunningEvening(evening.id), () => act("cancel")));
}

function signNote({ evening, rules }) {
  if (evening.isSigned) return t("evening.signed");
  if (evening.isLeader) return t("evening.youLead");
  if (evening.entries.length >= rules.maxPlayers) return t("evening.full");
  return t(evening.isNear ? "evening.near" : "evening.far", { metres: rules.metres });
}

function signDeeds({ evening, rules }) {
  if (evening.isSigned) return [buildDeed("evening.withdraw", "quiet", () => act("withdraw"))];
  if (evening.isLeader || !evening.isNear || evening.entries.length >= rules.maxPlayers) return [];
  return [buildDeed("evening.sign", "", () => act("sign"))];
}

function buildSeat(entry, number, me) {
  const row = build("li", ["seat", !entry && "free", entry?.id === me.id && "mine"].filter(Boolean).join(" "));
  row.append(build("span", "number", String(number)));
  if (entry) row.append(buildHue(entry.house), build("span", "seat-name", entry.name), build("span", "entry-value", houseName(entry.house)));
  return row;
}

function showSignup(view) {
  const { evening, rules, me, canLead } = view;
  const { entries, leader } = evening;
  const deeds = signDeeds(view);
  writePageHead(byId("signup-head"), evening.title);
  byId("signup-facts").replaceChildren(buildFacts([
    [t("evening.leader"), leader],
    [t("evening.places"), t("evening.taken", { count: entries.length, max: rules.maxPlayers })],
    [t("evening.begin"), t("evening.beginAt", { min: rules.minPlayers })],
  ]));
  byId("signup-note").textContent = signNote(view);
  refill(byId("signup-deeds"), deeds);
  byId("signup-deeds").hidden = deeds.length === 0;
  byId("leading").hidden = !canLead;
  refill(byId("leader-deeds"), canLead ? [buildDeed("evening.start", evening.isLeader || deeds.length === 0 ? "" : "quiet", () => act("start")), cancelDeed(view)] : []);
  writePageHead(byId("list-head"), t("evening.list"));
  refill(byId("signed"), Array.from({ length: Math.max(rules.maxPlayers, entries.length) }, (_, index) => buildSeat(entries[index], index + 1, me)));
}

function isStillIn({ evening, me }) {
  return !evening.bouts.some((bout) => bout.status === "done" && isIn(bout, me.id) && bout.winner !== me.id);
}

function treeDeeds(view) {
  const { evening, canLead } = view;
  if (evening.status !== "running") return [];
  const stays = (next) => next.evening?.id === evening.id && next.evening.status === "running" && next.evening.isSigned && isStillIn(next);
  const leaving = evening.isSigned && isStillIn(view) ? [buildDeed("evening.giveUp", "quiet", () => askFirst("right", "evening.giveUp", {}, stays, () => act("withdraw")))] : [];
  return [...leaving, ...(canLead ? [cancelDeed(view)] : [])];
}

function callHead(evening, active) {
  if (evening.status === "finished") {
    const date = formatDay(evening.endedAt);
    const winner = findEntry(evening, evening.winner);
    return winner ? [winner.name, t("evening.won", { date })] : [t("evening.noWinner"), t("evening.finished", { date })];
  }
  if (active.length === 0) return [t("bout.none"), t("bout.noneText")];
  if (active.length === 1) return [versusOf(evening, active[0])];
  return [plural("bout.several", active.length), t("bout.severalText")];
}

function callFoot(view, active) {
  const { evening, me } = view;
  const next = evening.status === "running" ? evening.bouts.find(({ status }) => status === "ready") : null;
  const parts = [];
  if (openToDecide(view).length > 0) parts.push(buildDeed("bout.decide", "", () => layVerdicts(current)));
  if (active.some((bout) => isIn(bout, me.id))) parts.push(build("p", "your-turn", t("bout.yourTurn")));
  else if (next) parts.push(build("p", "remark", t("bout.next", { versus: versusOf(evening, next) })));
  return parts;
}

function showBracket(view) {
  const { evening, me } = view;
  const active = activeBouts(evening);
  const deeds = treeDeeds(view);
  const clock = byId("call-clock");
  writePageHead(byId("tree-head"), evening.title, t("evening.running", { leader: evening.leader }));
  writePageHead(byId("call-head"), ...callHead(evening, active));
  clock.hidden = active.length !== 1;
  if (active.length === 1) {
    clock.dataset.clock = clockKey(active[0]);
    clock.dataset.isSentence = "yes";
  }
  showTree(evening, me);
  refill(byId("tree-deeds"), deeds);
  byId("tree-deeds").hidden = deeds.length === 0;
  refill(byId("call-foot"), callFoot(view, active));
}

function buildStep(key, index, rules) {
  const row = build("li", "step");
  row.append(build("span", "number", String(index + 1)), build("p", "", t(`steps.${key}`, { metres: rules.metres, min: rules.minPlayers, max: rules.maxPlayers })));
  return row;
}

function placeOpening({ evening, canLead }) {
  const form = byId("opening");
  const place = byId(evening ? "tree-place" : "none-place");
  if (form.parentElement !== place) place.append(form);
  form.hidden = !canLead || (Boolean(evening) && evening.status !== "finished");
  place.hidden = form.hidden;
}

function clearOtherDeeds(spread) {
  for (const [name, ids] of Object.entries(DEEDS)) {
    if (name !== spread) ids.forEach((id) => byId(id).replaceChildren());
  }
}

function showEvening(view) {
  const { evening, rules } = view;
  const spread = eveningSpread(view);
  setClocks(activeBouts(evening));
  placeOpening(view);
  clearOtherDeeds(spread);
  if (spread === "none") byId("steps").replaceChildren(...STEPS.map((key, index) => buildStep(key, index, rules)));
  if (spread === "signup") showSignup(view);
  if (spread === "tree") showBracket(view);
  if (!isSlipValid(view)) liftSlip(book);
  paintClocks();
}

window.setInterval(paintClocks, CLOCK_MS);
