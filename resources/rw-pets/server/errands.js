// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, post } = require("./config.js");
const Care = require("./care.js");
const Kinds = require("./kinds.js");
const Pets = require("./pets.js");

const Post = Core.service("post", ["registerCarrier"]);

const CARRIER = "own-owl";
const PRIORITY = 100;

const chosen = new Set();
const errands = new Map();
let unregister = null;
let onChange = () => {};

function isAway(characterId) {
  const errand = errands.get(characterId);
  if (errand && errand.until <= Date.now()) errands.delete(characterId);
  return errands.has(characterId);
}

function decide({ characterId }) {
  chosen.delete(characterId);
  const pet = Pets.of(characterId);
  if (!pet || !Kinds.get(pet.kind)?.carriesPost || Care.isStarving(pet) || isAway(characterId)) return null;
  chosen.add(characterId);
  return { speed: post.speed, perch: Kinds.perchOf(pet) };
}

function sent({ id, sender }) {
  if (!chosen.delete(sender)) return;
  errands.set(sender, { id, until: Date.now() + post.awayMs });
  Care.spend(sender, Care.LETTER);
  onChange(sender);
}

function delivered({ id, sender }) {
  if (errands.get(sender)?.id !== id) return;
  errands.delete(sender);
  onChange(sender);
}

function forget(characterId) {
  chosen.delete(characterId);
  errands.delete(characterId);
}

function connect() {
  if (!Core.has("post")) unregister = null;
  else if (!unregister) unregister = Post.registerCarrier({ id: CARRIER, module: RESOURCE, priority: PRIORITY, decide });
}

function disconnect() {
  if (unregister && Core.has("post")) unregister();
  unregister = null;
}

function setUp(change) {
  onChange = change;
  connect();
}

module.exports = { setUp, connect, disconnect, isAway, forget, sent, delivered };
