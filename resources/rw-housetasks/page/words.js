// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function houseName(house) {
  return house ? t(`houses.${house}`) : t("noHouse");
}

function formatNumber(number) {
  return number.toLocaleString(textCode);
}

function formatMoment(time, zone) {
  return new Intl.DateTimeFormat(textCode, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: zone }).format(time);
}

function formatDay(time, zone) {
  return new Intl.DateTimeFormat(textCode, { day: "numeric", month: "long", timeZone: zone }).format(time);
}

function formatSpan({ startsAt, endsAt }, zone) {
  return t("past.span", { from: formatDay(startsAt, zone), to: formatDay(endsAt, zone) });
}

function amountOf(done, goal) {
  return t("amount", { done: formatNumber(done), goal: formatNumber(goal) });
}

function unitOf({ deed }) {
  return t(`units.${deed}`);
}

function stageOf(glow) {
  if (glow >= 1) return t("stages.done");
  if (glow >= 0.7) return t("stages.near");
  if (glow >= 0.4) return t("stages.half");
  return t(glow > 0 ? "stages.begun" : "stages.none");
}
