// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Money = Core.service("money");
const Config = require("./config.js");
const Letters = require("./letters.js");
const Blocks = require("./blocks.js");
const Reports = require("./reports.js");
const Carriers = require("./carriers.js");
const Owls = require("./owls.js");
const { Locale, report, announce } = require("./util.js");
const { formatDate } = require("./dates.js");

const { RESOURCE } = Config;
const NAME_MAX = 80;
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;

function refuse(key, values) {
  return { error: Locale.text(`errors.${key}`, values) };
}

function refuseCount(key, count, values) {
  return { error: Locale.plural(`errors.${key}`, count, values) };
}

function minutesUntil(time) {
  return Math.max(1, Math.ceil((time - Date.now()) / Config.MINUTE_MS));
}

function readBody(value, kind) {
  const text = String(value ?? "").replace(/\r\n?/g, "\n").replace(CONTROL, " ");
  if (kind === "howler") return text.replace(/\s+/g, " ").trim();
  return text.replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function readName(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

async function findRecipient(character, data) {
  if (data?.replyTo) {
    const letter = await Letters.received(character.id, Number(data.replyTo));
    if (!letter) return refuse("letterGone");
    const [known] = await Characters.names([letter.sender]);
    return known ? { recipient: known } : refuse("noSuchName");
  }
  const name = readName(data?.to);
  if (!name) return refuse("noName");
  const found = await Characters.byName(name);
  if (!found.length) return refuse("noSuchName");
  return found.length > 1 ? refuse("ambiguousName") : { recipient: found[0] };
}

async function checkLimits(account, recipient, kind) {
  const suspendedUntil = await Reports.suspendedUntil(account);
  if (suspendedUntil) return refuse("suspended", { date: formatDate(suspendedUntil) });
  if (await Blocks.has(recipient.id, account)) return refuse("blocked", { name: recipient.name });
  const usage = await Letters.usage(account, recipient.id, Date.now() - Config.HOUR_MS);
  if (usage.sent >= Config.perHour) return refuse("tooMany");
  if (usage.toRecipient >= Config.perRecipientHour) return refuse("tooManyToOne", { name: recipient.name });
  if (usage.inMailbox >= Config.mailbox) return refuse("mailboxFull", { name: recipient.name });
  if (kind !== "howler") return null;
  const nextHowler = (await Letters.lastHowler(account)) + Config.howlerCooldown;
  return nextHowler > Date.now() ? refuseCount("howlerCooldown", minutesUntil(nextHowler)) : null;
}

async function refund(player, character, price) {
  try {
    await Money.give(player, price);
  } catch (err) {
    report(err);
    console.error(`[${RESOURCE}] ${price} galleons of postage could not be returned to character ${character.id}`);
  }
}

async function dispatch(player, character, account, order) {
  const { kind, recipient, body, price } = order;
  const carrier = await Carriers.choose({ characterId: character.id, recipientId: recipient.id, kind });
  if (price) await Money.take(player, price);
  try {
    const sentAt = Date.now();
    const arrivesAt = Math.round(sentAt + Config.flight[kind] / carrier.speed);
    const letter = { kind, sender: character.id, senderAccount: account, recipient: recipient.id, body, perch: carrier.perch, sentAt, arrivesAt };
    return { ...letter, id: await Letters.add(letter) };
  } catch (err) {
    if (price) await refund(player, character, price);
    throw err;
  }
}

async function write(player, character, account, data) {
  const kind = Config.KINDS.includes(data?.kind) ? data.kind : "letter";
  const body = readBody(data?.text, kind);
  if (!body) return refuse("empty");
  if (body.length > Config.length[kind]) return refuse("tooLong", { max: Config.length[kind] });

  const { recipient, error } = await findRecipient(character, data);
  if (error) return { error };
  if (recipient.id === character.id) return refuse("self");
  const limit = await checkLimits(account, recipient, kind);
  if (limit) return limit;

  const price = Config.postage[kind];
  if (price > (await Money.cash(player))) return refuseCount("insufficient", price);
  const letter = await dispatch(player, character, account, { kind, recipient, body, price });
  Owls.land(player, letter.perch);
  announce("rw:post:sent", { id: letter.id, kind, sender: character.id, recipient: recipient.id });
  console.info(`[${RESOURCE}] Character ${character.id} (account ${account}) sent ${kind} ${letter.id} to character ${recipient.id}`);
  return { message: Locale.plural(`sent.${kind}`, minutesUntil(letter.arrivesAt), { name: recipient.name }) };
}

module.exports = { write };
