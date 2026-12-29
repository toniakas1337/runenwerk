// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_PAUSE_MS = 900;
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_WINDOWS = {
  "rw-school/book": ["rw-school", "window"],
  "rw-chronicle/journal": ["rw-chronicle", "window"],
  "rw-post/mailbox": ["rw-post", "window"],
  "rw-handbook/handbook": ["rw-handbook", "windows.handbook"],
  "rw-handbook/rules": ["rw-handbook", "windows.rules"],
  "rw-handbook/report": ["rw-handbook", "windows.report"],
};
const PREVIEW_GROUPS = [["map", "inventory", "gear"], Object.keys(PREVIEW_WINDOWS).slice(0, 3), Object.keys(PREVIEW_WINDOWS).slice(3), ["settings", "quit"]];

function readTree(module, code) {
  return fetch(`../../${module}/locales/${code}.json`)
    .then((answer) => answer.json())
    .then((tree) => Object.fromEntries(flattenTexts(tree)));
}

async function readPreviewEntries(own, code, wanted) {
  const names = [...new Set(Object.values(PREVIEW_WINDOWS).map(([module]) => module))];
  const trees = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readTree(name, code)])));
  const describe = (id) => {
    const [module, prefix] = PREVIEW_WINDOWS[id] ?? ["", `entries.${id}`];
    const texts = module ? trees[module] : own;
    return { id, kind: "page", name: texts[`${prefix}.name`], about: texts[`${prefix}.about`] };
  };
  return PREVIEW_GROUPS.map((ids) => ids.filter((id) => !wanted || wanted.includes(id)).map(describe)).filter((group) => group.length);
}

function previewLesson(own) {
  const start = new Date(Date.now() + PREVIEW_DAY_MS);
  start.setHours(16, 0, 0, 0);
  return { subject: own["preview.lesson"], at: start.getTime() };
}

async function startPreview() {
  const wishes = new URLSearchParams(location.search);
  const code = wishes.get("lang") || "de";
  const own = await readTree("rw-pause", code);
  const house = wishes.get("house") ?? "ravenclaw";
  const isBare = wishes.has("bare");
  const person = { name: wishes.get("name") || own["preview.name"], house, houseName: own[`houses.${house}`] ?? "", year: 3, online: 37, purse: 43, lesson: previewLesson(own) };
  const detail = {
    turn: 1,
    locale: code,
    texts: Object.fromEntries(Object.entries(own).filter(([key]) => key.startsWith("page.")).map(([key, text]) => [key.slice(5), text])),
    entries: await readPreviewEntries(own, code, wishes.get("entries")?.split(",")),
    live: isBare ? { name: person.name } : person,
    scene: isBare ? {} : { place: own["preview.place"], time: { hour: 21, minute: 43, scale: 0 }, restart: wishes.has("restart") ? Number(wishes.get("restart")) * 60000 : null },
  };
  const play = () => window.dispatchEvent(new CustomEvent("rw-pause:open", { detail }));
  await prepared;
  play();
  if (wishes.get("pick")) pick(wishes.get("pick"));
  window.addEventListener("keyup", () => !isShown() && window.setTimeout(play, PREVIEW_PAUSE_MS));
  window.addEventListener("click", () => !isShown() && window.setTimeout(play, PREVIEW_PAUSE_MS));
}

if (!inGame) startPreview();
