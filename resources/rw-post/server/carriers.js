// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, owl } = require("./config.js");
const { report } = require("./util.js");

const SPEED_MIN = 0.25;
const SPEED_MAX = 4;
const PLAIN = { speed: 1, perch: owl };

let carriers = [];

function register({ id, module, priority = 0, decide }) {
  if (!id || !module || typeof decide !== "function") throw new Error("A carrier needs id, module and decide");
  const carrier = { id: String(id), module: String(module), priority: Number(priority) || 0, decide };
  const others = carriers.filter((entry) => entry.id !== carrier.id || entry.module !== carrier.module);
  carriers = [...others, carrier].sort((a, b) => b.priority - a.priority);
  return () => {
    carriers = carriers.filter((entry) => entry !== carrier);
  };
}

function forget(module) {
  carriers = carriers.filter((entry) => entry.module !== module);
}

function readSpeed(value) {
  return Number(value) > 0 ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, Number(value))) : PLAIN.speed;
}

async function choose(order) {
  for (const carrier of carriers) {
    try {
      const answer = await carrier.decide(order);
      if (answer) return { speed: readSpeed(answer.speed), perch: answer.perch === undefined ? PLAIN.perch : answer.perch };
    } catch (err) {
      console.error(`[${RESOURCE}] The carrier ${carrier.id} from ${carrier.module} failed`);
      report(err);
    }
  }
  return PLAIN;
}

module.exports = { register, forget, choose };
