// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BAN_HOURS = 24;
const BAN_HOURS_MAX = 87600;
const BAN_SPANS = [["day", 24], ["days", 72], ["week", 168], ["month", 720], ["forever", 0]];
const ACCOUNT_SHORT = 8;
const PASSING_MS = 140;
const SLOTS = 2 ** 32;
const SELECT_KEYS = { ArrowUp: -1, ArrowDown: 1 };
const DEED_KEYS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
const DEED_RUNES = { "go-to": 7, bring: 9, freeze: 10, unfreeze: 10, heal: 0, warn: 4, kick: 6, ban: 3 };
const SEARCHABLE = /^[\p{L}\p{N}]$/u;

const list = setUpList(byId("roster"), byId("track"), buildPerson);
let players = [];
let matches = [];
let record = null;
let selected = null;
let sheet = "history";
let listSnapshot = "";
let fileSnapshot = "";
let headSnapshot = "";
let wantsDeeds = false;
let isFreshSearch = false;
let passingTimer = 0;

function conditionOf(entry) {
  return [entry.dead ? t("condition.down") : "", entry.frozen ? t("condition.frozen") : ""].filter(Boolean).join(", ");
}

function jobOf(entry) {
  return entry.job && entry.onDuty ? t("list.onDuty", { job: entry.job }) : entry.job;
}

function matchesWord(entry, word) {
  const parts = [entry.character, entry.player, entry.job, entry.roles, entry.account, houseName(entry.house), `#${entry.number}`];
  return parts.some((part) => String(part).toLowerCase().includes(word));
}

function describePerson(entry) {
  const player = entry.character ? entry.player : t("list.choosing");
  const parts = section === "staff"
    ? [["condition", conditionOf(entry)], ["", player], ["", entry.place]]
    : [["condition", conditionOf(entry)], ["", player], ["office", entry.roles], ["", jobOf(entry)]];
  return parts.filter(([, text]) => text).flatMap(([className, text], i) => [i ? " · " : "", build("span", className, text)]);
}

function buildPerson(entry) {
  const row = buildEntry({
    id: `person-${entry.number}`,
    name: entry.character || entry.player,
    remark: " ",
    value: section === "staff" ? entry.roles : t("list.number", { number: entry.number % SLOTS }),
    isCurrent: entry.number === selected,
  }, () => choose(entry.number));
  row.classList.add("person");
  if (entry.house) row.dataset.house = entry.house;
  row.querySelector(".entry-remark").replaceChildren(...describePerson(entry));
  row.prepend(build("i", entry.character ? "house-mark" : "house-mark hollow"));
  return row;
}

function tallyText(word) {
  if (section === "staff") return plural("staff.count", matches.length);
  return word ? plural("list.found", matches.length, { all: players.length }) : plural("list.connected", players.length);
}

function drawList() {
  const isStaff = section === "staff";
  const word = isStaff ? "" : byId("search").value.trim().toLowerCase();
  const circle = isStaff ? players.filter((entry) => entry.roles) : players;
  matches = circle.filter((entry) => !word || matchesWord(entry, word));
  byId("people-title").textContent = t(`sections.${isStaff ? "staff" : "players"}`);
  byId("search-field").hidden = isStaff;
  byId("nobody").hidden = matches.length > 0;
  byId("nobody").textContent = t(word ? "list.noMatch" : "list.empty");
  byId("tally").textContent = tallyText(word);
  list.set(matches);
}

function recordName() {
  return record.character || record.player;
}

function actionFor(action, text, run, isRisky) {
  return record.can.includes(action) ? { action, text, run, isRisky } : null;
}

function askWarn() {
  const number = record.number;
  ask({ title: t("warn.title", { name: recordName() }), button: t("warn.confirm"), reason: t("warn.reason"), run: ({ reason }) => act("warn", { number, reason }) });
}

function askKick() {
  const number = record.number;
  ask({ title: t("kick.title", { name: recordName() }), button: t("kick.confirm"), reason: t("kick.reason"), isRisky: true, run: ({ reason }) => act("kick", { number, reason }) });
}

function askBan() {
  const number = record.number;
  const choices = BAN_SPANS.map(([id, hours]) => [hours, t(`ban.spans.${id}`)]);
  ask({
    title: t("ban.title", { name: recordName() }),
    button: t("ban.confirm"),
    number: { label: t("ban.hours"), invalid: "ban.range", preset: BAN_HOURS, min: 0, max: BAN_HOURS_MAX, choices },
    reason: t("ban.reason"),
    isRisky: true,
    run: ({ number: hours, reason }) => act("ban", { number, reason, hours }),
  });
}

function listDeeds() {
  const number = record.number;
  return [
    actionFor("go-to", t("actions.goTo"), () => act("go-to", { number })),
    actionFor("bring", t("actions.bring"), () => act("bring", { number })),
    record.frozen
      ? actionFor("unfreeze", t("actions.unfreeze"), () => act("unfreeze", { number }))
      : actionFor("freeze", t("actions.freeze"), () => act("freeze", { number })),
    actionFor("heal", t(record.dead ? "actions.revive" : "actions.heal"), () => act("heal", { number })),
    actionFor("warn", t("actions.warn"), askWarn),
    actionFor("kick", t("actions.kick"), askKick, true),
    actionFor("ban", t("actions.ban"), askBan, true),
  ].filter(Boolean);
}

function buildDeed(deed) {
  const button = build("button", deed.isRisky ? "deed risky" : "deed");
  button.type = "button";
  button.dataset.key = `deed-${deed.action === "unfreeze" ? "freeze" : deed.action}`;
  button.append(shape("svg", { viewBox: "0 0 16 22", "aria-hidden": "true" }, [shape("path", { d: RUNES[DEED_RUNES[deed.action]] })]), build("span", "", deed.text));
  button.addEventListener("click", deed.run);
  return button;
}

function visibleEntry() {
  const entry = record ?? players.find((other) => other.number === selected);
  return entry && (section !== "staff" || entry.roles) ? entry : null;
}

function buildFileHead(entry) {
  const origin = [entry.character ? t("list.playedBy", { player: entry.player }) : t("list.choosing"), t("list.number", { number: entry.number % SLOTS }), entry.account ? t("file.account", { account: entry.account.slice(0, ACCOUNT_SHORT) }) : ""];
  const life = [houseName(entry.house), entry.roles, jobOf(entry), entry.place].filter(Boolean).join(" · ");
  const head = buildPageHead(entry.character || entry.player, origin.filter(Boolean).join(" · "));
  if (life) head.append(build("p", "life", life));
  if (conditionOf(entry)) head.append(build("p", "condition", conditionOf(entry)));
  if (entry.house) {
    head.dataset.house = entry.house;
    head.prepend(buildCrest(entry.house));
  }
  return head;
}

function drawFileHead(entry) {
  const head = entry ? buildFileHead(entry) : null;
  const snapshot = head ? `${entry.number}${head.outerHTML}` : "";
  if (snapshot === headSnapshot) return;
  headSnapshot = snapshot;
  byId("file-head").replaceChildren(...(head ? [head] : []));
}

function buildTab(id) {
  const tab = buildQuietButton(t(`sheets.${id}`), () => openSheet(id));
  tab.dataset.key = `sheet-${id}`;
  tab.setAttribute("aria-pressed", String(id === sheet));
  return tab;
}

function idleTexts() {
  if (section === "staff") return [t("staff.text"), t("staff.choose")];
  return [t("file.none"), t("file.keys")];
}

function drawFile() {
  const entry = visibleEntry();
  const isReady = Boolean(entry && record);
  const sheets = isReady ? Object.keys(SHEETS).filter((id) => SHEETS[id].isAvailable()) : [];
  if (isReady && !sheets.includes(sheet)) sheet = sheets[0];
  drawFileHead(entry);
  refill(byId("deeds"), isReady ? listDeeds().map(buildDeed) : []);
  refill(byId("file-tabs"), sheets.map(buildTab));
  byId("file-tabs").hidden = !isReady;
  byId("file-body").classList.toggle("idle", !entry);
  if (isReady) refill(byId("file-body"), SHEETS[sheet].build());
  else byId("file-body").replaceChildren(...(entry ? [build("p", "page-empty", t("file.loading"))] : buildIdlePage(section === "staff" ? 4 : 5, ...idleTexts())));
}

function openSheet(id) {
  sheet = id;
  drawFile();
  byId("file-body").scrollTop = 0;
}

function focusDeeds() {
  wantsDeeds = false;
  (byId("deeds").firstElementChild ?? byId("file-tabs").firstElementChild)?.focus({ preventScroll: true });
}

function enterFile() {
  if (record) focusDeeds();
  else wantsDeeds = true;
}

function forgetFile() {
  clearTimeout(passingTimer);
  record = null;
  fileSnapshot = "";
  wantsDeeds = false;
  if (openQuestion) liftSlip(book);
}

function choose(number, isPassing) {
  const fetchRecord = () => request("character", { number });
  forgetFile();
  isFreshSearch = false;
  selected = number;
  drawList();
  drawFile();
  byId("file-body").scrollTop = 0;
  if (isPassing) passingTimer = setTimeout(fetchRecord, PASSING_MS);
  else fetchRecord();
}

function deselect() {
  forgetFile();
  selected = null;
  drawList();
  drawFile();
}

function moveSelection(step) {
  if (!matches.length) return;
  const current = matches.findIndex((entry) => entry.number === selected);
  const next = Math.max(0, Math.min(matches.length - 1, current + step));
  if (matches[next].number === selected) return;
  const isOnRow = byId("track").contains(document.activeElement);
  choose(matches[next].number, true);
  list.show(next);
  if (isOnRow) byId("track").querySelector('[aria-current="true"]')?.focus({ preventScroll: true });
}

function takeList(data) {
  const snapshot = JSON.stringify(data.players);
  if (snapshot === listSnapshot) return;
  listSnapshot = snapshot;
  players = data.players;
  drawList();
}

function takeRecord(data) {
  if (data.missing) {
    if (data.number !== selected) return;
    deselect();
    remind(t("file.gone"));
    return;
  }
  const snapshot = JSON.stringify(data.character);
  if (data.character.number !== selected || snapshot === fileSnapshot) return;
  fileSnapshot = snapshot;
  record = data.character;
  drawFile();
  if (wantsDeeds) focusDeeds();
}

function pickFirst() {
  isFreshSearch = false;
  if (matches[0].number !== selected) choose(matches[0].number);
}

function onPeopleKey(event) {
  const row = event.target.closest(".person");
  if (SELECT_KEYS[event.key]) {
    event.preventDefault();
    moveSelection(SELECT_KEYS[event.key]);
  } else if (event.key === "Enter" && matches.length) {
    event.preventDefault();
    if (event.repeat) return;
    if (row && row.getAttribute("aria-current") !== "true") row.click();
    else if (!row && (isFreshSearch || !matches.some((entry) => entry.number === selected))) pickFirst();
    enterFile();
  }
}

function onDeedKey(event) {
  if (event.repeat && ["Enter", " "].includes(event.key)) event.preventDefault();
  const step = DEED_KEYS[event.key];
  if (!step) return;
  const deeds = [...byId("deeds").children];
  const place = deeds.indexOf(event.target.closest(".deed"));
  event.preventDefault();
  if (place + step >= 0) deeds[Math.min(deeds.length - 1, place + step)].focus();
  else if (event.key === "ArrowUp" && section === "players") byId("search").focus();
}

function catchTyping(event) {
  const field = byId({ players: "search", log: "log-search" }[section] ?? "");
  if (!isOpen || !field || bookState.get(book).slip || event.ctrlKey || event.altKey || event.metaKey) return;
  if (!isTypingInto(event.target) && SEARCHABLE.test(event.key)) field.focus({ preventScroll: true });
}

function refreshPeople() {
  request("players");
  if (selected !== null) request("character", { number: selected });
}

function enterPeople() {
  drawList();
  drawFile();
}

byId("search").addEventListener("input", () => {
  byId("roster").scrollTop = 0;
  isFreshSearch = byId("search").value.trim() !== "";
  drawList();
});
byId("people").addEventListener("keydown", onPeopleKey);
byId("deeds").addEventListener("keydown", onDeedKey);
window.addEventListener("keydown", catchTyping);

receivers.players = takeList;
receivers.character = takeRecord;
entrances.staff = enterPeople;
entrances.players = () => {
  enterPeople();
  byId("search").focus({ preventScroll: true });
};
refreshers.players = refreshPeople;
refreshers.staff = refreshPeople;
finishers.kick = finishers.ban = ({ number }) => {
  if (number === selected) deselect();
};
