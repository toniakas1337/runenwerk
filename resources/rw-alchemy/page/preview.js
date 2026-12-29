// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_MARK = location.hash.slice(1);
const PREVIEW_NAMES = ["Corwin Ashdown", "Ada Quill", "Bartholomew Featherstonehaugh-Wynne", "Elspeth Marlowe"];
const PREVIEW_COLORS = { wiggenweld: "#5fc46a", edurus: "#d08a3c", maxima: "#b0476e" };
let previewNames = { ingredients: {}, recipes: {}, brew: {} };

function fire(name, data) {
  window.setTimeout(() => window.dispatchEvent(new CustomEvent(`rw-alchemy:${name}`, { detail: data })), 60);
}

function previewRecipe(id, needs, extra) {
  return {
    id,
    name: previewNames.recipes[id],
    color: PREVIEW_COLORS[id],
    amount: 1,
    seconds: 90,
    isStrong: false,
    isKnown: true,
    obstacle: "",
    needs: needs.map(([name, amount, held]) => ({ name: previewNames.ingredients[name], amount, held })),
    ...extra,
  };
}

function previewRecipes() {
  return [
    previewRecipe("wiggenweld", [["horklump", 1, 4], ["dittany", 1, 2]], { amount: 2, seconds: 60 }),
    previewRecipe("edurus", [["ashwinder", 1, 1], ["wolfhair", 2, 1]], { obstacle: previewNames.brew.missing }),
    previewRecipe("maxima", [["leech", 1, 0], ["spiderfang", 1, 0]], { seconds: 120, isStrong: true, isKnown: false, obstacle: previewNames.brew.notLearned }),
  ];
}

function previewPotion(id, count, price, fallback) {
  return { id, name: previewNames.recipes[id], color: PREVIEW_COLORS[id], count, price, fallback };
}

function previewBrew(left) {
  return { recipe: "edurus", name: previewNames.recipes.edurus, color: PREVIEW_COLORS.edurus, amount: 1, total: 90000, left, isHere: true };
}

function previewShelf() {
  const goods = [["wiggenweld", 0, 6, 14], ["wiggenweld", 1, 5, 3], ["edurus", 2, 8, 2], ["maxima", 3, 12, 9]];
  return {
    mode: "shelf",
    cash: 43,
    today: 2,
    perDay: 6,
    maxPrice: 50,
    maySell: true,
    potions: [previewPotion("wiggenweld", 7, 6, 2), previewPotion("edurus", 1, 9, 3)],
    goods: goods.map(([id, seller, price, amount], index) => ({
      id: index + 1, name: previewNames.recipes[id], seller: PREVIEW_NAMES[seller], price, amount, isMine: seller === 3,
    })),
  };
}

function previewSatchel() {
  const kinds = Object.entries({ cauldron: "Kessel", shelf: "Trankregal", ...previewNames.ingredients });
  return {
    mode: "satchel",
    cash: 12043,
    today: 12,
    perDay: 20,
    maxPrice: 50,
    maySell: true,
    isStaff: true,
    recipes: previewRecipes(),
    ingredients: Object.entries(previewNames.ingredients).map(([id, name], index) => ({ id, name, count: index * 3 % 7 })),
    potions: [previewPotion("wiggenweld", 7, 6, 2), previewPotion("edurus", 1, 9, 3)],
    near: PREVIEW_NAMES.map((name, index) => ({ id: index + 1, name })),
    kinds: kinds.map(([id, name]) => ({ id, name })),
    places: kinds.slice(0, 5).map(([id, name]) => ({ name: `${id}-1`, kind: name, area: "Overland" })),
  };
}

function previewState() {
  if (["satchel", "recipes", "potions", "places"].includes(PREVIEW_MARK)) return previewSatchel();
  if (["shelf", "sell", "stock", "mine"].includes(PREVIEW_MARK)) return previewShelf();
  if (PREVIEW_MARK === "empty") return { ...previewShelf(), goods: [], potions: [], maySell: false };
  const brew = { simmer: previewBrew(47000), ready: previewBrew(0) }[PREVIEW_MARK] ?? null;
  return { mode: "cauldron", recipes: previewRecipes(), brew };
}

function playPreview(data) {
  if (data.action === "start") fire("stir", { id: 1, recipe: data.recipe, marks: [92, 181, 290], window: 9, lapMs: 7000 });
  else if (data.action === "finish") fire(data.presses.length > 1 ? "state" : "spoiled", { ...previewState(), text: previewNames.brew[data.presses.length > 1 ? "good" : "spoiled"] });
  else fire("state", previewState());
}

async function startPreview() {
  const tree = await (await fetch("../locales/de.json")).json();
  previewNames = tree;
  if (PREVIEW_MARK === "gather") {
    fire("gather", { locale: textCode, texts: textTable, name: tree.ingredients.ashwinder, duration: 4000 });
    return;
  }
  fire("open", { ...previewState(), locale: textCode, texts: textTable });
  const tab = { recipes: 1, potions: 2, places: 3, stock: 1, sell: 2, mine: 3, missing: 1, unknown: 2 }[PREVIEW_MARK];
  if (tab) window.setTimeout(() => document.querySelectorAll(".station")[tab].click(), 400);
  if (PREVIEW_MARK === "stir") window.setTimeout(() => byId("stir").click(), 400);
}

if (!inGame) {
  document.documentElement.className = "backdrop";
  loadPreviewTexts("../locales/de.json").then(startPreview);
}
