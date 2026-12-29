// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, windows, logError, run, safe, plays, send } = require("./base.js");
const { Refusal, readData } = require("./validate.js");
const { key, exam, schoolYear, subjects, topics, paths } = require("./config.js");
const { HOUR_MS } = require("./time.js");
const Closing = require("./closing.js");
const Flying = require("./flying.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");
const Teacher = require("./teacher.js");
const Places = require("./places.js");
const Exam = require("./exam.js");
const SelfStudy = require("./selfstudy.js");
const Setup = require("./setup.js");
const Views = require("./views.js");
const Records = require("./records.js");
const Lesson = require("./lesson.js");
const Timetable = require("./timetable.js");
const Tables = require("./tables.js");
const Staff = require("./staff.js");
const SchoolFile = require("./file.js");
const Practice = require("./practice.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

const COMMAND = "school";
const BOOK = "book";
const WINDOW_MS = 10000;
const LOOKS_MS = 60000;
const SETTLE_MS = 120000;

const queries = Core.limiter({ amount: 30, windowMs: WINDOW_MS });
const actions = Core.limiter({ amount: 10, windowMs: WINDOW_MS });
const results = Core.limiter({ amount: 10, windowMs: WINDOW_MS });
const looks = Core.limiter({ amount: 2, windowMs: LOOKS_MS });
const busy = new Set();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function reply(player, action, ok, text) {
  send(player, "rw-school:reply", { action, ok, text });
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  logError(err);
  return Locale.text("common.failed");
}

function asStaff(name, act) {
  return async (player, character, data) => {
    if (!(await Staff.can(player))) {
      console.warn(`[${RESOURCE}] Account ${player.accountId}: ${name} refused without the permission school`);
      throw new Refusal(Locale.text("common.noPermission"));
    }
    const text = await act(player, character, data);
    console.info(`[${RESOURCE}] Account ${player.accountId} (${character.name}): ${name}. ${text}`);
    return text;
  };
}

const ACTIONS = new Map([
  ["enrol", async (player, character, data) => Lesson.enrol(character, await Records.get(character), data.lesson)],
  ["unenrol", (player, character, data) => Lesson.unenrol(character, data.lesson)],
  ["lesson:create", async (player, character, data) => Timetable.create(character, await Records.teachingSubjects(character.id), data)],
  ["lesson:cancel", (player, character, data) => Timetable.cancel(character, data.lesson)],
  ["lesson:start", (player, character, data) => Lesson.start(character, data.lesson)],
  ["lesson:end", (player, character) => Lesson.endOwn(character)],
  ["lesson:practice", (player, character, data) => Teacher.releasePractice(character, data)],
  ["lesson:grade", (player, character, data) => Teacher.grade(character, data)],
  ["selfStudy:start", SelfStudy.start],
  ["exam:start", Exam.start],
  ...Staff.ACTIONS.map(([name, act]) => [name, asStaff(name, act)]),
]);

async function perform(player, data, name) {
  const action = ACTIONS.get(name);
  if (!action) throw new Refusal(Locale.text("common.unknownAction"));
  const character = Characters.active(player);
  if (!character) throw new Refusal(Locale.text("common.noCharacter"));
  const text = await action(player, character, data);
  if (plays(player, character.id)) reply(player, name, true, text);
}

function blocks(player) {
  if (!actions.allow(limitKey(player))) return Locale.text("common.tooFast");
  if (!isReady) return Locale.text("common.notReady");
  return busy.has(player.id) ? Locale.text("common.busy") : "";
}

function serve(player, raw) {
  const data = readData(raw);
  const name = typeof data.action === "string" ? data.action : "";
  const obstacle = blocks(player);
  if (obstacle) return reply(player, name, false, obstacle);

  busy.add(player.id);
  return perform(player, data, name)
    .catch((err) => reply(player, name, false, explain(err)))
    .finally(() => busy.delete(player.id));
}

async function answer(player, data) {
  const read = Views.SECTIONS.get(String(data.section ?? ""));
  const character = Characters.active(player);
  if (!read || !character) return;
  const view = await read(player, character);
  if (plays(player, character.id)) send(player, "rw-school:data", view);
}

async function open(player, view, refuses) {
  const character = Characters.active(player);
  if (!character || !isReady) {
    if (refuses) player.sendChat(Locale.text(character ? "common.notReady" : "common.noCharacter"));
    return;
  }
  if (Practice.isBusy(player.id)) return;
  const overview = await Views.overview(player, character);
  if (!plays(player, character.id) || Practice.isBusy(player.id)) return;
  windows.add(player.id);
  send(player, "rw-school:open", { view, overview });
}

function query(player, task) {
  if (!queries.allow(limitKey(player))) return undefined;
  return task().catch((err) => reply(player, "", false, explain(err)));
}

async function welcome(player, character) {
  await Records.get(character);
  await Records.sync(player, character).catch(logError);
  await Flying.onArrival(player, character, Lesson.takesPart(character.id)).catch(logError);
  await Closing.remind(player, character).catch(logError);
}

function sendState(player) {
  send(player, "rw-school:state", { key, locale: Locale.code, texts: Locale.table("page."), clientTexts: Locale.table("client.") });
}

function leave(player) {
  windows.delete(player.id);
  busy.delete(player.id);
  Practice.leave(player);
}

async function setUp() {
  await Tables.create();
  await Places.load();
  Places.setUp((player, kind) => run(() => open(player, kind, true)));
  Setup.register({ open: (player) => open(player, BOOK, true) });
  await Lesson.cleanUp();
  Core.provide(RESOURCE, "school", {
    year: (characterId) => Records.year(characterId),
    knows: (characterId, topic) => Records.knows(characterId, topic),
    learned: async (characterId) => (await Records.learned(characterId)).map((entry) => entry.topic),
    teaches: (characterId, subject) => Records.teaches(characterId, subject),
    calendar: () => Calendar.calendar(),
    inClass: (characterId) => Lesson.inClass(characterId),
    subjects: (year) => Curriculum.offered(year),
    grades: () => [...exam.grades],
    next: (characterId) => Timetable.next(characterId),
    running: () => Timetable.underWay(),
    rooms: () => Curriculum.roomList(),
    ...SchoolFile,
  });
  Core.registerWindow(RESOURCE, {
    id: "book",
    order: 210,
    name: Locale.text("window.name"),
    about: Locale.text("window.about"),
    open: (player) => query(player, () => open(player, BOOK, true)),
  });
  isReady = true;
  setInterval(safe(Lesson.tick), Lesson.TICK_MS);
  setInterval(safe(Closing.check), HOUR_MS);
  for (const { player, character } of Characters.sessions()) {
    if (character) run(() => welcome(player, character));
  }
  setTimeout(safe(Closing.check), SETTLE_MS);
  await Closing.check();
  const now = Calendar.termAt();
  const when = now.schoolYear ? `school year ${now.schoolYear}, term ${now.term}` : `before the first school year (start ${schoolYear.start})`;
  console.info(`[${RESOURCE}] The school is open: ${when}, ${Places.list().length} desks`);
}

Events.onClient("rw-school:open", safe((player) => query(player, () => open(player, BOOK, false))));
Events.onClient("rw-school:close", safe((player) => windows.delete(player.id)));
Events.onClient("rw-school:get", safe((player, raw) => query(player, () => answer(player, readData(raw)))));
Events.onClient("rw-school:do", safe(serve));
Events.onClient(
  "rw-school:practice:result",
  safe((player, raw) => {
    if (results.allow(limitKey(player))) Practice.takeResult(player, readData(raw));
  }),
);
Events.onClient(
  "rw-school:looks",
  safe((player, raw) => {
    if (looks.allow(limitKey(player))) Staff.keepLooks(readData(raw).names);
  }),
);

Events.on(
  "chatCommand",
  safe((player, message, command) => {
    if (String(command).toLowerCase() !== COMMAND) return undefined;
    return query(player, () => open(player, BOOK, true));
  }),
);

Events.on(
  "rw:character:ready",
  safe(({ player, character }) => {
    sendState(player);
    return isReady ? welcome(player, character) : undefined;
  }),
);
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(leave));

Core.when(RESOURCE, ["characters"], () => {
  for (const { player, character } of Characters.sessions()) if (character) sendState(player);
});
Core.when(RESOURCE, ["characters", "db", "notify", "spells", "world"], setUp);

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  console.info(`[${RESOURCE}] Key for the schoolbook: ${key}, ${subjects.length} subjects, ${topics.length} topics in the curriculum, ${paths.length} drawing paths`);
});
