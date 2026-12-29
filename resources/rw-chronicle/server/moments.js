// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { logError } = require("./base.js");
const { inOrder } = require("./queue.js");
const Entries = require("./entries.js");
const Fights = require("./fights.js");
const Tally = require("./tally.js");

const PREFECT = "prefect";
const LEFT = "entries.job.left";
const LEARNED = { recipe: "entries.learned.recipe", knowledge: "entries.learned.knowledge", flight: "entries.learned.flight" };
const SPELL_VIA = { lesson: "entries.learned.spellLesson", selfStudy: "entries.learned.spellSelfStudy" };

const welcomed = new Set();

function arrived({ character }) {
  if (welcomed.has(character.id)) return;
  welcomed.add(character.id);
  inOrder(character.id, () => Entries.add(character.id, { kind: "arrival", key: "entries.arrival.first", mark: "arrival" }));
}

function wandBought({ characterId }) {
  inOrder(characterId, () => Entries.add(characterId, { kind: "wand", key: "entries.arrival.wand", mark: "wand" }));
}

function houseChanged({ characterId, house, previous }) {
  if (!characterId || !house || house === previous) return;
  const draft = previous
    ? { key: "entries.house.moved", values: { house, previous } }
    : { key: "entries.house.sorted", values: { house }, mark: `sorted:${house}` };
  inOrder(characterId, () => Entries.add(characterId, { kind: "house", ...draft }));
}

function sorted({ characterId, house, isWish }) {
  const key = isWish ? "entries.house.sortedWish" : "entries.house.sortedOther";
  const mark = `sorted:${house}`;
  inOrder(characterId, async () => {
    if (await Entries.rewrite(characterId, mark, key, { house })) return;
    await Entries.add(characterId, { kind: "house", key, values: { house }, mark });
  });
}

function prefectChanged({ scope, id, group, grade }) {
  if (scope !== "character" || group !== PREFECT) return;
  const isPrefect = grade !== null && grade !== undefined;
  const key = isPrefect ? "entries.prefect.named" : "entries.prefect.ended";
  inOrder(id, async () => {
    const last = await Entries.latest(id, PREFECT, "group", PREFECT);
    const isKnown = last ? last.key === key : !isPrefect;
    if (!isKnown) await Entries.add(id, { kind: PREFECT, key, values: { group: PREFECT } });
  });
}

function jobKey(last, grade) {
  const isHeld = Boolean(last) && last.key !== LEFT;
  if (grade === null || grade === undefined) return isHeld ? LEFT : "";
  if (!isHeld) return "entries.job.hired";
  if (grade === last.values.grade) return "";
  return grade > last.values.grade ? "entries.job.promoted" : "entries.job.lowered";
}

function jobChanged({ characterId, job, grade }) {
  inOrder(characterId, async () => {
    const key = jobKey(await Entries.latest(characterId, "job", "job", job), grade);
    if (key) await Entries.add(characterId, { kind: "job", key, values: { job, grade } });
  });
}

function paid({ characterId, job, amount }) {
  if (!(amount > 0)) return;
  inOrder(characterId, () => Entries.add(characterId, { kind: "pay", key: "entries.job.firstPay", values: { job, count: amount }, mark: "pay" }));
}

async function spellLearned(characterId, via, draft) {
  const { spells = 0 } = await Tally.read(characterId);
  const key = spells === 0 ? "entries.learned.firstSpell" : (SPELL_VIA[via] ?? "entries.learned.spell");
  if (await Entries.add(characterId, { ...draft, key })) await Tally.raise(characterId, "spells");
}

function learned({ characterId, topic, kind, subject, via }) {
  const draft = { kind: "learned", values: { topic, subject, via }, mark: `topic:${topic}` };
  inOrder(characterId, async () => {
    if (kind === "spell") await spellLearned(characterId, via, draft);
    else if (LEARNED[kind]) await Entries.add(characterId, { ...draft, key: LEARNED[kind] });
  });
}

function schoolYearEnded({ characterId, year, graduated, promoted }) {
  const passed = graduated ? "entries.school.graduated" : "entries.school.promoted";
  const key = promoted || graduated ? passed : "entries.school.repeated";
  inOrder(characterId, () => Entries.add(characterId, { kind: "school", key, values: { year } }));
}

function pointsAwarded({ characterId, house, amount, reason }) {
  if (!characterId || !amount) return;
  const draft = { kind: "points", values: { house, count: Math.abs(amount), reason: String(reason ?? "") } };
  inOrder(characterId, async () => {
    if (amount > 0 && (await Entries.add(characterId, { ...draft, key: "entries.points.first", mark: "points" }))) return;
    await Entries.add(characterId, { ...draft, key: amount > 0 ? "entries.points.earned" : "entries.points.lost", routine: true });
  });
}

function letterRead({ kind, recipient }) {
  if (kind !== "letter") return;
  inOrder(recipient, () => Entries.add(recipient, { kind: "post", key: "entries.post.letter", mark: "letter" }));
}

function howlerHeard({ recipient }) {
  inOrder(recipient, () => Entries.add(recipient, { kind: "post", key: "entries.post.howler", mark: "howler" }));
}

function potionBrewed({ characterId }) {
  inOrder(characterId, () => Entries.add(characterId, { kind: "potion", key: "entries.potion.first", mark: "potion" }));
}

const LISTENERS = {
  "rw:character:ready": arrived,
  "rw:arrival:wand": wandBought,
  "rw:arrival:sorted": sorted,
  "rw:house:changed": houseChanged,
  "rw:groups:changed": prefectChanged,
  "rw:jobs:changed": jobChanged,
  "rw:jobs:paid": paid,
  "rw:school:learned": learned,
  "rw:school:promoted": schoolYearEnded,
  "rw:duel:ended": Fights.duelEnded,
  "rw:combat:downed": Fights.downed,
  "rw:combat:revived": Fights.revived,
  "rw:housepoints:awarded": pointsAwarded,
  "rw:post:read": letterRead,
  "rw:post:howler": howlerHeard,
  "rw:alchemy:brewed": potionBrewed,
};

function guard(listener) {
  return (data) => {
    try {
      listener(data);
    } catch (err) {
      logError(err);
    }
  };
}

function listen() {
  for (const [name, listener] of Object.entries(LISTENERS)) Events.on(name, guard(listener));
}

module.exports = { listen, arrived };
