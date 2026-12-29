// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RESULT_COLUMNS = [
  { text: "past.house", kind: "name" },
  { text: "past.done", kind: "number", width: "12rem" },
  { text: "past.points", kind: "strong", width: "8rem" },
];

const resultTally = buildTally(RESULT_COLUMNS);
let chosenPast = null;

function bestOf({ houses }) {
  return houses.filter(({ isBest }) => isBest).map(({ house }) => houseName(house)).join(", ");
}

function buildPastEntry(week, view) {
  const best = bestOf(week);
  const entry = {
    id: `past-${week.id}`,
    lead: formatSpan(week, view.rules.timeZone),
    name: week.task.title,
    remark: best ? t("past.best", { houses: best }) : t("past.noBest"),
    isCurrent: week.id === chosenPast,
  };
  return buildEntry(entry, () => {
    chosenPast = week.id;
    showPast(view);
  });
}

function buildResultName({ house, goal, done, isBest }) {
  const words = build("span", "result-house");
  const isReached = done >= goal;
  const note = [isReached ? t("past.reached") : "", isBest ? t("past.furthest") : ""].filter(Boolean).join(", ");
  words.append(buildHouseMark(house), build("span", "", houseName(house)));
  if (note) words.append(build("span", "remark", note));
  return words;
}

function buildPastSky(week) {
  const winner = week.houses.find(({ isBest }) => isBest) ?? week.houses.reduce((best, row) => (row.done * best.goal > best.done * row.goal ? row : best));
  return lightFigure(buildFigure(winner.house), winner.done / winner.goal);
}

function showPastResult(week, { me, rules }) {
  writePageHead(byId("past-head"), week.task.title, formatSpan(week, rules.timeZone), t("past.unit", { unit: unitOf(week.task) }));
  const sky = byId("past-sky");
  if (sky.dataset.week !== String(week.id)) sky.replaceChildren(buildPastSky(week));
  sky.dataset.week = week.id;
  resultTally.fill(
    week.houses.map((row) => ({ cells: [buildResultName(row), amountOf(row.done, row.goal), row.points ? `+${row.points}` : "–"], isMarked: row.house === me.house })),
    "",
  );
  byId("past-share").textContent = week.share ? t("past.share", { amount: formatNumber(week.share) }) : t("past.noShare");
}

function showPast(view) {
  const { past } = view;
  if (!past.some(({ id }) => id === chosenPast)) chosenPast = past[0]?.id ?? null;
  const week = past.find(({ id }) => id === chosenPast);
  refill(byId("past-list"), past.length ? past.map((entry) => buildPastEntry(entry, view)) : [build("p", "page-empty", t("past.none"))]);
  byId("past-page").hidden = !week;
  byId("past-blank").hidden = Boolean(week);
  if (week) showPastResult(week, view);
}

byId("past-tally").append(resultTally.el);
walkByArrows(byId("past-list"), ".entry");
