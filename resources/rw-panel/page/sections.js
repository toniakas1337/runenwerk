// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const QUICK_TIMES = [["morning", 7], ["noon", 12], ["evening", 19], ["night", 23]];
const ANNOUNCE_MIN = 3;
const MINUTE_MS = 60000;

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function buildOption(text, run) {
  const option = build("button", "option");
  option.type = "button";
  option.append(build("i", "wick"), build("span", "", text));
  option.addEventListener("click", run);
  return option;
}

function buildOptions(options) {
  const box = build("div", "options");
  box.append(...options);
  return box;
}

function drawTravel() {
  const destinations = state.travel.map((destination, index) => ({ ...destination, index }));
  const groups = [...new Set(destinations.map((destination) => destination.group))];
  byId("travel").replaceChildren(...groups.flatMap((group) => {
    const own = destinations.filter((destination) => destination.group === group);
    return [build("h3", "page-sub", group), buildOptions(own.map((destination) => buildOption(destination.name, () => act("travel", { destination: destination.index }))))];
  }));
}

function drawRestart(restart) {
  if (!restart) return;
  const plan = restart.plan;
  const minutes = plan ? Math.ceil(plan.remaining / MINUTE_MS) : 0;
  const isMaintenance = plan?.source === "file";
  const planned = plan ? plural(isMaintenance ? "restart.maintenance" : "restart.planned", minutes, { reason: plan.reason }) : t("restart.none");
  byId("restart-state").textContent = restart.missing || planned;
  byId("restart-new").hidden = Boolean(plan || restart.missing);
  byId("restart-planned").hidden = !plan || isMaintenance;
}

function drawEnvironment(environment) {
  if (!can("environment")) return;
  byId("clock-state").textContent = environment ? t("clock.now", { hour: twoDigits(environment.hour), minute: twoDigits(environment.minute) }) : t("clock.unknown");
  byId("weather-state").textContent = environment ? t("weather.now", { weather: environment.weather }) : "";
  for (const option of byId("weather").children) option.setAttribute("aria-current", String(option.textContent === environment?.weather));
}

function askRestart() {
  const minutes = readNumber(byId("restart-minutes"));
  if (minutes === null || minutes < 1) {
    remind(t("restart.invalid"), byId("restart-minutes"));
    return;
  }
  ask({
    side: "right",
    title: plural("restart.question", minutes),
    button: t("restart.set"),
    reason: t("restart.reason"),
    reasonPreset: t("restart.preset"),
    isRisky: true,
    run: ({ reason }) => act("restart", { minutes, reason }),
  });
}

function setClock() {
  const hour = readNumber(byId("clock-hour"));
  const minute = byId("clock-minute").value.trim() === "" ? 0 : readNumber(byId("clock-minute"));
  if (hour === null || hour < 0 || hour > 23 || minute === null || minute < 0 || minute > 59) {
    remind(t("clock.invalid"));
    return;
  }
  act("time", { hour, minute });
}

function announce() {
  const text = readText(byId("announce-text"));
  if (text.length < ANNOUNCE_MIN) remind(t("announce.empty"), byId("announce-text"));
  else act("announce", { text });
}

function setUpSections() {
  byId("noclip").textContent = t(state.noclip ? "noclip.disable" : "noclip.enable");
  byId("clock-quick").replaceChildren(...QUICK_TIMES.map(([id, hour]) => buildOption(t(`clock.quick.${id}`, { hour }), () => act("time", { hour, minute: 0 }))));
  byId("weather").replaceChildren(...state.weather.map((name, index) => buildOption(name, () => act("weather", { weather: index }))));
  byId("no-environment").hidden = can("environment");
  byId("no-environment").replaceChildren(buildPageSigil(3));
  logAt = 0;
  drawTravel();
}

function onSubmit(id, run) {
  byId(id).addEventListener("submit", (event) => {
    event.preventDefault();
    run();
  });
}

byId("noclip").addEventListener("click", () => act("noclip"));
byId("heal-self").addEventListener("click", () => act("heal", { number: state.me }));
byId("restart-cancel").addEventListener("click", () => act("restart-cancel"));
byId("reset").addEventListener("click", () => act("reset"));
submitOnEnter(byId("announce-text"));
onSubmit("announce", announce);
onSubmit("restart", askRestart);
onSubmit("clock", setClock);
walkByArrows(byId("travel"), ".option");
walkByArrows(byId("clock-quick"), ".option");
walkByArrows(byId("weather"), ".option");

receivers.server = (data) => {
  byId("connected").textContent = plural("server.connected", data.connected);
  drawRestart(data.restart);
  drawEnvironment(data.environment);
};
refreshers.server = () => request("server");
finishers.announce = () => {
  byId("announce-text").value = "";
};
