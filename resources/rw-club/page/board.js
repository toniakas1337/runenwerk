// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BEAM_LEAST = 14;
const DUEL_WIDTH = 595;
const DUEL_MIDDLE = 22;
const DUEL_STEP = 9;
const DUEL_EDGE = 16;

let chosen = null;

function seasonName({ kind, number }) {
  if (number === 0) return t(`season.${kind}Before`);
  return t(`season.${kind}`, { number });
}

function formatDay(time) {
  return new Intl.DateTimeFormat(textCode, { day: "numeric", month: "long", year: "numeric" }).format(new Date(time));
}

function formatNumber(number) {
  return number.toLocaleString(textCode);
}

function houseName(house) {
  return house ? t(`houses.${house}`) : t("board.noHouse");
}

function buildHue(house) {
  const hue = build("i", "hue");
  if (house) hue.dataset.house = house;
  return hue;
}

function showSeason({ season, seasons }) {
  const index = seasons.indexOf(season.id);
  const span = t(season.isCurrent ? "season.until" : "season.ended", { date: formatDay(season.end) });
  byId("season-span").textContent = t("season.line", { name: seasonName(season), span });
  byId("older").disabled = index < 0 || index >= seasons.length - 1;
  byId("newer").disabled = index <= 0;
  byId("older").hidden = seasons.length < 2;
  byId("newer").hidden = seasons.length < 2;
}

function buildPlace(row, key, name, view) {
  const button = build("button", "entry place");
  const who = build("span", "who");
  button.type = "button";
  button.dataset.key = key;
  button.setAttribute("aria-current", String(chosen === row.id));
  who.append(buildHue(row.house), build("span", "entry-name", name));
  button.append(
    build("span", "number", row.place ? String(row.place) : "–"),
    who,
    build("span", "of-house", houseName(row.house)),
    build("span", "number rating", formatNumber(row.rating)),
    build("span", "number", String(row.duels)),
  );
  button.addEventListener("click", () => {
    chosen = row.id;
    showPlaces(view);
    showDuellist(view);
  });
  return button;
}

function ownRow({ own, me }) {
  return { ...own, id: me.id, name: me.name, house: me.house };
}

function showPlaces(view, isFresh) {
  const { board, me, rules } = view;
  const box = byId("places");
  const rows = board.rows.map((row) => {
    const place = buildPlace(row, `place-${row.id}`, row.name || t("unknown"), view);
    place.classList.toggle("mine", row.id === me.id);
    return place;
  });
  refill(box, rows.length ? rows : [build("p", "page-empty", plural("board.empty", rules.minDuels))]);
  if (isFresh) box.scrollTop = 0;
  refill(byId("own"), [buildPlace(ownRow(view), "own", t("board.you"), view)]);
}

function strandPath(from, to, phase) {
  const steps = Math.max(1, Math.round((to - from) / DUEL_STEP));
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const x = from + ((to - from) * index) / steps;
    const isEnd = index === 0 || index === steps;
    return `${round(x)} ${round(DUEL_MIDDLE + (isEnd ? 0 : Math.sin(index * 1.9 + phase) * 4.5))}`;
  });
  return `M${points.join("L")}`;
}

function buildDuelBeam({ wins, losses, draws }) {
  const share = (wins + draws / 2) / (wins + losses + draws);
  const x = round(DUEL_EDGE + share * (DUEL_WIDTH - DUEL_EDGE * 2));
  const box = build("div", "duel-beam");
  const words = build("p", "duel-words");
  words.append(build("span", "wins", plural("board.wins", wins)), build("span", "", draws ? plural("board.draws", draws) : ""), build("span", "losses", plural("board.losses", losses)));
  box.append(shape("svg", { viewBox: `0 0 ${DUEL_WIDTH} ${DUEL_MIDDLE * 2}`, "aria-hidden": "true" }, [
    shape("path", { class: "strand wins", d: strandPath(0, x, 0) }),
    shape("path", { class: "strand wins thin", d: strandPath(0, x, 2.4) }),
    shape("path", { class: "strand losses", d: strandPath(x, DUEL_WIDTH, 0) }),
    shape("path", { class: "strand losses thin", d: strandPath(x, DUEL_WIDTH, 2.4) }),
    shape("path", { class: "glint", d: glintPath(x, DUEL_MIDDLE, 18) }),
  ]), words);
  return box;
}

function gapText(points) {
  if (points === 0) return t("board.level");
  return plural(points > 0 ? "board.above" : "board.below", Math.abs(points));
}

function duellistLines(row, { board, own, me }) {
  const lines = [buildSlimLine(t("board.rating"), formatNumber(row.rating)), buildSlimLine(t("board.duelsShort"), String(row.duels))];
  if (row.id !== me.id) return [...lines, buildSlimLine(t("board.gap"), gapText(row.rating - own.rating))];
  const next = board.rows.filter(({ place }) => row.place && place < row.place).at(-1);
  return next ? [...lines, buildSlimLine(t("board.toPlace", { place: next.place }), plural("board.points", next.rating - row.rating))] : lines;
}

function duellistNotes(row, { own, me, rules, season }) {
  if (row.id !== me.id) return [];
  const missing = season.isCurrent && own.missing > 0 ? [build("p", "", plural("board.missing", own.missing))] : [];
  return [...missing, build("p", "remark", t("board.rule", { count: rules.pairPerDay }))];
}

function showDuellist(view) {
  const found = view.board.rows.find(({ id }) => id === chosen && id !== view.me.id);
  const row = found ?? ownRow(view);
  const list = build("ol", "duellist-lines");
  const place = row.place ? t("board.ownPlace", { place: row.place }) : t("board.noPlace");
  list.append(...duellistLines(row, view));
  writePageHead(byId("duellist-head"), row.name || t("unknown"), t("board.standing", { house: houseName(row.house), place }));
  refill(byId("duellist"), [row.duels ? buildDuelBeam(row) : build("p", "page-empty", t("board.noDuels")), list, ...duellistNotes(row, view)]);
}

function buildHouse({ house, rating, members }, reach) {
  const line = build("li", "house");
  line.dataset.house = house;
  line.append(
    buildCrest(house),
    build("span", "entry-name", t(`houses.${house}`)),
    build("span", "members", plural("board.members", members)),
    build("span", "number rating", formatNumber(rating)),
    setVars(build("i", "beam"), { reach }),
  );
  return line;
}

function showHouses({ board, rules }) {
  const ratings = board.houses.map(({ rating }) => rating);
  const least = Math.min(...ratings);
  const span = Math.max(...ratings) - least;
  const reachOf = (rating) => (span ? BEAM_LEAST + ((rating - least) / span) * (98 - BEAM_LEAST) : 55);
  byId("houses").replaceChildren(...board.houses.map((row) => buildHouse(row, round(reachOf(row.rating)))));
  byId("houses-hint").textContent = t("board.housesHint", { count: rules.bestOfHouse, start: formatNumber(rules.start) });
}

function showBoard(view, isFresh) {
  const isKnown = view.board.rows.some(({ id }) => id === chosen);
  if (isFresh || !isKnown) chosen = view.me.id;
  showSeason(view);
  showPlaces(view, isFresh);
  showDuellist(view);
  showHouses(view);
}
