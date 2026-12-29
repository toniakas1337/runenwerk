// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RANKS = ["I", "II", "III", "IV"];

let cup = [];
let chosenHouse = "";
let cupSnapshot = "";

function chooseHouse(house) {
  chosenHouse = house;
  drawCup();
  byId("points-amount").focus({ preventScroll: true });
}

function buildCupHouse(row, highest) {
  const rank = cup.filter((other) => other.points > row.points).length;
  const button = buildEntry({
    id: `cup-${row.house}`,
    name: houseName(row.house),
    strong: row.points.toLocaleString(textCode),
    isCurrent: row.house === chosenHouse,
  }, () => chooseHouse(row.house));
  button.classList.add("cup-house");
  button.dataset.house = row.house;
  button.disabled = !can("housepoints");
  button.querySelector(".entry-words").append(setVars(build("i", "gauge"), { share: round(Math.max(0, row.points) / highest) }));
  button.prepend(build("em", "", RANKS[rank]), buildCrest(row.house));
  return button;
}

function drawAward() {
  const row = cup.find((entry) => entry.house === chosenHouse);
  const isAwarding = Boolean(row) && can("housepoints");
  byId("award").hidden = !isAwarding;
  byId("cup-idle").hidden = isAwarding;
  if (isAwarding) {
    byId("award-title").textContent = t("points.title", { house: houseName(chosenHouse) });
    byId("award-standing").textContent = plural("points.standing", row.points);
  } else {
    byId("cup-idle").replaceChildren(...buildIdlePage(9, t(can("housepoints") ? "points.choose" : "points.viewOnly")));
  }
}

function drawCup() {
  const highest = Math.max(1, ...cup.map((row) => row.points));
  const ranking = [...cup].sort((a, b) => b.points - a.points);
  refill(byId("houses"), ranking.map((row) => buildCupHouse(row, highest)));
  drawAward();
}

function awardPoints(sign) {
  const amount = readNumber(byId("points-amount"));
  const reason = readText(byId("points-reason"));
  if (amount === null || amount < 1 || amount > state.limits.points) remind(t("points.range", { max: state.limits.points }), byId("points-amount"));
  else if (reason.length < REASON_MIN) remind(t("reason.short", { min: REASON_MIN }), byId("points-reason"));
  else act("points", { house: chosenHouse, amount: sign * amount, reason });
}

byId("points-deduct").addEventListener("click", () => awardPoints(-1));
onSubmit("award", () => awardPoints(1));
walkByArrows(byId("houses"), ".entry");

receivers.cup = (data) => {
  const snapshot = JSON.stringify(data.standings);
  if (snapshot === cupSnapshot) return;
  cupSnapshot = snapshot;
  cup = data.standings;
  drawCup();
};
entrances.cup = drawCup;
refreshers.cup = () => request("cup");
finishers.points = () => {
  byId("points-amount").value = "";
  byId("points-reason").value = "";
};
