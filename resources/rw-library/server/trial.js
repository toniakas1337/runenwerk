// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { trial: rules } = require("./config.js");
const { safe, send } = require("./base.js");

const KINDS = ["resist", "whisper", "snap"];
const RUNE_AMOUNT = 6;
const RUNE_SHOW_MS = 750;
const HOLD_EXTRA_MS = 4500;
const SNAP_FROM_MS = 1300;
const SNAP_TO_MS = 2400;
const SNAP_TAIL_MS = 700;
const CLOCK_SLACK_MS = 120;
const LEAST_CALM_MS = 1500;

const runs = new Map();

function between(from, to) {
  return from + Math.random() * (to - from);
}

function drawGaps(total, amount) {
  const weights = Array.from({ length: amount }, () => between(0.6, 1.4));
  const sum = weights.reduce((all, weight) => all + weight, 0);
  return weights.map((weight) => Math.max(LEAST_CALM_MS, Math.round((total * weight) / sum)));
}

function drawKinds(amount) {
  const start = Math.floor(Math.random() * KINDS.length);
  const direction = Math.random() < 0.5 ? 1 : 2;
  return Array.from({ length: amount }, (_, index) => KINDS[(start + index * direction) % KINDS.length]);
}

function drawRunes(amount) {
  return Array.from({ length: amount }).reduce((runes) => {
    const free = Array.from({ length: RUNE_AMOUNT }, (_, rune) => rune).filter((rune) => rune !== runes.at(-1));
    return [...runes, free[Math.floor(Math.random() * free.length)]];
  }, []);
}

const BEATS = {
  resist: () => ({ holdMs: rules.holdMs, windowMs: rules.holdMs + HOLD_EXTRA_MS }),
  whisper: (step) => ({ runes: drawRunes(step.runes), showMs: RUNE_SHOW_MS, windowMs: step.runes * RUNE_SHOW_MS + rules.whisperMs }),
  snap: (step) => {
    const at = Math.round(between(SNAP_FROM_MS, SNAP_TO_MS));
    return { at, spreadMs: step.snapMs / 2, windowMs: at + SNAP_TAIL_MS };
  },
};

const JUDGES = {
  resist: (beat, value, elapsed) => Number.isFinite(value) && value >= beat.holdMs && elapsed + CLOCK_SLACK_MS >= beat.holdMs,
  whisper: (beat, value, elapsed) =>
    Array.isArray(value) && elapsed + CLOCK_SLACK_MS >= beat.runes.length * beat.showMs && value.length === beat.runes.length && value.every((rune, index) => rune === beat.runes[index]),
  snap: (beat, value, elapsed) => Number.isFinite(value) && Math.abs(value - beat.at) <= beat.spreadMs && elapsed + CLOCK_SLACK_MS >= value,
};

function current(id, key) {
  const run = runs.get(id);
  return run?.key === key ? run : null;
}

function keep(run, change, ms, next) {
  clearTimeout(run.timer);
  const { id, key } = run;
  const timer = setTimeout(safe(() => {
    const still = current(id, key);
    return still ? next(still) : undefined;
  }), ms);
  runs.set(id, { ...run, ...change, timer });
}

function end(run, outcome) {
  clearTimeout(run.timer);
  runs.delete(run.id);
  return run.onEnd(outcome);
}

function goOn(run) {
  if (!run.isStillThere()) return end(run, "left");
  return run.index === run.kinds.length ? end(run, "passed") : ask(run);
}

function calm(run) {
  keep(run, { beat: null }, run.gaps[run.index], goOn);
}

function ask(run) {
  const kind = run.kinds[run.index];
  const beat = { kind, index: run.index, ...BEATS[kind](run.step) };
  keep(run, { beat, askedAt: Date.now() }, beat.windowMs + rules.graceMs, (still) => settle(still, false));
  send(run.player, "beat", beat);
}

function settle(run, hasPassed) {
  const misses = run.misses + (hasPassed ? 0 : 1);
  send(run.player, "verdict", { index: run.index, hasPassed, misses, maxMisses: rules.maxMisses });
  if (misses > rules.maxMisses) return end(run, "failed");
  return calm({ ...run, misses, index: run.index + 1 });
}

function begin({ player, step, isStillThere, onEnd }) {
  calm({
    id: player.id,
    key: Symbol("sitting"),
    player,
    step,
    isStillThere,
    onEnd,
    kinds: drawKinds(step.beats),
    gaps: drawGaps(step.calmMs, step.beats + 1),
    index: 0,
    misses: 0,
  });
}

function answer(player, { index, value }) {
  const run = runs.get(player.id);
  if (!run?.beat || run.beat.index !== index) return undefined;
  return settle(run, JUDGES[run.beat.kind](run.beat, value, Date.now() - run.askedAt));
}

function leave(player) {
  const run = player ? runs.get(player.id) : null;
  return run ? end(run, "left") : undefined;
}

function stopAll() {
  for (const run of runs.values()) clearTimeout(run.timer);
  runs.clear();
}

module.exports = { begin, answer, leave, stopAll, isRunning: (player) => runs.has(player.id) };
