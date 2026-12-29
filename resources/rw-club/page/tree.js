// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TREE_WIDTH = 1300;
const TREE_HALF = 595;
const TREE_HEIGHT = 480;
const TREE_TOP = 52;
const TREE_PITCH = 130;
const CROWN_REACH = 46;
const CROWDED_ROUNDS = 4;
const CROWDED_COLUMNS = [184, 150, 134, 127];
const ROUND_NAMES = ["final", "semifinal", "quarterfinal"];
const WANDS = "M-34 34L30 -30M34 34L-30 -30M-38 30L-30 38M38 30L30 38";
const ACTIVE = ["called", "late"];

function findEntry(evening, id) {
  return evening.entries.find((entry) => entry.id === id) ?? null;
}

function nameOf(evening, id) {
  return findEntry(evening, id)?.name ?? "";
}

function isActive({ status }) {
  return ACTIVE.includes(status);
}

function clockKey({ round: number, slot }) {
  return `${number}-${slot}`;
}

function columnsFor(rounds) {
  return rounds === CROWDED_ROUNDS ? CROWDED_COLUMNS : Array.from({ length: rounds }, () => TREE_HALF / rounds);
}

function treeSpan(rounds) {
  return Math.min(TREE_HEIGHT, TREE_PITCH * 2 ** (rounds - 1));
}

function spotOf(bout, side, rounds) {
  const columns = columnsFor(rounds);
  const isFinal = bout.round === rounds;
  const inHalf = 2 ** (rounds - bout.round);
  const index = isFinal ? 0 : bout.slot * 2 + side;
  const isRight = isFinal ? side === 1 : index >= inHalf;
  const width = columns[bout.round - 1];
  const edge = columns.slice(0, bout.round - 1).reduce((sum, column) => sum + column, 0);
  const span = treeSpan(rounds);
  const top = TREE_TOP + (TREE_HEIGHT - span) / 2;
  return { isRight, width, x: isRight ? TREE_WIDTH - edge - width : edge, y: top + ((index % inHalf) + 0.5) * (span / inHalf) };
}

function feederOf(evening, bout, side) {
  return evening.bouts.find((other) => other.round === bout.round - 1 && other.slot === bout.slot * 2 + side) ?? null;
}

function stateOf(bout, id) {
  if (isActive(bout)) return "live";
  if (bout.status !== "done" || id === null) return "";
  return bout.winner === id ? "won" : "lost";
}

function placeFighter(evening, bout, side, rounds, me) {
  const feeder = feederOf(evening, bout, side);
  const id = (side === 0 ? bout.a : bout.b) ?? feeder?.winner ?? null;
  const entry = findEntry(evening, id);
  const { isRight, width, x, y } = spotOf(bout, side, rounds);
  const isFirst = bout.round === 1 && !isRight;
  const el = build("div", ["fighter", stateOf(bout, id), isFirst && "first", bout.round === 1 && "opening", id !== null && id === me.id && "mine"].filter(Boolean).join(" "));
  if (entry) {
    el.title = t("member", { name: entry.name, house: houseName(entry.house) });
    el.append(buildHue(entry.house), build("span", "", entry.name));
  } else if (feeder && isActive(feeder)) {
    const clock = build("span", "clock");
    clock.dataset.clock = clockKey(feeder);
    el.append(clock);
  } else if (bout.status === "done" || bout.round === 1 || feeder?.status === "done") {
    el.append(build("span", "bye", t("tree.bye")));
  }
  return setVars(el, { x: x / 10, y: y / 10, w: width / 10 });
}

function pathFor(bout, side, rounds) {
  const { isRight, width, x, y } = spotOf(bout, side, rounds);
  const [start, end] = isRight ? [x + width, x] : [x, x + width];
  const state = stateOf(bout, side === 0 ? bout.a : bout.b);
  if (bout.round === rounds) return { state, d: `M${start} ${y}H${TREE_WIDTH / 2 + (isRight ? CROWN_REACH : -CROWN_REACH)}` };
  const next = spotOf({ round: bout.round + 1, slot: Math.floor(bout.slot / 2) }, bout.slot % 2, rounds);
  return { state, d: `M${start} ${y}H${end}V${next.y}` };
}

function buildPaths(sides, rounds) {
  const paths = sides.map(([bout, side]) => pathFor(bout, side, rounds));
  const isBright = ({ state }) => state === "won" || state === "live";
  const ordered = [...paths.filter((path) => !isBright(path)), ...paths.filter(isBright)];
  const comets = paths.filter(({ state }) => state === "live").map(({ d }) => shape("path", { class: "comet", d, pathLength: 1 }));
  return shape("svg", { class: "paths", viewBox: `0 0 ${TREE_WIDTH} ${TREE_TOP + TREE_HEIGHT}`, "aria-hidden": "true" }, [
    ...ordered.map(({ state, d }) => shape("path", { class: `path ${state}`.trim(), d })),
    ...comets,
  ]);
}

function roundName(number, rounds) {
  const key = ROUND_NAMES[rounds - number];
  return key ? t(`tree.${key}`) : t("tree.round", { number });
}

function buildRoundNames(rounds) {
  const top = (TREE_HEIGHT - treeSpan(rounds)) / 2;
  return Array.from({ length: rounds }, (_, index) => [0, 1].map((side) => {
    const isFinal = index === rounds - 1;
    const slot = isFinal ? 0 : side * 2 ** (rounds - index - 2);
    const { x, width } = spotOf({ round: index + 1, slot }, isFinal ? side : 0, rounds);
    const label = build("p", index === 0 && side === 0 ? "round-name first" : "round-name", roundName(index + 1, rounds));
    return setVars(label, { x: x / 10, y: top / 10, w: width / 10 });
  })).flat();
}

function buildCrown(evening, rounds) {
  const winner = findEntry(evening, evening.winner);
  const crown = build("div");
  const isLive = isActive(evening.bouts.at(-1));
  crown.id = "crown";
  if (winner?.house) {
    crown.dataset.house = winner.house;
    crown.append(buildCrest(winner.house));
  } else {
    crown.append(shape("svg", { class: isLive ? "wands live" : "wands", viewBox: "-42 -42 84 84", "aria-hidden": "true" }, [shape("path", { d: WANDS })]));
  }
  return setVars(crown, { y: spotOf({ round: rounds, slot: 0 }, 0, rounds).y / 10 });
}

function showTree(evening, me) {
  const rounds = evening.bouts.at(-1).round;
  const sides = evening.bouts.flatMap((bout) => [0, 1].map((side) => [bout, side]));
  const tree = byId("tree");
  tree.classList.toggle("crowded", rounds === CROWDED_ROUNDS);
  tree.replaceChildren(
    buildPaths(sides, rounds),
    ...buildRoundNames(rounds),
    ...sides.map(([bout, side]) => placeFighter(evening, bout, side, rounds, me)),
    buildCrown(evening, rounds),
  );
}
