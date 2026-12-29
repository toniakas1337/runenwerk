// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const VIEW_WIDTH = 1920;
const RINGS = 5;
const BLAZES = 15;
const WHEEL_SPOKES = 8;
const TREE_STEP = 64;

let rideTimer = 0;

function hills(className, seconds, base, height, waves) {
  const points = Array.from({ length: 97 }, (_, index) => {
    const x = index * 40;
    const angle = (x / VIEW_WIDTH) * FULL_TURN;
    const y = base - height * (0.5 + 0.32 * Math.sin(angle * waves) + 0.18 * Math.sin(angle * (waves * 2 + 1) + 1));
    return `${x} ${round(y)}`;
  });
  return setVars(shape("path", { class: `drift ${className}`, d: `M0 1080L${points.join("L")}L${VIEW_WIDTH * 2} 1080Z` }), { time: `${seconds}s` });
}

function trees(seconds, base) {
  const count = VIEW_WIDTH / TREE_STEP;
  const path = Array.from({ length: count * 2 }, (_, index) => {
    const seed = index % count;
    const x = index * TREE_STEP + ((seed * 37) % 41);
    const tall = 70 + ((seed * 53) % 90);
    const wide = 20 + ((seed * 29) % 16);
    return `M${x - wide} ${base}L${x} ${base - tall}L${x + wide} ${base}Z`;
  });
  return setVars(shape("path", { class: "drift trees", d: `${path.join("")}M0 ${base - 6}H${VIEW_WIDTH * 2}V1080H0Z` }), { time: `${seconds}s` });
}

function coachWheel(x, y, radius) {
  const spokes = Array.from({ length: WHEEL_SPOKES }, (_, index) => `M0 0L${polar((360 / WHEEL_SPOKES) * index, radius).join(" ")}`).join("");
  const wheel = shape("g", { class: "coach-wheel" }, [shape("circle", { class: "coach-line", r: radius }), shape("path", { class: "coach-line", d: spokes })]);
  return shape("g", { transform: `translate(${x} ${y})` }, [wheel]);
}

function buildCoach() {
  const body = shape("g", { class: "coach" }, [
    shape("path", { class: "coach-body", d: "M-118 -152H104L122 -138H-134ZM-108 -138H96L84 -40Q76 -20 50 -20H-62Q-88 -20 -96 -40Z" }),
    shape("path", { class: "coach-window", d: "M-84 -122H-32V-76H-78ZM-14 -122H34V-76H-14ZM52 -122H80L74 -76H52Z" }),
    shape("path", { class: "coach-line", d: "M84 -52H132L140 -84M-96 -44H-124M84 -44L150 -30H330M98 -112H112" }),
    shape("circle", { class: "coach-window", cx: 112, cy: -112, r: 7 }),
  ]);
  return shape("g", { transform: "translate(860 990) scale(1.25)" }, [body, coachWheel(-64, -34, 34), coachWheel(78, -28, 28)]);
}

function buildLandscape() {
  return shape("svg", { viewBox: `0 0 ${VIEW_WIDTH} 1080`, preserveAspectRatio: "xMidYMax slice", "aria-hidden": "true" }, [
    shape("circle", { class: "moon", cx: 1560, cy: 210, r: 54 }),
    hills("far-hills", 150, 850, 250, 2),
    hills("near-hills", 70, 900, 170, 3),
    trees(26, 940),
    shape("path", { class: "ground", d: `M0 978H${VIEW_WIDTH}V1080H0Z` }),
    buildCoach(),
  ]);
}

function buildInferno() {
  const rings = Array.from({ length: RINGS }, (_, k) => setVars(shape("path", { class: "hearth-ring", "stroke-width": 46, d: "M-300 300V-120Q-300 -300 0 -300Q300 -300 300 -120V300" }), { k }));
  const blazes = Array.from({ length: BLAZES }, (_, k) => {
    const x = -960 + (VIEW_WIDTH / (BLAZES - 1)) * k;
    const size = 9 + ((k * 7) % 6);
    return shape("g", { transform: `translate(${round(x)} 590) scale(${size})` }, [setVars(shape("path", { class: "blaze", d: FLAME }), { k })]);
  });
  return shape("svg", { viewBox: "-960 -540 1920 1080", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" }, [...rings, ...blazes]);
}

function tickRide(until, durationMs) {
  const left = Math.max(0, until - Date.now());
  byId("passed").style.transform = `scaleX(${1 - left / durationMs})`;
  byId("ride-time").textContent = left > 0 ? t("ride.left", { time: lasting(Math.ceil(left / 1000)) }) : t("ride.nearly");
  if (left === 0) window.clearInterval(rideTimer);
}

function startRide({ kind, from, to, durationMs }) {
  const isFloo = kind === "floo";
  byId("ride").dataset.ride = kind;
  byId("ride").classList.remove("over");
  byId("ride-from").textContent = isFloo ? t("ride.called") : t("ride.from", { place: from });
  byId("ride-to").textContent = to;
  byId("scenery").replaceChildren(isFloo ? buildInferno() : buildLandscape());
  byId("ride").hidden = false;
  window.clearInterval(rideTimer);
  if (isFloo) return;
  const until = Date.now() + durationMs;
  tickRide(until, durationMs);
  rideTimer = window.setInterval(() => tickRide(until, durationMs), 250);
}

function endRide() {
  window.clearInterval(rideTimer);
  byId("ride").classList.add("over");
}

function dropRide() {
  window.clearInterval(rideTimer);
  byId("ride").hidden = true;
  byId("scenery").replaceChildren();
}
