// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Downed = Core.service("downed", ["is"]);
const Config = require("./config.js");
const Letters = require("./letters.js");
const { Locale, report, safe, isConnected, send, announce, namesOf } = require("./util.js");

const { RESOURCE } = Config;
const PAGE_TEXTS = { locale: Locale.code, texts: Locale.table("page.howler.") };
const RETRY_MS = 30000;
const NEXT_MS = 20000;

const armed = new Map();

function locate(player) {
  if (!isConnected(player)) return null;
  const area = player.location()?.areaId;
  const { position } = player;
  return area && position ? { area, position, world: player.virtualWorld ?? 0 } : null;
}

function isNear(a, b) {
  if (!a || !b || a.area !== b.area || a.world !== b.world) return false;
  return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z) <= Config.howlerRadius;
}

function listeners(player) {
  const here = locate(player);
  return Characters.sessions().filter((session) => session.character && (session.player.id === player.id || isNear(here, locate(session.player))));
}

function isDown(characterId) {
  return Core.has("downed") && Downed.is(characterId);
}

function perform(player) {
  try {
    player.startActivity("howler", Config.howlerVoice);
  } catch (err) {
    report(err);
  }
}

async function burst(player, letter) {
  if (!(await Letters.markRead(letter.id))) return;
  const nameOf = await namesOf([letter.sender, letter.recipient]);
  const message = { from: nameOf(letter.sender), to: nameOf(letter.recipient), text: letter.body };
  const crowd = listeners(player);
  perform(player);
  for (const session of crowd) {
    send(session.player, "rw-post:shout", { ...PAGE_TEXTS, ...message, isMine: session.player.id === player.id });
  }
  announce("rw:post:howler", { id: letter.id, sender: letter.sender, recipient: letter.recipient, heardBy: crowd.map((session) => session.character.id) });
  console.info(`[${RESOURCE}] Howler ${letter.id} went off at character ${letter.recipient}, heard by ${crowd.length}`);
}

function disarm(characterId) {
  clearTimeout(armed.get(characterId));
  armed.delete(characterId);
}

function arm(characterId, wait = Config.howlerWait) {
  if (!armed.has(characterId)) armed.set(characterId, setTimeout(safe(() => goOff(characterId)), wait));
}

async function goOff(characterId) {
  armed.delete(characterId);
  const player = Characters.playerOf(characterId);
  if (!player) return;
  if (isDown(characterId)) {
    arm(characterId, RETRY_MS);
    return;
  }
  const letter = await Letters.closedHowler(characterId);
  if (!letter || !Characters.isActive(player, characterId)) return;
  send(player, "rw-post:off", {});
  await burst(player, letter);
  if (await Letters.closedHowler(characterId)) arm(characterId, NEXT_MS);
}

function clear() {
  for (const characterId of [...armed.keys()]) disarm(characterId);
}

module.exports = { arm, disarm, burst, isDown, clear };
