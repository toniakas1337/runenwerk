// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const crypto = require("node:crypto");

const Core = Imports.get("rw-core").core;
const { RESOURCE, windows, run, safe, plays, send } = require("./base.js");
const { readText } = require("./validate.js");
const { difficulty, practice: rules } = require("./config.js");
const { SECOND_MS, MINUTE_MS } = require("./time.js");
const Curriculum = require("./curriculum.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

const DEADLINE_MS = 5 * MINUTE_MS;
const MIN_MS = rules.minS * SECOND_MS;
const LEAD_MS = 400;
const PAUSE_MS = 1500;
const REASON_MAX = 120;
const REPORTED = new Set(["completed", "failed", "cancelled", "error"]);
const SCORED = new Set(["completed", "failed"]);

const open = new Map();
const busy = new Set();

function isBusy(playerId) {
  return open.has(playerId) || busy.has(playerId);
}

function forTopic(topic, occasion, round = 1, rounds = 1) {
  const drawing = Curriculum.pathFor(topic.id);
  return {
    title: topic.name,
    look: topic.kind === "spell" ? topic.spell : "",
    path: drawing.path,
    checkpoints: drawing.checkpoints,
    finalButton: drawing.finalButton,
    stroke: drawing.stroke,
    chaser: difficulty[occasion],
    round,
    rounds,
    occasion,
  };
}

function forExam(subject, round, rounds) {
  const drawing = Curriculum.pathInTurn(subject.id, round);
  return {
    title: Locale.text("practice.examTitle", { subject: subject.name }),
    look: "",
    path: drawing.path,
    checkpoints: drawing.checkpoints,
    finalButton: drawing.finalButton,
    stroke: drawing.stroke,
    chaser: difficulty.exam,
    round,
    rounds,
    occasion: "exam",
  };
}

function close(player, id, status, reason = "") {
  const practice = open.get(player.id);
  if (!practice || practice.id !== id) return;
  clearTimeout(practice.timer);
  open.delete(player.id);
  if (!REPORTED.has(status)) send(player, "rw-school:practice:cancel", { id });
  run(() => practice.onResult(status, reason));
}

function offer(player, character, offered, onResult) {
  if (open.has(player.id) || !plays(player, character.id)) return false;
  const id = crypto.randomBytes(8).toString("hex");
  const timer = setTimeout(safe(() => close(player, id, "expired")), DEADLINE_MS);
  open.set(player.id, { id, characterId: character.id, timer, since: Date.now(), onResult });
  windows.delete(player.id);
  send(player, "rw-school:practice", { id, ...offered });
  return true;
}

function takeResult(player, data) {
  const practice = open.get(player.id);
  const status = String(data.status ?? "");
  if (!practice || practice.id !== data.id || !REPORTED.has(status)) return;
  if (!Characters.isActive(player, practice.characterId)) {
    close(player, practice.id, "disconnected");
    return;
  }
  const reason = readText(data.reason, 0, REASON_MAX) ?? "";
  if (status === "error") console.warn(`[${RESOURCE}] The learning game of character ${practice.characterId} did not start: ${reason || "no reason given"}`);
  const duration = Date.now() - practice.since;
  const wasTooFast = status === "completed" && duration < MIN_MS;
  if (wasTooFast) console.warn(`[${RESOURCE}] Character ${practice.characterId} reports the learning game as completed after ${duration} ms, that does not count.`);
  close(player, practice.id, wasTooFast ? "failed" : status, reason);
}

function withdraw(player) {
  const practice = open.get(player.id);
  if (practice) close(player, practice.id, "withdrawn");
}

function leave(player) {
  const practice = open.get(player.id);
  if (practice) close(player, practice.id, "disconnected");
}

function series(player, character, { rounds, build, continues, onEnd }) {
  let results = [];
  busy.add(player.id);

  function end(status) {
    busy.delete(player.id);
    return onEnd(results, status);
  }

  function assess(reported) {
    const status = reported === "error" && results.length > 0 ? "cancelled" : reported;
    results = [...results, status];
    if (results.length < rounds && SCORED.has(status) && continues(status)) {
      setTimeout(safe(play), PAUSE_MS);
      return undefined;
    }
    return end(status);
  }

  function play() {
    if (offer(player, character, build(results.length + 1), assess)) return undefined;
    return end("disconnected");
  }

  setTimeout(safe(play), LEAD_MS);
}

module.exports = { isBusy, forTopic, forExam, offer, takeResult, withdraw, leave, series };
