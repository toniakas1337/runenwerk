// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DAY_MINUTES = 1440;
const HOUR_DEGREES = 15;
const NIGHT_INNER = 71;
const NIGHT_OUTER = 79;
const LABEL_RADIUS = 61;
const LABEL_DROP = 2.5;
const LABELS = [0, 6, 12, 18];

let clockTimer = 0;

function degreesOf(minute) {
  return (minute / DAY_MINUTES) * 360;
}

function nightShape({ from, to }) {
  const start = degreesOf(from);
  const length = degreesOf((to - from + DAY_MINUTES) % DAY_MINUTES);
  const large = length > 180 ? 1 : 0;
  const [ax, ay] = polar(start, NIGHT_OUTER);
  const [bx, by] = polar(start + length, NIGHT_OUTER);
  const [cx, cy] = polar(start + length, NIGHT_INNER);
  const [dx, dy] = polar(start, NIGHT_INNER);
  return [
    `M${ax} ${ay}`,
    `A${NIGHT_OUTER} ${NIGHT_OUTER} 0 ${large} 1 ${bx} ${by}`,
    `L${cx} ${cy}`,
    `A${NIGHT_INNER} ${NIGHT_INNER} 0 ${large} 0 ${dx} ${dy}Z`,
  ].join("");
}

function hourLabel(hour) {
  const [x, y] = polar(hour * HOUR_DEGREES, LABEL_RADIUS);
  const label = shape("text", { class: "hour", x, y: y + LABEL_DROP });
  label.textContent = hour;
  return label;
}

function turnHand(hand, minute) {
  hand.setAttribute("transform", `rotate(${round(degreesOf(minute % DAY_MINUTES))})`);
}

function drawDial(hours, clock) {
  const hand = shape("g", { class: "hand" }, [shape("path", { d: glintPath(0, -75, 9) })]);
  hand.style.display = clock.minute === null ? "none" : "";
  byId("hours").replaceChildren(
    rim(100),
    shape("path", { class: "night", d: nightShape(hours) }),
    shape("path", { class: "ticks", d: tickPath(HOUR_DEGREES, NIGHT_INNER - 4, NIGHT_INNER - 1.5, NIGHT_INNER, 6) }),
    ...LABELS.map(hourLabel),
    hand,
  );
  window.clearInterval(clockTimer);
  if (clock.minute === null) return;
  const since = Date.now();
  const paint = () => turnHand(hand, clock.minute + ((Date.now() - since) / 1000) * clock.perSecond);
  paint();
  clockTimer = window.setInterval(paint, 1000);
}

function stopDial() {
  window.clearInterval(clockTimer);
}
