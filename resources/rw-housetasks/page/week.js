// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HELPER_COLUMNS = [{ kind: "name" }, { kind: "number", width: "8rem" }];

const helperTally = buildTally(HELPER_COLUMNS);
const figures = new Map();
let shownWeek = null;

function figureFor(place, house) {
  const key = `${place}:${house}`;
  if (!figures.has(key)) figures.set(key, buildFigure(house));
  return figures.get(key);
}

function forgetFigures() {
  figures.clear();
  shownWeek = null;
}

function rewardText({ goal, best }) {
  return [goal ? plural("week.goalPoints", goal) : "", best ? plural("week.bestPoints", best) : ""].filter(Boolean).join(" ");
}

function buildOwnSky({ own, task }) {
  const count = build("p", "sky-count");
  count.append(build("strong", "", amountOf(own.done, own.goal)), build("span", "", unitOf(task)));
  return [lightFigure(figureFor("own", own.house), own.done / own.goal), count];
}

function buildSmallSky({ house, glow }) {
  const box = build("li", "small-sky");
  box.dataset.house = house;
  box.append(lightFigure(figureFor("small", house), glow), build("span", "entry-name", houseName(house)), build("span", "remark", stageOf(glow)));
  return box;
}

function showShare({ own, task }) {
  const box = byId("share");
  if (own.isExempt) {
    box.replaceChildren(build("p", "", t("week.exempt")));
    return;
  }
  const lines = build("ul");
  lines.append(
    buildSlimLine(t("week.today"), amountOf(own.today, own.perDay), own.today >= own.perDay),
    buildSlimLine(t("week.whole"), amountOf(own.total, own.perWeek), own.total >= own.perWeek),
  );
  box.replaceChildren(lines, build("p", "remark", t(`rules.${task.deed}`)));
}

function showHelpers({ own }, me) {
  helperTally.fill(
    own.helpers.map(({ id, name, amount }) => ({ cells: [name || t("unknown"), formatNumber(amount)], isMarked: id === me.id })),
    t("week.nobody"),
  );
}

function showOwnWeek(week, me) {
  byId("sky").dataset.house = week.own.house;
  byId("sky").replaceChildren(...buildOwnSky(week));
  showShare(week);
  showHelpers(week, me);
  byId("others").replaceChildren(...week.houses.filter(({ house }) => house !== week.own.house).map(buildSmallSky));
}

function showWeek({ week, me, rules }) {
  const own = week?.own ?? null;
  byId("no-week").hidden = Boolean(own);
  byId("sky").hidden = !own;
  byId("member-side").hidden = !own;
  byId("guest-side").hidden = !week || Boolean(own);
  byId("week-foot").hidden = !week;
  if (!week) {
    writePageHead(byId("week-head"), t("week.noneTitle"), t("week.none"));
    return;
  }
  writePageHead(byId("week-head"), week.task.title, week.task.text);
  byId("week-end").textContent = week.isOver ? t("week.over") : t("week.until", { time: formatMoment(week.endsAt, rules.timeZone) });
  byId("week-reward").textContent = rewardText(rules);
  if (own) {
    showOwnWeek(week, me);
    return;
  }
  byId("guest-note").textContent = t("week.guest");
  byId("all-houses").replaceChildren(...week.houses.map(buildSmallSky));
}

function celebrateWeek({ week }) {
  const isWhole = Boolean(week?.own) && week.own.done >= week.own.goal;
  const wasOpen = shownWeek !== null && shownWeek.id === week?.id && !shownWeek.isWhole;
  shownWeek = week ? { id: week.id, isWhole } : null;
  if (wasOpen && isWhole && !byId("sky").closest(".spread").hidden) sparkBurst(...centerOf(byId("sky")), { count: 70, force: 2.6 });
}

byId("helpers").append(helperTally.el);
