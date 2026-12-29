// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const VOICE_TIERS = ["whisper", "normal", "shout"];
const HUD_PARTS = ["on", "location", "character", "voice", "spells", "health", "hints", "map"];
const STARS_PER_LEAF = 4;
const KEYS_PER_LEAF = 7;
const KEYS_WITH_NOTE = 4;
const NAME_LONG_FROM = 22;
const BALANCE_MEDIUM_FROM = 6;
const BALANCE_LONG_FROM = 8;
const LEAF_KEYS = { ArrowUp: -1, PageUp: -1, ArrowDown: 1, PageDown: 1 };
const STATION_KEYS = { ArrowLeft: -1, ArrowRight: 1 };

const keysNote = byId("keys-note");
let menuKey = "";
let shortcuts = [];
let drawn = "";

function chunk(list, size) {
  const stack = [];
  for (let i = 0; i < list.length; i += size) stack.push(list.slice(i, i + size));
  return stack;
}

function formatMoney(amount) {
  return plural("coins", Number(amount), { amount: Number(amount).toLocaleString(textCode) });
}

function jobRow(job) {
  return { caption: t(job.onDuty ? "character.jobOnDuty" : "character.jobOffDuty"), value: job.name, remark: job.grade, isLit: job.onDuty };
}

function buildLeaf(...content) {
  const leaf = build("div", "leaf");
  leaf.append(...content);
  return leaf;
}

function drawCharacter(data) {
  const jobs = data.jobs.length ? data.jobs.map(jobRow) : [{ caption: t("character.job"), remark: t("character.noJob") }];
  const staff = data.roles.length ? [{ caption: t("character.staff"), value: data.roles.join(", ") }] : [];
  const cash = data.cash === null ? [] : [{ caption: t("character.cash"), value: formatMoney(data.cash) }];
  const account = data.account ? [{ caption: t("character.account"), value: formatMoney(data.account.balance) }] : [];
  const rows = [...jobs, ...staff, ...cash, ...account];
  if (data.house) document.documentElement.dataset.house = data.house.id;
  else delete document.documentElement.dataset.house;
  byId("character-crest").replaceChildren(...(data.house ? [buildCrest(data.house.id)] : []));
  byId("character-name").textContent = data.name || "";
  byId("character-name").classList.toggle("long", String(data.name || "").length >= NAME_LONG_FROM);
  byId("character-house").textContent = data.house ? data.house.name : t("character.noHouse");
  setLeaves(byId("character-data"), chunk(rows, STARS_PER_LEAF).map((group) => buildLeaf(buildConstellation(group))));
}

function drawBank(account) {
  const balance = byId("balance");
  const text = account ? account.balance.toLocaleString(textCode) : "";
  balance.textContent = text;
  balance.dataset.length = text.length >= BALANCE_LONG_FROM ? "long" : text.length >= BALANCE_MEDIUM_FROM ? "medium" : "short";
  if (account) balance.dataset.count = account.balance;
  else delete balance.dataset.count;
  byId("balance-text").textContent = account ? plural("bank.balance", account.balance) : t("bank.unreadable");
  byId("coin").toggleAttribute("hidden", !account);
  byId("account-row").hidden = !account;
  byId("account-number").textContent = account ? account.number : "";
}

function buildGlass(row, index, highest) {
  const glass = build("figure", row.points === highest && highest > 0 ? "glass part leading" : "glass part");
  const label = build("figcaption");
  const points = build("span", "points", row.points.toLocaleString(textCode));
  points.dataset.count = row.points;
  label.append(points, build("span", "house-name", row.name));
  glass.dataset.house = row.house;
  if (glass.classList.contains("leading")) glass.append(build("i", "twinkle crown"));
  glass.append(buildHourglass(index, row.points, highest), buildCrest(row.house), label);
  return setVars(glass, { n: index + 1 });
}

function drawCup(cup) {
  const highest = Math.max(0, ...cup.map((row) => row.points));
  byId("cup").replaceChildren(...cup.map((row, index) => buildGlass(row, index, highest)));
}

function buildKeyList(keys) {
  const list = build("div", "key-list");
  list.append(...keys.flatMap(([name, purpose]) => [build("kbd", "", name), build("span", "", purpose)]));
  return list;
}

function drawKeys(keys) {
  const groups = chunk(keys, KEYS_PER_LEAF);
  const last = groups.length ? groups[groups.length - 1] : [];
  const fitsNote = last.length > 0 && last.length <= KEYS_WITH_NOTE;
  const full = (fitsNote ? groups.slice(0, -1) : groups).map((group) => buildLeaf(buildKeyList(group)));
  const end = fitsNote ? buildLeaf(buildKeyList(last), keysNote) : buildLeaf(keysNote);
  setLeaves(byId("keys"), [...full, end]);
}

function drawData(data) {
  const next = JSON.stringify(data);
  if (next === drawn) return;
  drawn = next;
  drawCharacter(data);
  drawBank(data.account);
  drawCup(data.cup);
  drawKeys(data.keys);
}

function drawVoice(hud) {
  const levels = VOICE_TIERS.map((name, tier) => {
    const level = buildLevel(t(`voice.${name}`), hud.tiers?.[tier] ? t("voice.range", { metres: hud.tiers[tier] }) : "");
    level.setAttribute("aria-checked", String(tier === hud.tier));
    level.addEventListener("click", () => toGame("voice", { tier }));
    return level;
  });
  byId("voice-tiers").replaceChildren(...levels);
}

function drawHud(hud) {
  for (const toggle of byId("switches").children) {
    const { part } = toggle.dataset;
    setSwitch(toggle, hud[part] !== false);
    toggle.hidden = hud.missing?.includes(part) === true;
    toggle.disabled = part !== "on" && hud.on === false;
  }
  drawVoice(hud);
}

function buildHudSwitch(part) {
  const toggle = buildSwitch("");
  toggle.querySelector("span").dataset.t = `hud.${part}`;
  toggle.dataset.part = part;
  setSwitch(toggle, true);
  toggle.addEventListener("click", () => {
    const value = toggle.getAttribute("aria-checked") !== "true";
    if (value) sparkBurst(...centerOf(toggle.firstElementChild), { count: 14, force: 0.7 });
    toGame("hud", { part, value });
  });
  return toggle;
}

function buildShortcut(shortcut) {
  const button = build("button", "button quiet", shortcut.name);
  button.type = "button";
  if (shortcut.key) button.append(build("kbd", "", shortcut.key));
  button.addEventListener("click", () => toGame("choice", { id: shortcut.id }));
  return button;
}

function drawClose(key) {
  byId("close").replaceChildren(t("close"), ...[key, "Esc"].filter(Boolean).map((name) => build("kbd", "", name)));
}

function openMenu(data) {
  shortcuts = data.shortcuts || [];
  menuKey = String(data.key || "").toLowerCase();
  byId("shortcuts").replaceChildren(...shortcuts.map(buildShortcut));
  byId("shortcuts-label").hidden = !shortcuts.length;
  drawClose(data.key);
  device.dataset.screen = "menu";
  byId("wheel").hidden = true;
  byId("hall").hidden = false;
  openDevice();
}

function closeMenu() {
  byId("hall").hidden = true;
  closeDevice();
}

function isMenuOpen() {
  return !byId("hall").hidden && device.dataset.screen === "menu";
}

function onMenuKey(event) {
  if (!isMenuOpen()) return;
  if (event.key === "Escape" || event.key.toLowerCase() === menuKey) {
    event.preventDefault();
    toGame("close");
    return;
  }
  const shortcut = shortcuts.find((row) => row.key && row.key.toLowerCase() === event.key.toLowerCase());
  if (shortcut) {
    event.preventDefault();
    toGame("choice", { id: shortcut.id });
    return;
  }
  const leaves = areas[station].querySelector(".leaves");
  const digit = Number(event.key);
  if (LEAF_KEYS[event.key] && leaves) turnLeaf(leaves, LEAF_KEYS[event.key]);
  if (STATION_KEYS[event.key]) switchBy(STATION_KEYS[event.key]);
  if (digit >= 1 && digit <= areas.length) switchTo(digit - 1);
}

byId("switches").replaceChildren(...HUD_PARTS.map(buildHudSwitch));
setLeaves(byId("character-data"), []);
drawKeys([]);

byId("close").addEventListener("click", () => toGame("close"));
byId("hall").addEventListener("wheel", (event) => {
  if (!isMenuOpen()) return;
  const leaves = areas[station].querySelector(".leaves");
  if (leaves) turnLeaf(leaves, Math.sign(event.deltaY));
});
window.addEventListener("keydown", onMenuKey);

fromGame("rw-menu:texts", (data) => setTexts(data.locale, data.texts));
fromGame("rw-menu:menu", openMenu);
fromGame("rw-menu:data", drawData);
fromGame("rw-menu:hud", drawHud);
fromGame("rw-menu:close", closeMenu);

loadFonts();
toGame("ready");
