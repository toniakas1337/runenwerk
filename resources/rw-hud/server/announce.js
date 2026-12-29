// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-hud";
const FILE = path.join(process.cwd(), "data", "rw-announce.json");
const INTERVAL_MS = 5000;
const SHORTEST = 3;
const LONGEST = 200;
const COLOR = 0x8fc4ffff;

const config = Core.config(RESOURCE, { notice: "" });
const notice = String(config.notice ?? "").replace(/\s+/g, " ").trim().slice(0, LONGEST);

let fileProblem = "";

function note(problem) {
  if (problem === fileProblem) return;
  fileProblem = problem;
  console.warn(`[${RESOURCE}] ${problem}`);
}

function take() {
  let raw;
  try {
    raw = fs.readFileSync(FILE, "utf8");
    fs.rmSync(FILE);
  } catch (err) {
    if (err.code !== "ENOENT") note(`${FILE} cannot be taken: ${err.message}`);
    return "";
  }
  try {
    const text = String(JSON.parse(raw).text ?? "").replace(/\s+/g, " ").trim();
    if (text.length < SHORTEST || text.length > LONGEST) throw new Error(`the text needs ${SHORTEST} to ${LONGEST} characters`);
    fileProblem = "";
    return text;
  } catch (err) {
    note(`${FILE} is unusable: ${err.message}`);
    return "";
  }
}

function look() {
  const text = take();
  if (!text) return;
  Chat.sendToAll(text, { author: Core.serverName(), color: COLOR });
  console.info(`[${RESOURCE}] Announcement from the host: ${text}`);
}

Events.on("rw:character:ready", ({ player }) => {
  if (notice) player.sendChat(notice);
});

setInterval(look, INTERVAL_MS);
