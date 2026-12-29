// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_SIGNS = "../server/signs.js";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "society";
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_LIMITS = { name: [3, 32], hint: [0, 120], password: [3, 24], reason: [3, 160], notice: [3, 400] };
const PREVIEW_LIGHTINGS = ["Default", "Potnr", "Hbgst", "Mzoo", "Dwiz"];
const PREVIEW_PEOPLE = ["Ada Finch", "Edmund Pellham", "Bartholomäus Featherstonehaugh", "Hugo Crowhurst", "Wilhelmina Persephone von Quillfeather-Stonebridge", "Mathilda Bexley", "Cyril Ashdown", "Ottilie Marsh"];
const PREVIEW_NOTICES = [
  "Freitag nach dem Abendessen. Wer Aufsicht hat, kommt später und klopft zweimal.",
  "Der Hausmeister steht neuerdings abends im dritten Stock. Nehmt die kleine Treppe und geht einzeln.",
  "Ottilie hat das Buch besorgt. Es liegt hinten links unter dem Tuch, bitte nicht mitnehmen.",
  "Neues Losungswort ab morgen. Sagt es nur weiter, wenn ihr für die Person geradesteht.",
];

let previewTexts = {};
let previewView = null;

function previewMembers(amount, myRank) {
  const ranks = [4, 3, 3, 2, 2, 2, 1, 1];
  const mine = ranks.indexOf(myRank);
  return Array.from({ length: amount }, (_, index) => ({ id: index + 1, name: PREVIEW_PEOPLE[index % PREVIEW_PEOPLE.length], rank: ranks[Math.min(index, 7)], isMe: index === mine, joined: 40 - index, seen: index % 4 }));
}

function previewSociety(rank, patch = {}) {
  const rights = { notice: rank >= 2, invite: rank >= 3, expel: rank >= 3, password: rank >= 3, light: rank >= 3, entrance: rank >= 4, ranks: rank >= 4 };
  return {
    id: 1,
    name: "Die Hüter der siebten Stufe",
    sign: "owl",
    rank,
    rights,
    founded: 41,
    max: 20,
    members: previewMembers(8, rank),
    strangers: rights.invite ? [{ id: 21, name: "Ignatius Thorne" }, { id: 22, name: "Rosalind Fairweather-Pettigrove" }] : [],
    notices: PREVIEW_NOTICES.map((text, index) => ({ id: index + 1, author: PREVIEW_PEOPLE[index], text, days: index * 2, canRemove: rank >= 3 })),
    entrance: { hint: "Hinter dem Wandteppich mit den tanzenden Trollen, dort wo es immer zieht.", metres: 148, movableIn: 4 },
    password: "Mondkalb",
    lighting: "Dwiz",
    isInside: false,
    ...patch,
  };
}

function previewFound(patch = {}) {
  const people = PREVIEW_PEOPLE.slice(1, 6).map((name, index) => ({ id: index + 2, name }));
  return { canFound: true, limit: 2, needed: 2, fee: 25, cash: 64, takesAccount: true, people, pending: null, ...patch };
}

function previewBook(society, found = {}, mine = []) {
  return { mode: "society", mine: society ? [{ id: society.id, name: society.name }, ...mine] : [], society, found: previewFound(found), lightings: PREVIEW_LIGHTINGS };
}

function previewLog() {
  const kinds = ["looked", "notice", "rank", "joined", "entrance", "password", "founded"];
  return kinds.map((kind, index) => ({ kind, actor: PREVIEW_PEOPLE[index % 4], target: PREVIEW_PEOPLE[(index + 2) % 5], isStaff: index < 2, detail: kind === "rank" ? "Rechte Hand" : "", at: Date.now() - index * PREVIEW_DAY_MS }));
}

function previewChosen(id) {
  const { name, sign, members, notices, password, entrance } = previewSociety(4);
  return { id, isGone: id > 9, name, sign, hint: entrance.hint, password, metres: 148, hasEntrance: true, members, inside: 3, notices, log: previewLog() };
}

function previewStaff(amount, chosen = null) {
  const names = ["Die Hüter der siebten Stufe", "Nachtfalter", "Der leere Stuhl", "Bruderschaft vom krummen Turm", "Zirkel der stillen Stunde"];
  const societies = Array.from({ length: amount }, (_, index) => ({ id: index + 1, name: names[index % names.length], sign: "owl", count: 3 + index, at: Date.now() - (index + 2) * PREVIEW_DAY_MS, isGone: index > 8 }));
  return { mode: "staff", societies, chosen, canAct: true, canVisit: true };
}

const PREVIEWS = {
  society: () => previewBook(previewSociety(4), {}, [{ id: 2, name: "Nachtfalter" }]),
  novice: () => previewBook(previewSociety(1, { entrance: null, password: "", notices: [] })),
  fresh: () => previewBook(previewSociety(4, { entrance: null, password: "", notices: [], members: previewMembers(1, 4), strangers: [], founded: 0 })),
  crowded: () => previewBook(previewSociety(3, { members: previewMembers(20, 3), notices: [...PREVIEW_NOTICES, ...PREVIEW_NOTICES, ...PREVIEW_NOTICES].map((text, index) => ({ id: index, author: PREVIEW_PEOPLE[index % 8], text: `${text} ${text}`, days: index, canRemove: true })) }), { canFound: false }, [{ id: 2, name: "Nachtfalter" }, { id: 3, name: "Zirkel der stillen Stunde" }, { id: 4, name: "Der leere Stuhl" }]),
  inside: () => previewBook(previewSociety(4, { isInside: true })),
  none: () => previewBook(null),
  lonely: () => previewBook(null, { people: [], cash: 4 }),
  pending: () => previewBook(null, { pending: { name: "Nachtfalter", sign: "moth", people: PREVIEW_PEOPLE.slice(1, 3) } }),
  staff: () => previewStaff(12),
  nostaff: () => previewStaff(0),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-societies:${name}`, { detail }));
}

function previewText(key, values = {}) {
  const text = key.split(".").reduce((part, step) => part[step], previewTexts);
  return Object.entries(values).reduce((filled, [name, value]) => filled.replaceAll(`{${name}}`, value), text);
}

function previewWith(patch) {
  return { ...previewView, society: { ...previewView.society, ...patch } };
}

function previewRank(id, rank) {
  return previewWith({ members: previewView.society.members.map((member) => (member.id === id ? { ...member, rank } : member)) });
}

const PREVIEW_ANSWERS = {
  look: ({ id }) => (previewView.mode === "staff" ? { view: { ...previewView, chosen: previewChosen(id) } } : {}),
  turn: ({ id }) => ({ view: previewWith({ id, name: previewView.mine.find((entry) => entry.id === id).name, sign: "moth" }) }),
  found: ({ name, sign }) => ({ view: { ...previewView, found: { ...previewView.found, pending: { name, sign, people: PREVIEW_PEOPLE.slice(1, 3) } } }, text: previewText("found.asked") }),
  knock: () => ({ text: previewText("knock.done") }),
  post: ({ text }) => ({ view: previewWith({ notices: [{ id: Date.now(), author: PREVIEW_PEOPLE[0], text, days: 0, canRemove: true }, ...previewView.society.notices] }), text: previewText("notices.posted") }),
  unpost: ({ id }) => ({ view: previewWith({ notices: previewView.society.notices.filter((notice) => notice.id !== id) }), text: previewText("notices.removed") }),
  invite: () => ({ text: previewText("members.invited", { name: "Ignatius Thorne" }) }),
  rank: ({ id, rank }) => ({ view: previewRank(id, rank), text: previewText("members.rankSet", { name: PREVIEW_PEOPLE[id - 1], rank: previewText(`ranks.${rank}`) }) }),
  expel: ({ id }) => ({ view: previewWith({ members: previewView.society.members.filter((member) => member.id !== id) }), text: previewText("members.expelled", { name: PREVIEW_PEOPLE[id - 1] }) }),
  place: ({ hint }) => ({ view: previewWith({ entrance: { hint, metres: 0, movableIn: 7 } }), text: previewText("entrance.placed") }),
  describe: ({ hint }) => ({ view: previewWith({ entrance: { ...previewView.society.entrance, hint } }), text: previewText("entrance.described") }),
  password: ({ password }) => ({ view: previewWith({ password }), text: previewText(password ? "knock.passwordSet" : "knock.passwordGone") }),
  lighting: ({ lighting }) => ({ view: previewWith({ lighting }), text: previewText("room.relit") }),
  leave: () => ({ view: previewBook(null) }),
  dissolve: () => ({ view: previewView.mode === "staff" ? previewStaff(12) : previewBook(null) }),
  removeNotice: () => ({ text: previewText("notices.removed") }),
  rename: ({ name }) => (name === "Blocked" ? { error: previewText("words.blocked") } : { text: previewText("staff.renamed", { name }) }),
};

function playPreview(data) {
  const answer = PREVIEW_ANSWERS[data.action]?.(data) ?? {};
  previewView = answer.view ?? previewView;
  window.setTimeout(() => {
    sendPreview("state", { ...answer, view: previewView });
    sendPreview("settled", {});
  }, PREVIEW_ANSWER_MS);
}

async function loadPreviewSigns() {
  const holder = { exports: {} };
  new Function("module", await (await fetch(PREVIEW_SIGNS)).text())(holder);
  return holder.exports;
}

async function loadPreview() {
  previewTexts = await (await fetch(PREVIEW_TEXTS)).json();
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  document.body.classList.add("preview");
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: { ...kit, ...textTable }, signs: await loadPreviewSigns(), limits: PREVIEW_LIMITS, view: previewView });
}

if (!inGame) loadPreview();
