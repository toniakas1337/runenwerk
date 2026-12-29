// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DOOR_METRES = 5;

function describeWay({ entrance, isInside }) {
  if (isInside) return t("room.inside");
  if (!entrance) return "";
  return entrance.metres === null ? t("room.farAway") : t("room.metres", { metres: entrance.metres.toLocaleString(textCode) });
}

function isAtDoor(entrance) {
  return entrance !== null && entrance.metres !== null && entrance.metres <= DOOR_METRES;
}

function showEntranceForm({ entrance, rights, isInside }) {
  const days = entrance?.movableIn ?? 0;
  const canMove = days === 0 && !isInside;
  showIf("entrance-form", rights.entrance);
  byId("entrance-sub").textContent = t(entrance ? "room.move" : "room.hide");
  byId("entrance-explain").textContent = days > 0 ? plural("room.movableIn", days) : t("room.hideHint");
  byId("hide-here").textContent = t(entrance ? "room.moveDo" : "room.hideDo");
  showIf("hide-here", canMove);
  showIf("change-hint", entrance !== null);
  const field = byId("hint-text");
  field.maxLength = limits.hint[1];
  if (document.activeElement !== field) field.value = entrance?.hint ?? "";
}

function showPassword({ password, rights }) {
  const field = byId("password-text");
  put("password-shown", password ? t("room.passwordIs", { password }) : t("room.passwordNone"));
  showIf("password-form", rights.password);
  field.maxLength = limits.password[1];
  if (document.activeElement !== field) field.value = password;
}

function showRoom({ society, lightings }) {
  const { entrance, isInside } = society;
  put("entrance-remark", describeWay(society));
  byId("entrance-hint").textContent = entrance ? entrance.hint || t("room.noHint") : t(society.rights.entrance ? "room.noneLeader" : "room.none");
  put("walk-through", isInside ? t("room.exit") : isAtDoor(entrance) ? t("room.enter") : "");
  showEntranceForm(society);
  showPassword(society);
  buildChoice("lighting-list", lightings.map((id) => ({ id, name: t(`room.lightings.${id}`) })), society.lighting, !society.rights.light, (lighting) => orderOwn("lighting", { lighting }));
}

function sendHint(action) {
  const hint = readText(byId("hint-text"), "hint");
  if (hint !== null) orderOwn(action, { hint });
}

byId("walk-through").addEventListener("click", () => orderOwn(current.society.isInside ? "exit" : "enter"));
byId("change-hint").addEventListener("click", () => sendHint("describe"));
byId("entrance-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (byId("hide-here").hidden) sendHint("describe");
  else sendHint("place");
});
byId("password-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = byId("password-text");
  const password = tidyText(input.value) ? readText(input, "password") : "";
  if (password !== null) orderOwn("password", { password });
});
