// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const INHALE_MS = 900;
const WORD_MS = 300;
const STAY_MIN_MS = 5000;
const STAY_PER_LETTER_MS = 60;
const BURN_MS = 700;
const EMBER = "255,130,70";
const PREVIEW_NAMES = { from: "Corwin Ashdown", to: "Elspeth Marlowe" };

const howler = byId("howler");
let timers = [];

function later(run, wait) {
  timers = [...timers, setTimeout(run, wait)];
}

function stopTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function smoulder() {
  sparkBurst(...centerOf(byId("mouth")), { count: 10, force: 1.4, color: EMBER });
}

function bark(word) {
  byId("shout").append(build("span", "", word));
  smoulder();
}

function finish() {
  stopTimers();
  howler.hidden = true;
  howler.classList.remove("burnt");
  toGame("finished");
}

function burnUp() {
  howler.classList.add("burnt");
  sparkBurst(...centerOf(byId("mouth")), { count: 90, force: 3, color: EMBER });
  later(finish, BURN_MS);
}

function startShout(data) {
  const text = String(data.text ?? "");
  const words = text.split(/\s+/).filter(Boolean);
  setTexts(data.locale, data.texts);
  stopTimers();
  howler.classList.remove("burnt");
  howler.hidden = false;
  byId("address").textContent = data.isMine ? t("forMe") : t("for", { to: data.to });
  byId("signature").textContent = t("from", { from: data.from });
  byId("shout").replaceChildren();
  words.forEach((word, index) => later(() => bark(word), INHALE_MS + index * WORD_MS));
  later(burnUp, INHALE_MS + words.length * WORD_MS + Math.max(STAY_MIN_MS, text.length * STAY_PER_LETTER_MS));
}

async function startPreview() {
  const texts = await (await fetch("../locales/de.json")).json();
  document.documentElement.className = "backdrop";
  startShout({ ...PREVIEW_NAMES, text: texts.preview.howler, isMine: location.hash === "#mine", locale: "de", texts: texts.page.howler });
}

fromGame("rw-post:shout", startShout);

loadFonts();
if (inGame) toGame("ready");
else startPreview();
