// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const MINUTES_PER_DAY = 1440;
const MINUTE_MS = 60000;
const DAY_MS = 86400000;
const DAYS_PER_WEEK = 7;
const GRADUATED = 8;
const PLAIN_STAR = "M50 14L58 50L88 60L58 70L50 106L42 70L12 60L42 50Z";

let live = {};
let scene = {};
let sceneAt = 0;

function write(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function readClock() {
  const { time } = scene;
  if (live.hasPlace === false || !Number.isFinite(time?.hour) || !Number.isFinite(time.minute)) return "";
  const seconds = ((time.age || 0) + Date.now() - sceneAt) / 1000;
  const minutes = Math.floor(time.hour * 60 + time.minute + seconds * (Number(time.scale) || 0)) % MINUTES_PER_DAY;
  return `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
}

function readPlace() {
  return live.hasPlace === false ? "" : String(scene.place || "");
}

function describeDate(place, time) {
  if (!time) return place;
  return place ? t("dateline", { place, time }) : t("timeOnly", { time });
}

function describeAddress({ houseName, year }) {
  const house = houseName ? t("address.house", { house: houseName }) : "";
  if (!year) return house;
  return [house, year >= GRADUATED ? t("address.graduated") : t("address.year", { year })].filter(Boolean).join(", ");
}

function midnight(time) {
  return new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();
}

function describeTime(time) {
  const minute = time.getMinutes();
  return t(minute ? "lesson.clock" : "lesson.fullHour", { hour: time.getHours(), minute: twoDigits(minute) });
}

function describeLesson(lesson) {
  if (!lesson?.subject || !Number.isFinite(lesson.at)) return "";
  const { subject } = lesson;
  const start = new Date(lesson.at);
  if (lesson.at <= Date.now()) return t("lesson.now", { subject });
  const days = Math.round((midnight(start) - midnight(new Date())) / DAY_MS);
  const time = describeTime(start);
  if (days < 2) return t(days ? "lesson.tomorrow" : "lesson.today", { time, subject });
  if (days < DAYS_PER_WEEK) return t("lesson.weekday", { day: start.toLocaleDateString(textCode, { weekday: "long" }), time, subject });
  return t("lesson.date", { day: start.toLocaleDateString(textCode, { day: "numeric", month: "long" }), time, subject });
}

function describeRestart() {
  if (live.hasRestart === false || !Number.isFinite(scene.restart)) return "";
  const minutes = Math.ceil((scene.restart - (Date.now() - sceneAt)) / MINUTE_MS);
  return minutes > 0 ? plural("restart", minutes) : t("restart.soon");
}

function count(key, amount) {
  return Number.isFinite(amount) ? plural(key, amount) : "";
}

function shrink(el, size, smallest) {
  const slack = rem();
  let now = size;
  el.style.fontSize = `${now}rem`;
  while (now > smallest && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + slack)) {
    now -= 0.2;
    el.style.fontSize = `${now}rem`;
  }
}

function drawStamp(house) {
  const plain = svg("svg", { class: "plain", viewBox: "0 0 100 120" }, [svg("path", { class: "tint", d: PLAIN_STAR, style: "fill: var(--rw-letter-star)" })]);
  byId("stamp").replaceChildren(house ? buildCrest(house) : plain);
}

function drawClock() {
  const place = readPlace();
  const time = readClock();
  write("dateline", describeDate(place, time));
  write("whereabouts", place);
  byId("postmark").querySelector("text").textContent = time;
  write("restart", describeRestart());
  fitSlip();
}

function fitSlip() {
  const lines = [...byId("slip").children].filter((line) => !line.hidden);
  byId("slip").hidden = !lines.length;
  byId("slip").classList.toggle("full", lines.length > 2);
}

function drawPerson() {
  const name = String(live.name || "").trim();
  byId("pause").dataset.house = live.house || "";
  byId("greeting").textContent = name ? t("greeting", { name: name.split(/\s+/)[0] }) : t("greetingPlain");
  write("full-name", name);
  write("address", describeAddress(live));
  write("online", count("online", live.online));
  write("lesson", describeLesson(live.lesson));
  write("purse", count("purse", live.purse));
  drawStamp(live.house);
  shrink(byId("greeting"), 6, 2.6);
  shrink(byId("full-name"), 5.6, 3);
}

function takeLive(next) {
  live = next ?? {};
  drawPerson();
  drawClock();
}

function takeScene(next) {
  scene = next ?? {};
  sceneAt = Date.now();
  drawClock();
}
