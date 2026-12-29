// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Jobs = Core.service("jobs");
const Permissions = Core.service("permissions");

const RESOURCE = "rw-jobs";
const MINUTE_MS = 60000;
const TEACHER = "teacher";

const Locale = Core.locale(RESOURCE);

const config = Core.config(RESOURCE, {
  payIntervalMin: 60,
  jobs: {
    teacher: { grades: [[0, 10], [10, 14]] },
    healer: { grades: [[0, 6], [5, 10], [10, 12]] },
    alchemist: { grades: [[0, 4], [5, 6], [10, 8]] },
    innkeeper: { grades: [[0, 4], [5, 6], [10, 8]] },
    caretaker: { grades: [[0, 8], [5, 11], [10, 13]] },
  },
});
const names = Locale.table("jobs.");
const payInterval = (Number(config.payIntervalMin) > 0 ? Number(config.payIntervalMin) : 60) * MINUTE_MS;
const jobs = new Map(Object.entries(config.jobs ?? {}).map(([id, job]) => [id.toLowerCase(), readJob(id.toLowerCase(), job)]));

function readGrade(id, [grade, salary, name]) {
  const label = name ?? names[`${id}.grades.${grade}`] ?? Locale.text("gradeFallback", { grade });
  return { grade: Number(grade), name: String(label), salary: Number(salary) || 0 };
}

function readJob(id, job) {
  const grades = (Array.isArray(job?.grades) ? job.grades : [])
    .map((row) => readGrade(id, row))
    .filter(({ grade }) => Number.isInteger(grade) && grade >= 0)
    .sort((a, b) => a.grade - b.grade);
  return { name: String(job?.name ?? names[`${id}.name`] ?? ""), grades };
}

function start(player, run) {
  run().catch((err) => {
    console.error(`[${RESOURCE}] ${err.stack ?? err}`);
    player.sendChat(Locale.text("failed"));
  });
}

function nameGrade(job, grade) {
  const hit = [...job.grades].reverse().find((row) => row.grade <= grade);
  return hit?.name ?? Locale.text("gradeFallback", { grade });
}

async function register(id, job) {
  const highest = job.grades.at(-1)?.grade;
  await Jobs.register({
    id,
    module: RESOURCE,
    name: job.name,
    grades: job.grades.map((row) => ({ ...row, canManage: row.grade === highest })),
    payIntervalMs: payInterval,
  });
}

async function setUp() {
  await Promise.all([...jobs].map(([id, job]) => register(id, job)));
  console.info(`[${RESOURCE}] Jobs: ${[...jobs.keys()].join(", ")}, salary every ${payInterval / MINUTE_MS} minutes on duty`);
}

async function readPositions(player) {
  const positions = await Jobs.positions(player);
  return positions.filter((position) => jobs.has(position.job));
}

async function showPositions(player) {
  if (!Characters.active(player)) {
    player.sendChat(Locale.text("noCharacter"));
    return;
  }
  const positions = await readPositions(player);
  if (!positions.length) {
    player.sendChat(Locale.text("none"));
    return;
  }
  for (const position of positions) {
    const job = jobs.get(position.job);
    const key = Jobs.onDuty(player, position.job) ? "position.onDuty" : "position.offDuty";
    player.sendChat(Locale.text(key, { job: job.name, grade: nameGrade(job, position.grade), id: position.job }));
  }
}

async function toggleDuty(player, word) {
  if (!Characters.active(player)) {
    player.sendChat(Locale.text("noCharacter"));
    return;
  }
  const positions = await readPositions(player);
  const position = word ? positions.find((row) => row.job === word.toLowerCase()) : positions.find((row) => row.primary) ?? positions[0];
  if (!position) {
    player.sendChat(Locale.text(word ? "duty.unknownJob" : "duty.noJob"));
    return;
  }
  const isOnDuty = await Jobs.toggleDuty(player, position.job);
  const job = jobs.get(position.job);
  player.sendChat(Locale.text(isOnDuty ? "duty.on" : "duty.off", { job: job.name }));
}

async function assign(player, words) {
  if (!(await Permissions.can(player, "jobs"))) {
    player.sendChat(Locale.text("assign.forbidden"));
    return;
  }
  const target = Characters.find(words[0] || "", player);
  const character = target ? Characters.active(target) : null;
  const id = String(words[1] ?? "").toLowerCase();
  const job = jobs.get(id);
  const wanted = String(words[2] ?? "").toLowerCase();
  const grade = wanted === "off" ? null : Number(wanted || 0);
  const isGrade = grade === null || job?.grades.some((row) => row.grade === grade);
  if (!character || !job || !isGrade) {
    player.sendChat(Locale.text("assign.usage", { jobs: [...jobs.keys()].join(", ") }));
    if (job) player.sendChat(Locale.text("assign.grades", { job: job.name, grades: job.grades.map((row) => `${row.grade} ${row.name}`).join(", ") }));
    return;
  }

  const context = { module: RESOURCE, reason: `Staff, account ${player.accountId}` };
  const position = (await Jobs.positions(target)).find((row) => row.job === id);
  if (grade === null) {
    if (!position) {
      player.sendChat(Locale.text("assign.notHeld", { name: character.name }));
      return;
    }
    await Jobs.dismiss(character.id, id, context);
  } else if (position) {
    await Jobs.setGrade(character.id, id, grade, context);
  } else {
    await Jobs.hire(character.id, id, grade, context);
  }
  const values = { name: character.name, job: job.name, grade: grade === null ? "" : nameGrade(job, grade) };
  player.sendChat(Locale.text(grade === null ? "assign.dismissed" : "assign.hired", values));
  if (target.id !== player.id) target.sendChat(Locale.text(grade === null ? "assign.dismissedTarget" : "assign.hiredTarget", values));
  console.info(`[${RESOURCE}] Character ${character.id}: ${id} ${wanted || 0} by account ${player.accountId}`);
}

async function mirror({ characterId, job, grade }) {
  if (job !== TEACHER) return;
  if (grade === null) await Groups.remove(characterId, TEACHER);
  else await Groups.set(characterId, TEACHER, 1, RESOURCE);
}

Events.on("rw:jobs:changed", (change) => {
  mirror(change).catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
});

Events.on("rw:jobs:paid", ({ characterId, amount }) => {
  const player = Characters.playerOf(characterId);
  if (player && amount > 0) player.sendChat(Locale.plural("paid", amount));
});

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  const words = String(message ?? "").trim().split(/\s+/).slice(1);
  if (name === "duty") start(player, () => toggleDuty(player, words[0]));
  if (name === "job") start(player, () => (words.length ? assign(player, words) : showPositions(player)));
});

Core.when(RESOURCE, ["jobs"], setUp);
