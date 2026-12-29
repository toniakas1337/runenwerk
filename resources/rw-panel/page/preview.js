// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HOUR_MS = 3600000;
const PREVIEW_REPLY_MS = 450;
const PREVIEW_MANY = 120;
const PREVIEW_CROWD = 512;
const PREVIEW_LINES = 80;
const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_WISHES = location.hash.slice(1).split(",");
const PREVIEW_SUPPORT = ["view", "travel", "noclip", "freeze", "heal", "warn", "kick"];
const PREVIEW_MODERATION = [...PREVIEW_SUPPORT, "ban", "house", "prefect", "housepoints", "announce", "audit"];
const PREVIEW_ADMINISTRATION = [...PREVIEW_MODERATION, "jobs", "money", "environment", "restart", "world", "school", "inventory"];
const PREVIEW_ROLES = {
  support: { name: "Support", permissions: PREVIEW_SUPPORT },
  moderation: { name: "Moderation", permissions: PREVIEW_MODERATION },
  administration: { name: "Administration", permissions: PREVIEW_ADMINISTRATION },
  lead: { name: "Projektleitung", permissions: [...PREVIEW_ADMINISTRATION, "staff"] },
  gamemaster: { name: "Spielleitung", permissions: ["view", "travel", "noclip", "heal", "housepoints", "announce", "environment", "jobs"] },
  development: { name: "Entwicklung", permissions: ["view", "travel", "noclip", "environment", "restart", "audit"] },
};
const PREVIEW_ACTIONS = { travel: ["go-to", "bring"], freeze: ["freeze", "unfreeze"], heal: ["heal", "needs"], world: ["knock-out"], inventory: ["item"], school: ["chief", "year", "topic", "teaching"], warn: ["warn"], kick: ["kick"], ban: ["ban"], house: ["house"], jobs: ["job"], prefect: ["prefect"], money: ["money"] };
const PREVIEW_ON_SELF = ["heal", "house", "job", "prefect", "money", ...PREVIEW_LIFE_ACTIONS];
const PREVIEW_ON_STAFF = ["go-to", "heal"];
const PREVIEW_HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin", ""];
const PREVIEW_FIRST_NAMES = [
  "Ada", "Benedict", "Cordelia", "Dorian", "Edith", "Florian", "Greta", "Hugo", "Isolde", "Jasper", "Klara", "Leopold",
  "Mathilda", "Nikolaus", "Ottilie", "Phineas", "Quentin", "Rosalind", "Silas", "Thea", "Ulrich", "Viola", "Wilhelmina", "Xaver",
];
const PREVIEW_LAST_NAMES = [
  "Aldermoor", "Birkenhain", "Crowhurst", "Dunmore", "Eschenbach", "Fennimore", "Greyfield", "Hollowell", "Ironwood", "Juniper", "Kestrel",
  "Larkspur", "Mossgrave", "Nettlebed", "Oakhart", "Pennywhistle", "Quillfeather", "Ravensworth", "Stonebridge", "Thornbury", "Umberfield", "Vandermeer",
];
const PREVIEW_WARNINGS = ["Duell ohne Anlass vor Ollivander", "Hat im Gemeinschaftsraum trotz zweier Hinweise weiter außerhalb der Rolle geschrieben"];
const PREVIEW_JOBS = [
  { id: "teacher", name: "Lehrkraft", grades: [{ grade: 0, name: "Lehrkraft" }, { grade: 10, name: "Schulleitung" }] },
  { id: "healer", name: "Heiler", grades: [{ grade: 0, name: "Heiler in Ausbildung" }, { grade: 5, name: "Heiler" }, { grade: 10, name: "Oberheiler" }] },
  { id: "alchemist", name: "Alchemist", grades: [{ grade: 0, name: "Lehrling" }, { grade: 5, name: "Alchemist" }, { grade: 10, name: "Meister" }] },
  { id: "innkeeper", name: "Wirt", grades: [{ grade: 0, name: "Aushilfe" }, { grade: 5, name: "Schankkraft" }, { grade: 10, name: "Wirt" }] },
];
const PREVIEW_TRAVEL = [
  ["Hogsmeade", ["Dorfmitte", "Norden", "Süden", "Westen"]],
  ["Schloss", ["Große Halle", "Bibliothek", "Krankenflügel", "Kerker", "Astronomieturm", "Gewächshäuser", "Bootshaus", "Viadukthof"]],
  ["Gemeinschaftsräume", ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"]],
];
const PREVIEW_EVENTS = [
  { actor: "Elspeth Marlowe", action: "Hauspunkte", target: "", text: "Ravenclaw +10. Saubere Antwort im Unterricht", ok: true },
  { actor: "Tamsin Fairweather", action: "Verwarnt", target: "Corwin Ashdown", text: "Duell ohne Anlass vor Ollivander", ok: true },
  { actor: "Elspeth Marlowe", action: "Zur Figur gereist", target: "Corwin Ashdown", text: "Team-Panel · admin:other-world", ok: false },
  { actor: "Elspeth Marlowe", action: "Gekickt", target: "<script>alert(1)</script>", text: "<i>Name gegen die Regeln</i>, bitte mit neuem Namen wiederkommen", ok: true },
  { actor: "Leopold Nettlebed", action: "Beruf geändert", target: "Tamsin Fairweather", text: "Heiler, Heiler in Ausbildung", ok: true },
  { actor: "Tamsin Fairweather", action: "Eingefroren", target: "Corwin Ashdown", text: "Team-Panel", ok: true },
  { actor: "Leopold Nettlebed", action: "Umgebung zurückgesetzt", target: "", text: "Team-Panel", ok: true },
  { actor: "Elspeth Marlowe", action: "Galleonen gebucht", target: "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge", text: "Konto +250. Ersatz für die verlorene Lieferung an die Apotheke, abgesprochen mit der Spielleitung", ok: true },
  { actor: "Tamsin Fairweather", action: "Geheilt", target: "Barnaby Thistlewood", text: "", ok: true },
];

const previewRole = PREVIEW_ROLES[PREVIEW_WISHES.find((wish) => PREVIEW_ROLES[wish])] ?? PREVIEW_ROLES.lead;
const previewPermissions = previewRole.permissions;
const PREVIEW_REGULARS = [
  { number: 1, character: "Elspeth Marlowe", player: "Finn", house: "ravenclaw", job: "Lehrkraft", onDuty: true, account: "3b9e17c4", place: "Hogsmeade", frozen: false, dead: false, roles: previewRole.name },
  { number: 2, character: "Corwin Ashdown", player: "Mika", house: "slytherin", job: "", onDuty: false, account: "0be41f77", place: "HOG GreatHall", frozen: true, dead: false, roles: "" },
  { number: 4, character: "Tamsin Fairweather", player: "Jule", house: "hufflepuff", job: "Heiler", onDuty: false, account: "a93c05d1", place: "HOG HospitalWing", frozen: false, dead: false, roles: "Support" },
  { number: 5, character: "Barnaby Thistlewood", player: "Ole", house: "gryffindor", job: "Wirt", onDuty: true, account: "5d20b8ee", place: "Hogsmeade", frozen: false, dead: true, roles: "" },
  { number: 7, character: "", player: "Neuling_91", house: "", job: "", onDuty: false, account: "e17a44c9", place: "", frozen: false, dead: false, roles: "" },
  { number: 8, character: "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge", player: "EinSehrLangerSpielername_mit_Zusatz_2026", house: "gryffindor", job: "Alchemist", onDuty: true, account: "c4410a9b", place: "HOG AstronomyTower", frozen: true, dead: true, roles: "" },
  { number: 9, character: "<script>alert(1)</script>", player: "<img src=x onerror=alert(2)>", house: "slytherin", job: "", onDuty: false, account: "9f0e3d21", place: "<b>Hogsmeade</b>", frozen: false, dead: false, roles: "" },
];
const previewLog = Array.from({ length: PREVIEW_WISHES.includes("quiet") ? 0 : PREVIEW_LINES }, (_, index) => ({ at: Date.now() - (index * 1.4 + 0.2) * HOUR_MS, ...PREVIEW_EVENTS[index % PREVIEW_EVENTS.length] }));
const previewCount = PREVIEW_WISHES.includes("crowd") ? PREVIEW_CROWD : PREVIEW_WISHES.includes("many") ? PREVIEW_MANY : PREVIEW_REGULARS.length;
const previewPlayers = [...PREVIEW_REGULARS, ...Array.from({ length: previewCount - PREVIEW_REGULARS.length }, buildPreviewRow)];

function buildPreviewRow(_, index) {
  const firstName = PREVIEW_FIRST_NAMES[index % PREVIEW_FIRST_NAMES.length];
  const lastName = PREVIEW_LAST_NAMES[Math.floor(index / PREVIEW_FIRST_NAMES.length) % PREVIEW_LAST_NAMES.length];
  const job = index % 5 === 0 ? PREVIEW_JOBS[index % PREVIEW_JOBS.length].name : "";
  return {
    number: index + 10,
    character: `${firstName} ${lastName}`,
    player: `${firstName.toLowerCase()}${index}`,
    house: PREVIEW_HOUSES[index % PREVIEW_HOUSES.length],
    job,
    onDuty: index % 10 === 0,
    account: (index * 2654435761 % 4294967296).toString(16).padStart(8, "0"),
    place: index % 3 ? "Hogsmeade" : "HOG GreatHall",
    frozen: false,
    dead: false,
    roles: index % 23 === 0 ? "Moderation" : "",
  };
}

function buildPreviewIntro() {
  return {
    locale: textCode,
    texts: textTable,
    permissions: previewPermissions,
    roles: previewRole.name,
    serverName: "Unser Server",
    me: 1,
    noclip: false,
    key: "F7",
    limits: { points: 500, money: 10000 },
    travel: PREVIEW_TRAVEL.flatMap(([group, names]) => names.map((name) => ({ group, name }))),
    weather: ["Klar", "Leicht bewölkt", "Bedeckt", "Dunstig", "Leichter Regen", "Regen", "Sturm", "Leichter Schnee", "Schnee"],
    jobs: PREVIEW_JOBS,
    hasDesks: previewPermissions.includes("world"),
  };
}

function listPreviewActions(row) {
  const own = previewPermissions.flatMap((permission) => PREVIEW_ACTIONS[permission] ?? []);
  const theirs = Object.values(PREVIEW_ROLES).find((role) => role.name === row.roles)?.permissions ?? [];
  if (row.number === 1) return own.filter((action) => PREVIEW_ON_SELF.includes(action));
  if (previewPermissions.length > theirs.length && theirs.every((permission) => previewPermissions.includes(permission))) return own;
  return own.filter((action) => PREVIEW_ON_STAFF.includes(action));
}

function buildPreviewRecord(number) {
  const row = previewPlayers.find((entry) => entry.number === number);
  const job = PREVIEW_JOBS.find((entry) => entry.name === row.job);
  const money = previewPermissions.includes("money") ? { cash: 43, balance: 1250 } : {};
  return {
    ...row,
    ...money,
    ...(row.character ? PREVIEW_LIFE : {}),
    account: `${row.account}22c407fb6d098690f1130b7d`,
    positions: job ? [{ id: job.id, grade: job.grades[0].grade, onDuty: row.onDuty }] : [],
    prefect: number === 2,
    warnings: number === 2 ? PREVIEW_WARNINGS.map((reason, index) => ({ at: Date.now() - (index * 40 + 1) * HOUR_MS, reason })) : [],
    log: previewPermissions.includes("audit") ? previewLog.filter((entry) => entry.target && entry.target === row.character) : null,
    can: listPreviewActions(row),
  };
}

function previewRestart() {
  const source = PREVIEW_WISHES.includes("maintenance") ? "file" : "panel";
  const isPlanned = source === "file" || PREVIEW_WISHES.includes("restart");
  return { plan: isPlanned ? { source, remaining: 540000, reason: "Wir spielen eine neue Fassung ein." } : null };
}

const PREVIEW_ANSWERS = {
  players: () => ({ what: "players", players: previewPlayers }),
  character: (data) => ({ what: "character", character: buildPreviewRecord(data.number) }),
  cup: () => ({ what: "cup", standings: [{ house: "gryffindor", points: 85 }, { house: "hufflepuff", points: 140 }, { house: "ravenclaw", points: 215 }, { house: "slytherin", points: 120 }] }),
  server: () => ({ what: "server", connected: previewPlayers.length, restart: previewRestart(), environment: { hour: 21, minute: 40, weather: "Klar" } }),
  log: () => ({ what: "log", lines: previewLog }),
  ...PREVIEW_PLACE_ANSWERS,
  ...PREVIEW_MANAGE_ANSWERS,
};

function fire(name, data) {
  window.dispatchEvent(new CustomEvent(name, { detail: data }));
}

function replyPreview(action) {
  const hasFailed = PREVIEW_WISHES.includes("error");
  const text = hasFailed ? "Das hat nicht geklappt. Versuch es gleich noch einmal." : "In der Vorschau passiert nichts.";
  setTimeout(() => fire("rw-panel:reply", { ok: !hasFailed, action, text }), PREVIEW_REPLY_MS);
}

function playPreview(name, data) {
  if (name === "open") fire("rw-panel:open", buildPreviewIntro());
  if (name === "act") replyPreview(data.action);
  if (name === "fetch" && PREVIEW_ANSWERS[data.what]) Promise.resolve(PREVIEW_ANSWERS[data.what](data)).then((answer) => fire("rw-panel:data", answer));
}

function loadPreviewKit() {
  return loadPreviewTexts(PREVIEW_KIT_TEXTS).then(() => textTable, () => ({}));
}

function startPreview() {
  window.addEventListener("keydown", (event) => {
    if (event.key === "F7" && byId("hall").hidden) setTimeout(() => playPreview("open", {}));
  }, true);
  playPreview("open", {});
}

if (!inGame) {
  document.body.classList.add("preview");
  loadPreviewKit()
    .then((kit) => loadPreviewTexts(PREVIEW_TEXTS).then(() => setTexts(textCode, { ...kit, ...textTable })))
    .then(startPreview);
}
