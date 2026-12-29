// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_VARIANT = decodeURIComponent(window.location.hash.slice(1)) || "board";
const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_HOUSES = ["ravenclaw", "gryffindor", "slytherin", "hufflepuff"];
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_ANSWER_MS = 350;
const PREVIEW_NAMES = 16;
const PREVIEW_ME = 3;
const PREVIEW_STRANGER = 99;
const PREVIEW_EVENINGS = {
  signup: { status: "signup", count: 9 },
  signupFar: { status: "signup", count: 4, isFar: true },
  signupFull: { status: "signup", count: 16 },
  signupLead: { status: "signup", count: 9, isLead: true },
  running: { status: "running", count: 11, round: 2, done: [0, 3], live: [2] },
  turn: { status: "running", count: 16, round: 1, done: [0], live: [2] },
  three: { status: "running", count: 3, round: 1, live: [0] },
  six: { status: "running", count: 6, round: 2, done: [0], live: [1] },
  late: { status: "running", count: 8, round: 1, done: [0], live: [1], liveStatus: "late", isLead: true },
  many: { status: "running", count: 16, round: 1, done: [0, 4], live: [1, 3, 6], isLead: true, isLong: true },
  final: { status: "running", count: 16, round: 4, live: [0] },
  pause: { status: "running", count: 8, round: 2 },
  finished: { status: "finished", count: 16, round: 9 },
  finishedLead: { status: "finished", count: 5, round: 9, isLead: true },
  noWinner: { status: "finished", count: 4, round: 2, isVoid: true },
  lead: { isLead: true },
};
const PREVIEW_NEXT = { open: "signupLead", start: "late", cancel: "lead", decide: "finished" };

let previewVariant = PREVIEW_VARIANT;
let previewSigned = !["signup", "signupFar", "signupFull"].includes(PREVIEW_VARIANT);
let previewSeason = 3;

function previewEntries(count, isLong) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: isLong && index % 5 === 1 ? t("preview.longName") : t(`preview.names.n${index % PREVIEW_NAMES}`),
    house: index === 12 ? null : PREVIEW_HOUSES[(index * 3) % 4],
    isOut: false,
  }));
}

function playPreviewBout(bout, { round: until, done = [], live = [], liveStatus = "called", isVoid }) {
  const { a, b, round: number, slot, isFed } = bout;
  const blank = { ...bout, winner: null, remaining: 0 };
  if (!isFed) return { ...blank, status: "waiting", a: null, b: null };
  if (a === null || b === null) return { ...blank, status: "done", winner: a ?? b };
  if (number < until || (number === until && done.includes(slot))) return { ...blank, status: "done", winner: Math.min(a, b) };
  if (isVoid) return { ...blank, status: "done" };
  if (number === until && live.includes(slot)) return { ...blank, status: liveStatus, remaining: 281000 - slot * 27000 };
  return { ...blank, status: "ready" };
}

function previewBouts(plan) {
  const rounds = Math.ceil(Math.log2(plan.count));
  const first = 2 ** (rounds - 1);
  let bouts = Array.from({ length: first }, (_, slot) => ({ round: 1, slot, a: slot + 1, b: slot + 1 + first > plan.count ? null : slot + 1 + first, isFed: true }));
  let played = [];
  for (let number = 1; number <= rounds; number += 1) {
    const results = bouts.map((bout) => playPreviewBout(bout, plan));
    played = [...played, ...results];
    bouts = Array.from({ length: Math.floor(results.length / 2) }, (_, slot) => {
      const [left, right] = [results[slot * 2], results[slot * 2 + 1]];
      return { round: number + 1, slot, a: left.winner, b: right.winner, isFed: left.status === "done" && right.status === "done" };
    });
  }
  return played;
}

function previewEvening(plan) {
  if (!plan?.status) return null;
  const isSignup = plan.status === "signup";
  const entries = previewEntries(plan.count, plan.isLong);
  const bouts = isSignup ? [] : previewBouts(plan);
  return {
    id: 4,
    title: t(plan.isLong ? "preview.longTitle" : "preview.title"),
    leader: t("preview.leader"),
    isLeader: Boolean(plan.isLead),
    status: plan.status,
    winner: plan.status === "finished" ? bouts.at(-1).winner : null,
    endedAt: Date.now() - PREVIEW_DAY_MS,
    entries: isSignup && !previewSigned ? entries.filter(({ id }) => plan.count > 15 || id !== PREVIEW_ME).map((entry) => (entry.id === PREVIEW_ME ? { ...entry, id: PREVIEW_STRANGER } : entry)) : entries,
    bouts,
    isSigned: !plan.isLead && previewSigned,
    isNear: !plan.isFar,
  };
}

function previewRows(count, isLong) {
  return previewEntries(count, isLong).map((entry, index) => ({
    ...entry,
    place: index + 1,
    rating: 1184 - index * 13,
    duels: Math.max(1, 17 - index) + 5 + (index % 3) + (index % 4 === 0 ? 2 : 0),
    wins: Math.max(1, 17 - index),
    losses: 5 + (index % 3),
    draws: index % 4 === 0 ? 2 : 0,
  }));
}

function buildPreview() {
  const plan = PREVIEW_EVENINGS[previewVariant];
  const isEmpty = previewVariant === "empty";
  const isLong = previewVariant === "long";
  const isOutside = isEmpty || previewVariant === "fresh" || Boolean(plan?.isLead);
  const rows = isEmpty ? [] : previewRows(isLong ? 50 : 16, isLong);
  const ratings = isEmpty ? [1000, 1000, 1000, 1000] : [1128, 1096, 1041, 1012];
  const blank = { place: null, rating: 984, duels: 1, wins: 0, losses: 1, draws: 0, missing: 2 };
  return {
    me: { id: isOutside ? PREVIEW_STRANGER : PREVIEW_ME, name: plan?.isLead ? t("preview.leader") : t("preview.names.n2"), house: plan?.isLead ? null : "slytherin" },
    canLead: Boolean(plan?.isLead),
    season: { id: previewSeason, kind: "school", number: isEmpty ? 0 : previewSeason - 1, end: Date.now() + (previewSeason === 3 ? 23 : -40) * PREVIEW_DAY_MS, isCurrent: previewSeason === 3 },
    seasons: isEmpty ? [3] : [3, 2],
    board: { rows, houses: PREVIEW_HOUSES.map((house, index) => ({ house, rating: ratings[index], wins: 20 - index, members: isEmpty ? 0 : 6 - index })) },
    own: isOutside ? blank : { ...rows[PREVIEW_ME - 1], missing: 0 },
    evening: previewEvening(plan),
    rules: { pairPerDay: 3, minDuels: 3, start: 1000, bestOfHouse: 5, metres: 30, minPlayers: 3, maxPlayers: 16, titleMax: 60 },
  };
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function playPreview(name, data) {
  if (name === "close") {
    sendPreview("rw-club:close", {});
    return;
  }
  if (data.action === "season") previewSeason = data.id;
  if (data.action === "sign") previewSigned = true;
  if (data.action === "withdraw") previewSigned = false;
  previewVariant = PREVIEW_NEXT[data.action] ?? previewVariant;
  window.setTimeout(() => sendPreview("rw-club:view", { action: data.action, text: "", view: buildPreview() }), PREVIEW_ANSWER_MS);
}

function startPreview() {
  document.body.classList.add("preview");
  sendPreview("rw-club:open", { locale: textCode, texts: textTable, view: buildPreview() });
  if (PREVIEW_EVENINGS[PREVIEW_VARIANT] || PREVIEW_VARIANT === "none") loadFonts().then(() => goTo("evening"));
}

function loadPreviewKit() {
  return loadPreviewTexts(PREVIEW_KIT_TEXTS).then(() => textTable, () => ({}));
}

if (!inGame) {
  loadPreviewKit()
    .then((kit) => loadPreviewTexts(PREVIEW_TEXTS).then(() => setTexts(textCode, { ...kit, ...textTable })))
    .then(startPreview);
}
