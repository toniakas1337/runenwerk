// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Config = require("./config.js");
const Letters = require("./letters.js");
const Howlers = require("./howlers.js");
const Owls = require("./owls.js");
const { Locale, report, safe, inform, announce, namesOf } = require("./util.js");

const { RESOURCE } = Config;
const LOOK_MS = 7000;
const REMOVED_DAYS = 2;

let isLooking = false;

async function describe(letters) {
  if (letters.length > 1) return Locale.plural("notice.several", letters.length);
  const [letter] = letters;
  if (letter.kind === "howler") return Locale.text("notice.howler");
  const nameOf = await namesOf([letter.sender]);
  return Locale.text("notice.letter", { name: nameOf(letter.sender) });
}

async function notice(player, characterId) {
  const letters = await Letters.unnoticed(characterId);
  if (letters.length) {
    const text = await describe(letters);
    if (!Characters.isActive(player, characterId)) return;
    await Letters.markNoticed(letters.map((letter) => letter.id));
    Owls.land(player, letters.at(-1).perch);
    inform(player, text, letters.some((letter) => letter.kind === "howler") ? "warning" : undefined);
  }
  if (await Letters.closedHowler(characterId)) Howlers.arm(characterId);
}

async function hand(letter) {
  if (!(await Letters.deliver(letter.id, Date.now()))) return;
  announce("rw:post:delivered", { id: letter.id, kind: letter.kind, sender: letter.sender, recipient: letter.recipient });
  const player = Characters.playerOf(letter.recipient);
  if (player) await notice(player, letter.recipient);
}

async function look() {
  if (isLooking) return;
  isLooking = true;
  try {
    for (const letter of await Letters.due(Date.now())) await hand(letter).catch(report);
  } finally {
    isLooking = false;
  }
}

async function tidy() {
  const now = Date.now();
  const removedTime = Math.max(REMOVED_DAYS * Config.DAY_MS, Config.howlerCooldown);
  const old = await Letters.tidy({ readBefore: now - Config.readTime, unreadBefore: now - Config.unreadTime, removedBefore: now - removedTime });
  if (old) console.info(`[${RESOURCE}] ${old} old letters cleared away`);
}

function setUp() {
  setInterval(safe(look), LOOK_MS);
  setInterval(safe(tidy), Config.HOUR_MS);
  safe(tidy)();
}

module.exports = { setUp, notice };
