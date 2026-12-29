// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "goods";
const PREVIEW_PROPS = "/Game/Environment/Hogwarts/Meshes/Props";
const PREVIEW_PATHS = ["SM_HW_L_Book_Small_A", "SM_HW_L_Book_Small_Potion", "SM_HW_Pot_A", "SM_HW_Urn_A", "SM_HW_DAO_Bat", "SM_HW_ParchmentScroll_B"].map((name) => `${PREVIEW_PROPS}/${name}.${name}`);
const PREVIEW_VIEW = {
  groups: [
    { name: "Gasthaus", goods: [{ id: "apple", name: "Apfel", origin: "preset", model: { path: PREVIEW_PATHS[2] } }, { id: "tea", name: "Tee", origin: "none", model: null }] },
    { name: "Scherzartikel", goods: [{ id: "prank-bats", name: "Fledermausschwarm", origin: "own", model: { path: PREVIEW_PATHS[4], scale: 0.8, turn: 45, lift: 3 } }] },
  ],
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-display:${name}`, { detail }));
}

function playPreview({ action, ticket: asked }) {
  const answers = {
    show: () => sendPreview("shown", { ticket: asked, isShown: true, scale: 0.7, lift: -4 }),
    catalogue: () => sendPreview("found", { paths: PREVIEW_PATHS }),
    nearby: () => sendPreview("nearby", { found: PREVIEW_PATHS.map((path, index) => ({ path, metres: index ? index * 2 : null })) }),
  };
  setTimeout(answers[action] ?? (() => sendPreview("settled", {})), 30);
}

async function loadPreview() {
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  document.body.classList.add("preview");
  sendPreview("open", { locale: textCode, texts: { ...kit, ...textTable }, view: PREVIEW_VIEW, canShow: true });
  chooseGood("prank-bats");
  if (PREVIEW_VARIANT !== "goods") {
    setPicking(true);
    chooseSource(PREVIEW_VARIANT);
  }
}

if (!inGame) loadPreview();
