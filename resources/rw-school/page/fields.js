// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PICKER_ROOM_REM = 29;

function buildAction(text, run, isLarge) {
  const button = build("button", isLarge ? "button" : "button quiet", text);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

function buildRisky(text, question, run) {
  const button = buildAction(text, () => askOnSlip(book, { yes: text, no: t("common.keep"), ...question }, run));
  button.classList.add("risky");
  return button;
}

function buildPick(text, run) {
  const button = build("button", "pick", text);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

function readNumber(field) {
  const number = Number(field.value);
  return field.value.trim() !== "" && Number.isInteger(number) ? number : null;
}

function readText(field) {
  return field.value.replace(/\s+/g, " ").trim();
}

function findChoice(options, value) {
  return options.find(([own]) => String(own) === String(value));
}

function buildChoiceRow(onChoice) {
  const part = build("div", "choice-row");
  let options = [];
  let value = null;

  function set(next) {
    value = next;
    for (const button of part.children) button.setAttribute("aria-pressed", String(button.dataset.value === String(next)));
  }

  function fill(fresh) {
    options = fresh;
    part.replaceChildren(...fresh.map(([own, text]) => {
      const button = buildAction(text, () => {
        set(own);
        onChoice(own);
      });
      button.dataset.value = own;
      return button;
    }));
    set(findChoice(options, value) ? value : options[0]?.[0] ?? null);
  }

  part.setAttribute("role", "group");
  return { part, fill, set, read: () => value };
}

function opensUpwards(head) {
  const area = head.closest(".page-scroll");
  if (!area) return false;
  const room = area.getBoundingClientRect();
  const place = head.getBoundingClientRect();
  return room.bottom - place.bottom < PICKER_ROOM_REM * unit() * 10 && place.top - room.top > room.bottom - place.bottom;
}

function buildPicker(onChoice) {
  const part = build("div", "picker");
  const head = build("button", "picker-head");
  const label = build("span");
  const list = build("div", "picks scroll");
  let options = [];
  let value = null;

  function unfold(isUnfolded) {
    if (isUnfolded) part.classList.toggle("upwards", opensUpwards(head));
    list.hidden = !isUnfolded;
    head.setAttribute("aria-expanded", String(isUnfolded));
    if (isUnfolded) list.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }

  function set(next) {
    value = next;
    label.textContent = findChoice(options, next)?.[1] ?? "";
    for (const button of list.children) button.setAttribute("aria-current", String(button.dataset.value === String(next)));
  }

  function fill(fresh) {
    options = fresh;
    list.replaceChildren(...fresh.map(([own, text]) => {
      const button = buildPick(text, () => {
        set(own);
        unfold(false);
        head.focus();
        onChoice(own);
      });
      button.dataset.value = own;
      return button;
    }));
    head.disabled = fresh.length < 2;
    set(findChoice(options, value) ? value : options[0]?.[0] ?? null);
  }

  head.type = "button";
  head.append(label, build("i", "chevron"));
  head.addEventListener("click", () => {
    const isUnfolding = list.hidden;
    closePickers();
    unfold(isUnfolding);
  });
  part.addEventListener("close-picker", () => unfold(false));
  part.append(head, list);
  walkByArrows(part, ".picker-head, .pick");
  unfold(false);
  return { part, fill, set, read: () => value };
}

function closePickers() {
  const unfolded = [...document.querySelectorAll('.picker-head[aria-expanded="true"]')];
  for (const head of unfolded) head.parentElement.dispatchEvent(new CustomEvent("close-picker"));
  return unfolded.length > 0;
}
