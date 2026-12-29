// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readText, readInteger, demand } = require("./validate.js");
const { travel, weather, limits } = require("./config.js");
const Log = require("./log.js");
const { HOUSES, houseName, signed } = require("./character.js");

const Characters = Core.service("characters");
const House = Core.service("house");
const Admin = Core.service("admin");

const RESOURCE = "rw-panel";
const ANNOUNCE_COLOR = 0x8fc4ffff;
const ANNOUNCE_MIN = 3;
const ANNOUNCE_MAX = 200;
const REASON_MIN = 5;
const REASON_MAX = 120;
const RESTART_REASON_MAX = 140;
const MINUTES_MAX = 180;
const HUD_MS = 2000;
const HUD = { set: "rw-hud:restart:set", cancel: "rw-hud:restart:cancel", status: "rw-hud:restart:status" };
const COLORS = new Map([
  ["gryffindor", 0xe2574cff],
  ["hufflepuff", 0xf0c75eff],
  ["ravenclaw", 0x6fb6ffff],
  ["slytherin", 0x5fc98bff],
]);

const Locale = Core.locale(RESOURCE);
const ORIGIN = Locale.text("reason.panel");

let serial = 0;

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

async function toggleNoclip({ player }) {
  const on = await Admin.toggleNoclip(player, ORIGIN);
  return Locale.text(on ? "noclip.on" : "noclip.off");
}

async function travelTo({ player, data }) {
  const destination = demand(travel[readInteger(data.destination, 0, travel.length - 1) ?? -1], Locale.text("travel.unknown"));
  if (player.fastTravel(destination.id) === 0) throw new Refusal(Locale.text("travel.rejected"));
  await Log.write(player, "travel", null, Locale.text("travel.log", destination));
  return Locale.text("travel.underway", destination);
}

async function readStandings() {
  const standings = await House.standings();
  const points = new Map(standings.map((row) => [row.house, row.points]));
  return HOUSES.map((house) => ({ house, points: points.get(house) ?? 0 }));
}

async function awardPoints({ player, data }) {
  const house = demand(HOUSES.includes(data.house) ? data.house : null, Locale.text("house.unknown"));
  const amount = demand(readInteger(data.amount, -limits.points, limits.points) || null, Locale.text("points.range", { max: limits.points }));
  const reason = demand(readText(data.reason, REASON_MIN, REASON_MAX), Locale.text("reason.range", { min: REASON_MIN, max: REASON_MAX }));
  const name = houseName(house);
  const points = (await readStandings()).find((row) => row.house === house).points;
  if (points + amount < 0) throw new Refusal(Locale.plural("points.short", points, { house: name }));

  serial += 1;
  await House.award(house, amount, {
    reference: `${RESOURCE}:${player.id}:${Date.now().toString(36)}:${serial}`,
    module: RESOURCE,
    actor: player,
    reason,
  });
  const text = Locale.plural(amount > 0 ? "points.awarded" : "points.deducted", Math.abs(amount), { house: name, reason });
  Chat.sendToAll(text, { author: Core.serverName(), color: COLORS.get(house) });
  await Log.write(player, "points", null, Locale.text("points.log", { house: name, amount: signed(amount), reason }));
  return Locale.plural("points.total", points + amount, { house: name });
}

async function announce({ player, data }) {
  const text = demand(readText(data.text, ANNOUNCE_MIN, ANNOUNCE_MAX), Locale.text("announce.range", { min: ANNOUNCE_MIN, max: ANNOUNCE_MAX }));
  Chat.sendToAll(text, { author: Core.serverName(), color: ANNOUNCE_COLOR });
  await Log.write(player, "announce", null, text);
  return Locale.text("announce.sent");
}

function askHud(name, request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Refusal(Locale.text("restart.hudSilent"))), HUD_MS);
    const finish = (run) => (value) => {
      clearTimeout(timer);
      run(value);
    };
    Promise.resolve(Events.emit(name, { ...request, reply: finish(resolve) })).catch(finish(reject));
  });
}

async function setRestart({ player, data }) {
  const minutes = demand(readInteger(data.minutes, 1, MINUTES_MAX), Locale.text("restart.minutes"));
  const reason = demand(readText(data.reason ?? "", 0, RESTART_REASON_MAX), Locale.text("restart.reasonMax", { max: RESTART_REASON_MAX }));
  const error = await askHud(HUD.set, { minutes, reason });
  if (error) throw new Refusal(error);
  await Log.write(player, "restart", null, Locale.plural("restart.log", minutes, { reason }).trim());
  return Locale.plural("restart.set", minutes);
}

async function cancelRestart({ player }) {
  const error = await askHud(HUD.cancel, {});
  if (error) throw new Refusal(error);
  await Log.write(player, "restart-cancel", null, "");
  return Locale.text("restart.cancelled");
}

async function setTime({ player, data }) {
  const hour = demand(readInteger(data.hour, 0, 23), Locale.text("time.hour"));
  const minute = demand(readInteger(data.minute, 0, 59), Locale.text("time.minute"));
  await Admin.setTime(player, hour, minute, ORIGIN);
  return Locale.text("time.set", { hour: twoDigits(hour), minute: twoDigits(minute) });
}

async function setWeather({ player, data }) {
  const preset = demand(weather[readInteger(data.weather, 0, weather.length - 1) ?? -1], Locale.text("weather.unknown"));
  await Admin.setWeather(player, preset.id, ORIGIN);
  return Locale.text("weather.set", { weather: preset.name });
}

async function resetEnvironment({ player }) {
  await Admin.resetEnvironment(player, ORIGIN);
  return Locale.text("environment.reset");
}

async function readRestart() {
  try {
    return { plan: await askHud(HUD.status, {}) };
  } catch (err) {
    if (!(err instanceof Refusal)) throw err;
    return { missing: err.message };
  }
}

async function readEnvironment(player) {
  const environment = await Admin.environment(player);
  if (!environment) return null;
  return {
    hour: environment.hour,
    minute: environment.minute,
    weather: weather.find((preset) => preset.id === environment.weather)?.name ?? environment.weather,
  };
}

async function readCup() {
  return { what: "cup", standings: await readStandings() };
}

async function readServer(player, permissions) {
  const [restart, environment] = await Promise.all([
    permissions.includes("restart") ? readRestart() : null,
    permissions.includes("environment") ? readEnvironment(player) : null,
  ]);
  return { what: "server", connected: Characters.sessions().length, restart, environment };
}

const WORLD = new Map([
  ["noclip", { permission: "noclip", run: toggleNoclip }],
  ["travel", { permission: "travel", run: travelTo }],
  ["points", { permission: "housepoints", service: "house", run: awardPoints }],
  ["announce", { permission: "announce", run: announce }],
  ["restart", { permission: "restart", run: setRestart }],
  ["restart-cancel", { permission: "restart", run: cancelRestart }],
  ["time", { permission: "environment", run: setTime }],
  ["weather", { permission: "environment", run: setWeather }],
  ["reset", { permission: "environment", run: resetEnvironment }],
]);

module.exports = { WORLD, readCup, readServer };
