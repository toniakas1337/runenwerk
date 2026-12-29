// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const RESOURCE = "rw-discord";
const CORE = "rw-core";
const ACCOUNT_ID = /^[0-9a-f]{32}$/;
const TIMEOUT_MS = 5000;
const MAX_ANSWER = 2048;
const MAX_ROLES = 8;
const SLOT = /\{(\w+)\}/g;
const DEFAULTS = { invite: "", rulesChannel: "rules", codeChannel: "link-your-game" };
const ROLE_IDS = new Map([
  ["projektleitung", "lead"],
  ["spielleitung", "gamemaster"],
  ["entwicklung", "development"],
]);

const socketPath = process.env.RW_DISCORD_SOCKET || "/bruecke/bruecke.sock";
const secret = process.env.RW_DISCORD_KEY || "";
const ownTexts = readOwnTexts();

let Core = null;
let Locale = null;
let config = DEFAULTS;

function readOwnTexts() {
  try {
    const tree = JSON.parse(fs.readFileSync(path.join(process.cwd(), "resources", RESOURCE, "locales", "en.json"), "utf8"));
    return tree !== null && typeof tree === "object" ? tree : {};
  } catch (err) {
    console.error(`[${RESOURCE}] The module's own English texts cannot be read: ${err.message ?? err}`);
    return {};
  }
}

function sender() {
  const name = Core ? Core.serverName() : "";
  return name ? `${name}: ` : "";
}

function invite() {
  return config.invite ? ` (${config.invite})` : "";
}

function ownText(key, values) {
  const template = typeof ownTexts[key] === "string" && ownTexts[key] ? ownTexts[key] : key;
  return template.replace(SLOT, (slot, name) => (values[name] === undefined ? slot : String(values[name]))) || key;
}

function text(key, values = {}) {
  try {
    const all = { sender: sender(), invite: invite(), ...values };
    const built = Locale ? Locale.text(key, all) : ownText(key, all);
    if (typeof built === "string" && built) return built;
  } catch (err) {
    console.error(`[${RESOURCE}] The text ${key} did not come from the core, the module's own English text is used: ${err.message ?? err}`);
  }
  return ownText(key, { sender: "", invite: invite(), ...values });
}

function outage() {
  return text("outage");
}

function noAccount() {
  return text("noAccount");
}

const REASONS = new Map([
  ["fehlt", () => text("left")],
  ["unbestaetigt", () => text("unconfirmed", { channel: config.rulesChannel })],
]);

function unlinked(code) {
  return text("unlinked", { code, channel: config.codeChannel });
}

const roles = new Map();

function ask(route, accountId) {
  const body = JSON.stringify({ accountId });
  const options = {
    socketPath,
    path: route,
    method: "POST",
    timeout: TIMEOUT_MS,
    headers: {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(body),
      authorization: `Bearer ${secret}`,
    },
  };

  return new Promise((resolve, reject) => {
    const request = http.request(options, (response) => {
      let answer = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        answer += chunk;
        if (answer.length > MAX_ANSWER) request.destroy(new Error("The answer of the bridge is too long"));
      });
      response.on("end", () => {
        if (response.statusCode !== 200) {
          reject(new Error(`The bridge answers with ${response.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(answer));
        } catch (err) {
          reject(err);
        }
      });
    });
    const deadline = setTimeout(() => request.destroy(new Error("The bridge does not answer in time")), TIMEOUT_MS);
    request.on("timeout", () => request.destroy(new Error("The bridge does not answer in time")));
    request.on("error", reject);
    request.on("close", () => clearTimeout(deadline));
    request.end(body);
  });
}

function verdict(answer) {
  if (answer?.erlaubt === true) return null;
  if (answer?.grund === "unverbunden" && typeof answer.code === "string") return unlinked(answer.code);
  return REASONS.get(answer?.grund)?.() ?? outage();
}

function rolesFrom(answer) {
  if (!Array.isArray(answer?.team)) return [];
  return answer.team.filter((role) => typeof role === "string").slice(0, MAX_ROLES).map((role) => ROLE_IDS.get(role) ?? role);
}

async function get(accountId, fresh) {
  const id = String(accountId ?? "").toLowerCase();
  if (!ACCOUNT_ID.test(id)) return [];
  if (fresh || !roles.has(id)) roles.set(id, rolesFrom(await ask("/team", id)));
  return [...roles.get(id)];
}

async function check(connection) {
  const accountId = String(connection.accountId ?? "").toLowerCase();
  if (!ACCOUNT_ID.test(accountId)) {
    connection.reject(noAccount());
    return;
  }
  if (!secret) {
    connection.reject(outage());
    return;
  }
  try {
    const answer = await ask("/beitritt", accountId);
    const reason = verdict(answer);
    if (reason) connection.reject(reason);
    else roles.set(accountId, rolesFrom(answer));
  } catch (err) {
    console.error(`[${RESOURCE}] The check for ${accountId} failed: ${err.message ?? err}`);
    connection.reject(outage());
  }
}

function fetchCore() {
  try {
    return Imports.get(CORE).core ?? null;
  } catch (err) {
    return null;
  }
}

function connect() {
  Core = null;
  Locale = null;
  const core = fetchCore();
  if (!core) return;
  try {
    Locale = core.locale(RESOURCE);
  } catch (err) {
    console.error(`[${RESOURCE}] The language files of the core are not available, the module's own English texts are used: ${err.message ?? err}`);
  }
  try {
    config = core.config(RESOURCE, DEFAULTS);
    core.provide(RESOURCE, "discord", { get });
    Core = core;
  } catch (err) {
    console.error(`[${RESOURCE}] The service discord is not registered, the join check keeps running: ${err.message ?? err}`);
  }
}

Events.on("playerConnecting", check);

connect();

Events.on("resourceStart", (name) => {
  if (name === CORE) connect();
  if (name !== RESOURCE) return;
  if (!secret) console.warn(`[${RESOURCE}] RW_DISCORD_KEY is missing, every join is rejected.`);
  console.info(`[${RESOURCE}] Joining only with a linked Discord account, check through ${socketPath}`);
});

Events.on("resourceStop", (name) => {
  if (name !== CORE) return;
  Core = null;
  Locale = null;
});
