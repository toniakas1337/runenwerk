// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const House = Core.service("house");
const Money = Core.service("money");
const Jobs = Core.service("jobs");
const Permissions = Core.service("permissions");
const Keys = Core.service("keys");

const RESOURCE = "rw-menu";
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

const Locale = Core.locale(RESOURCE);

async function attempt(what, service, run, fallback) {
  if (!Core.has(service)) return fallback;
  try {
    return await run();
  } catch (err) {
    console.error(`[${RESOURCE}] ${what}: ${err.stack ?? err}`);
    return fallback;
  }
}

function houseName(house) {
  return Locale.text(`houses.${house}`);
}

function gradeName(job, grade) {
  const hit = [...(job?.grades ?? [])].sort((a, b) => b.grade - a.grade).find((row) => row.grade <= grade);
  return hit?.name ?? Locale.text("grade", { grade });
}

async function readHouse(character) {
  const house = String((await House.of(character.id)) ?? "").toLowerCase();
  return HOUSES.includes(house) ? { id: house, name: houseName(house) } : null;
}

async function readJobs(player) {
  const positions = await Jobs.positions(player);
  return positions.map((position) => {
    const job = Jobs.get(position.job);
    return {
      name: job?.name ?? position.job,
      grade: gradeName(job, position.grade),
      onDuty: Jobs.onDuty(player, position.job),
    };
  });
}

async function readAccount(player, character) {
  const account = await Money.account(player);
  return account.characterId === character.id ? { number: account.number, balance: Number(account.balance) || 0 } : null;
}

async function readCup() {
  const standings = await House.standings();
  return standings
    .map((row) => ({ house: String(row.house).toLowerCase(), points: Number(row.points) || 0 }))
    .filter(({ house }) => HOUSES.includes(house))
    .map((row) => ({ ...row, name: houseName(row.house) }))
    .sort((a, b) => b.points - a.points);
}

async function read(player, character) {
  const [house, jobs, roles, cash, account, cup] = await Promise.all([
    attempt("House", "house", () => readHouse(character), null),
    attempt("Jobs", "jobs", () => readJobs(player), []),
    attempt("Staff roles", "permissions", () => Permissions.roles(player), []),
    attempt("Pouch", "money", () => Money.cash(player), null),
    attempt("Account", "money", () => readAccount(player, character), null),
    attempt("House cup", "house", readCup, []),
  ]);
  return {
    name: character.name,
    house,
    jobs,
    roles: roles.map((role) => role.name),
    cash,
    account,
    cup,
    keys: Core.has("keys") ? Keys.list() : [],
  };
}

module.exports = { read };
