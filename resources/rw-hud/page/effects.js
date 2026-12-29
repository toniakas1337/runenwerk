// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const COUNT_MS = 900;
const WRITE_STEP_MS = 26;
const WRITE_MS = 460;
const FLASH_MS = 900;
const CHANGE_MS = 2400;

const replays = new Map();
const counters = new Map();

function replay(el, className, duration) {
  clearTimeout(replays.get(el));
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  replays.set(el, setTimeout(() => el.classList.remove(className), duration));
}

function putText(id, text) {
  const el = byId(id);
  if (el.textContent !== text) el.textContent = text;
}

function formatNumber(number) {
  return Number(number || 0).toLocaleString(textCode);
}

function countBetween(el, from, to) {
  const [low, high] = from < to ? [from, to] : [to, from];
  const showValue = (value) => {
    el.textContent = formatNumber(Math.min(high, Math.max(low, Math.round(value))));
  };
  counters.get(el)?.();
  counters.set(el, glide(from, to, COUNT_MS, showValue));
}

function writeLine(line, text) {
  const duration = text.length * WRITE_STEP_MS + WRITE_MS;
  const letters = [...text].map((character, position) => {
    const letter = build("span", "", character);
    letter.style.animationDelay = `${position * WRITE_STEP_MS}ms`;
    return letter;
  });
  line.replaceChildren(...letters);
  line.style.setProperty("--duration", `${duration}ms`);
  replay(line, "writing", duration);
}

function showChange(kind, difference) {
  const el = byId(`change-${kind}`);
  el.textContent = `${difference > 0 ? "+" : "−"}${formatNumber(Math.abs(difference))}`;
  el.classList.toggle("more", difference > 0);
  el.classList.toggle("less", difference < 0);
  replay(el, "rising", CHANGE_MS);
  replay(byId(`star-${kind}`), "flashing", FLASH_MS);
  replay(byId(`spray-${kind}`), "spraying", FLASH_MS);
}

function fillEntry(id, key) {
  const [lead, tail] = t(key).split("{amount}");
  byId(id).replaceChildren(lead, byId(`${id}-amount`), tail ?? "");
}
