// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "desk";
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_HOUR = 3600000;
const PREVIEW_LIMITS = { note: 280, notice: 400, title: 40, rumor: 140, reason: 160, boardTitle: 40, noteHours: 72, boardHours: 168, talkHours: 6, slipMetres: 2.5, hasBoardModel: true };
const PREVIEW_PEOPLE = ["Edmund Pellham", "Ada Finch", "Hugo Crowhurst", "Wilhelmina Persephone von Quillfeather-Stonebridge"];
const PREVIEW_GOSSIP = [
  ["Im dritten Stock soll nachts jemand Geige spielen. Dabei hat da oben niemand eine Geige.", "fresh"],
  ["Der Hausmeister … seine Katze selbst nicht wiedergefunden und … heimlich eine neue gekauft.", "going"],
  ["Wer am Donnerstag den Kürbissaft trinkt, ist selbst schuld.", "fading"],
];
const PREVIEW_NOTES = [
  { text: "Um neun hinter den Gewächshäusern. Bring die Laterne mit und sag Hugo nichts davon, der redet im Schlaf.", hand: "hasty", isUnread: true },
  { text: "Dein Aufsatz über Mondkälber war gut.\nMeiner auch. Es war nämlich derselbe.", hand: "block" },
  { text: "Ich habe gesehen, wer die Tinte vertauscht hat. Leg drei Schokofrösche auf die Fensterbank am Uhrenturm, dann vergesse ich es wieder.", hand: "neat", isOwn: true },
  { text: "Danke für neulich. Der Schal kommt zurück, sobald er trocken ist.", hand: "neat", signature: "Ada Finch" },
];
const PREVIEW_NOTICES = [
  { title: "Kröte entlaufen", text: "Hört auf Balthasar, wenn sie will. Zuletzt gesehen in der Suppe am Lehrertisch. Bitte nicht erschrecken, sie erschrickt zurück.", hand: "neat", signature: "Edmund Pellham", hours: 3 },
  { title: "Nachhilfe in Kräuterkunde", text: "Ich erkläre dir alles, was beißt. Dienstags nach dem Abendessen im Innenhof.", hand: "neat", signature: "Ada Finch", hours: 30 },
  { title: "WER HAT MEINEN LINKEN STIEFEL", text: "Ich weiß, dass du hier vorbeikommst. Du bist der mit den zwei linken Stiefeln.", hand: "block", hours: 50 },
  { title: "Schachrunde sucht Verlierer", text: "Wir gewinnen seit Wochen nur noch gegeneinander. Komm vorbei und verlier mal ordentlich.", hand: "hasty", hours: 60 },
  { title: "Gedicht über das Mittagessen", text: "Der Kohl war grün,\nder Kohl war alt,\nder Kohl war gestern schon mal kalt.\n\nIch aß ihn doch\nund bin noch hier,\ndoch wer ihn kocht, der graut es mir.\n\nMorgen gibt es wieder Kohl.", hand: "hasty", isOwn: true, hours: 80 },
  { title: "Tausche", text: "Einen fast vollständigen Satz Kesselchen gegen einen Satz, der ganz vollständig ist.", hand: "neat", signature: "Wilhelmina Persephone von Quillfeather-Stonebridge", hours: 100 },
  { title: "Achtung, Treppe", text: "Die im Westflügel hat schlechte Laune.", hand: "block", hours: 120 },
];
const PREVIEW_TRAIL = [
  ["report", 1, "", "Beleidigt mich als Spielerin, nicht meine Figur."],
  ["take", 1, "", ""],
  ["door", 0, "", ""],
  ["write", 0, "", ""],
];

let previewTexts = {};
let previewView = null;

function previewDesk(patch = {}) {
  return {
    mode: "desk",
    ban: null,
    heard: PREVIEW_GOSSIP.map(([text, freshness], index) => ({ id: index + 1, text, freshness, heardAt: Date.now() - index * 26 * PREVIEW_HOUR, isOwn: index === 2, spread: index === 2 ? "some" : "", tellsLeft: 2 - index })),
    notes: PREVIEW_NOTES.map((note, index) => ({ id: index + 11, kind: "note", title: "", signature: "", isOwn: false, isUnread: false, ...note })),
    people: PREVIEW_PEOPLE.map((name, index) => ({ id: index + 1, name })),
    ...patch,
  };
}

function previewBoard(patch = {}) {
  const notices = PREVIEW_NOTICES.map(({ hours, ...notice }, index) => ({ id: index + 21, kind: "notice", signature: "", isOwn: false, at: Date.now() - hours * PREVIEW_HOUR, isFresh: hours < 24, ...notice }));
  return { mode: "board", boardId: 1, title: "Schwarzes Brett am Großen Saal", ban: null, isWarden: true, isFull: false, scraps: 2, notices, ...patch };
}

function previewStaff(patch = {}) {
  const texts = [...PREVIEW_NOTES, ...PREVIEW_NOTICES, ...PREVIEW_GOSSIP.map(([text]) => ({ text }))].map(({ title = "", text }, index) => {
    const kind = index < 4 ? "note" : index < 11 ? "notice" : "rumor";
    const state = { note: "carried", notice: "pinned", rumor: "talked" }[kind];
    return { id: index + 1, kind, title, body: text, author: PREVIEW_PEOPLE[index % 4], state: index === 3 ? "gone" : state, isHidden: index === 1, at: Date.now() - index * 7 * PREVIEW_HOUR };
  });
  return {
    mode: "staff",
    canRead: true,
    canBuild: true,
    days: [1, 7, 30],
    search: "",
    kind: "",
    reports: texts.slice(0, 2).map((text, index) => ({ ...text, reports: index * 2 + 1, reportedAt: Date.now() - index * PREVIEW_HOUR })),
    texts,
    picked: null,
    suspensions: [{ account: 12, name: PREVIEW_PEOPLE[2], reason: "Hat auf Zetteln Mitspieler beleidigt.", until: Date.now() + 60 * PREVIEW_HOUR, isOwn: false }],
    boards: ["Großer Saal", "Uhrenturm", "Hogsmeade, am Brunnen"].map((title, index) => ({ id: index + 1, title, hasModel: index > 0, area: index === 2 ? "HM" : "HW" })),
    ...patch,
  };
}

function previewPicked(id) {
  const text = previewStaff().texts.find((entry) => entry.id === id);
  const trail = PREVIEW_TRAIL.map(([action, who, other, detail], index) => ({ action, who: PREVIEW_PEOPLE[who], other, detail, at: Date.now() - index * PREVIEW_HOUR }));
  return { ...text, isOwn: id === 3, account: 40 + id, isSigned: false, board: text.kind === "notice" ? "Großer Saal" : "", area: "HW", spot: [12840, -5210, 903], trail };
}

const PREVIEW_BAN = { reason: "Hat auf Zetteln Mitspieler beleidigt.", until: "3. Januar um 18:00" };
const PREVIEWS = {
  desk: () => previewDesk({ notes: previewDesk().notes.slice(1) }),
  notes: () => previewDesk(),
  fresh: () => previewDesk({ heard: [], notes: [], people: [] }),
  banned: () => previewDesk({ heard: [], notes: [], ban: PREVIEW_BAN }),
  lonely: () => previewDesk({ people: [] }),
  board: () => previewBoard(),
  pupil: () => previewBoard({ isWarden: false, scraps: 0 }),
  full: () => previewBoard({ isFull: true, scraps: 0, notices: [...previewBoard().notices, ...previewBoard().notices.map((notice) => ({ ...notice, id: notice.id + 40 }))] }),
  empty: () => previewBoard({ notices: [], scraps: 0 }),
  found: () => ({ mode: "found", isUnderDoor: false, note: previewDesk().notes[0] }),
  door: () => ({ mode: "found", isUnderDoor: true, note: { ...previewDesk().notes[1], text: "Zimmer verwechselt? Macht nichts.\n".repeat(8).trim() } }),
  staff: () => previewStaff({ picked: previewPicked(2) }),
  clean: () => previewStaff({ reports: [], texts: [], suspensions: [], boards: [] }),
  boards: () => previewStaff({ canRead: false, reports: [], texts: [], suspensions: [] }),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-rumors:${name}`, { detail }));
}

function previewText(key, values = {}) {
  const text = key.split(".").reduce((part, step) => part[step], previewTexts);
  return Object.entries(values).reduce((filled, [name, value]) => filled.replace(`{${name}}`, value), text);
}

function previewWithout(list, id, key, values) {
  return { view: { ...previewView, [list]: previewView[list].filter((entry) => entry.id !== id) }, text: previewText(key, values) };
}

function previewAdd(list, entry, key) {
  const id = Date.now();
  return { view: { ...previewView, [list]: [{ id, isOwn: true, ...entry }, ...previewView[list]] }, text: previewText(key), chosen: id };
}

function previewPage({ text, title = "", hand, isSigned }, kind) {
  return { kind, title, text, hand, signature: isSigned ? PREVIEW_PEOPLE[1] : "" };
}

const PREVIEW_ANSWERS = {
  look: () => ({}),
  start: ({ text }) => previewAdd("heard", { text, heardAt: Date.now(), freshness: "fresh", spread: "nobody", tellsLeft: 2 }, "talk.started"),
  tell: ({ id }) => ({ view: { ...previewView, heard: previewView.heard.map((entry) => (entry.id === id ? { ...entry, tellsLeft: entry.tellsLeft - 1 } : entry)) }, text: previewText("talk.told") }),
  forget: ({ id }) => previewWithout("heard", id, "talk.forgotten"),
  write: (data) => previewAdd("notes", previewPage(data, "note"), "notes.written"),
  read: ({ id }) => ({ view: { ...previewView, notes: previewView.notes.map((note) => (note.id === id ? { ...note, isUnread: false } : note)) } }),
  lay: ({ id, isUnderDoor }) => previewWithout("notes", id, isUnderDoor ? "notes.underDoor" : "notes.laid"),
  hand: ({ id, to }) => previewWithout("notes", id, "slip.done", { name: PREVIEW_PEOPLE[to - 1] }),
  tear: ({ id }) => previewWithout("notes", id, "notes.torn"),
  pin: (data) => (data.text.includes("http") ? { error: previewText("words.link") } : previewAdd("notices", { ...previewPage(data, "notice"), at: Date.now(), isFresh: true }, "notices.pinned")),
  unpin: ({ id }) => previewWithout("notices", id, "notices.unpinned"),
  confiscate: ({ id }) => previewWithout("notices", id, "notices.confiscated"),
  report: ({ id }) => previewWithout({ desk: section === "talk" ? "heard" : "notes", board: "notices" }[previewView.mode], id, "reports.sent"),
  pick: ({ id }) => ({ view: { ...previewView, picked: previewPicked(id) } }),
  search: ({ text, kind }) => ({ view: { ...previewView, search: text, kind, texts: previewStaff().texts.filter((entry) => (!kind || entry.kind === kind) && `${entry.title} ${entry.body} ${entry.author}`.toLowerCase().includes(text.toLowerCase())) } }),
  remove: ({ id }) => ({ view: { ...previewView, picked: { ...previewView.picked, state: "removed", isHidden: false }, reports: previewView.reports.filter((entry) => entry.id !== id) }, text: previewText("staff.removed.one") }),
  release: ({ id }) => previewWithout("reports", id, "staff.released"),
  lift: () => ({ view: { ...previewView, suspensions: [] }, text: previewText("staff.lifted") }),
  createBoard: ({ title, hasModel }) => ({ view: { ...previewView, boards: [...previewView.boards, { id: Date.now(), title, hasModel, area: "HW" }] }, text: previewText("boards.created", { title }) }),
  turnBoard: () => ({ text: previewText("boards.turned") }),
  removeBoard: ({ id }) => previewWithout("boards", id, "boards.removed", { title: previewView.boards.find((entry) => entry.id === id).title }),
};

function playPreview(data) {
  window.setTimeout(() => {
    if (previewView.mode === "found") {
      sendPreview("close", {});
      return;
    }
    const answer = PREVIEW_ANSWERS[data.action](data);
    previewView = answer.view ?? previewView;
    sendPreview("state", { ...answer, view: previewView });
    sendPreview("settled", {});
  }, PREVIEW_ANSWER_MS);
}

function startPreview() {
  document.body.classList.add("preview");
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: textTable, limits: PREVIEW_LIMITS, view: previewView });
}

async function loadPreview() {
  previewTexts = await (await fetch(PREVIEW_TEXTS)).json();
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
