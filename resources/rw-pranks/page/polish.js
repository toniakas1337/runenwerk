// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const CUP_SIZE = 520;
const CLOTH = 46;
const GRID = 26;
const SHINE_SHARE = 0.94;
const CUP_SHAPE = "M150 84H370C370 214 342 286 288 306V372C288 392 344 398 344 432H176C176 398 232 392 232 372V306C178 286 150 214 150 84Z";
const CUP_HANDLES = "M152 118C70 104 74 238 190 252M368 118C450 104 446 238 330 252";

const cupCanvas = byId("cup");
const cupInk = cupCanvas.getContext("2d");
const tarnish = document.createElement("canvas");
tarnish.width = CUP_SIZE;
tarnish.height = CUP_SIZE;
const tarnishInk = tarnish.getContext("2d");
const cupBody = new Path2D(CUP_SHAPE);
const cupHandles = new Path2D(CUP_HANDLES);

let work = null;

function silver(ink, from, to) {
  const shine = ink.createLinearGradient(140, 0, 380, 0);
  shine.addColorStop(0, from);
  shine.addColorStop(0.35, to);
  shine.addColorStop(0.6, from);
  shine.addColorStop(1, to);
  return shine;
}

function drawSilver(ink, from, to) {
  const paint = silver(ink, from, to);
  ink.lineWidth = 20;
  ink.lineCap = "round";
  ink.strokeStyle = paint;
  ink.stroke(cupHandles);
  ink.fillStyle = paint;
  ink.fill(cupBody);
}

function drawTarnish() {
  tarnishInk.globalCompositeOperation = "source-over";
  tarnishInk.clearRect(0, 0, CUP_SIZE, CUP_SIZE);
  drawSilver(tarnishInk, "#3b3a2f", "#575441");
  tarnishInk.globalCompositeOperation = "source-atop";
  for (let n = 0; n < 90; n += 1) {
    tarnishInk.fillStyle = n % 2 ? "rgb(28 30 22 / .35)" : "rgb(110 98 62 / .28)";
    tarnishInk.beginPath();
    tarnishInk.arc((n * 137) % CUP_SIZE, (n * 211) % CUP_SIZE, 8 + ((n * 7) % 22), 0, Math.PI * 2);
    tarnishInk.fill();
  }
  tarnishInk.globalCompositeOperation = "destination-out";
}

function paintCup() {
  cupInk.clearRect(0, 0, CUP_SIZE, CUP_SIZE);
  drawSilver(cupInk, "#aeb9c6", "#ffffff");
  cupInk.drawImage(tarnish, 0, 0);
}

function dirtyCells() {
  const cells = new Set();
  for (let x = GRID / 2; x < CUP_SIZE; x += GRID) {
    for (let y = GRID / 2; y < CUP_SIZE; y += GRID) if (cupInk.isPointInPath(cupBody, x, y)) cells.add(`${x}:${y}`);
  }
  return cells;
}

function startCup(seconds) {
  const cells = dirtyCells();
  work = { cells, total: cells.size, readyAt: Date.now() + seconds * 1000, last: null, isDone: false };
  cupCanvas.classList.remove("shining");
  drawTarnish();
  paintCup();
}

function stopCup() {
  window.clearTimeout(work?.timer);
  work = null;
}

function finishCup() {
  work.isDone = true;
  tarnishInk.fillRect(0, 0, CUP_SIZE, CUP_SIZE);
  paintCup();
  cupCanvas.classList.add("shining");
  sparkBurst(...centerOf(cupCanvas), { count: 40, force: 1.6 });
  work.timer = window.setTimeout(() => dispatch({ action: "polish" }), Math.max(0, work.readyAt - Date.now()));
}

function wipe(x, y) {
  const [fromX, fromY] = work.last ?? [x, y];
  tarnishInk.lineWidth = CLOTH * 2;
  tarnishInk.lineCap = "round";
  tarnishInk.beginPath();
  tarnishInk.moveTo(fromX, fromY);
  tarnishInk.lineTo(x + 0.1, y);
  tarnishInk.stroke();
  const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / GRID));
  for (let n = 0; n <= steps; n += 1) cleanAt(fromX + ((x - fromX) * n) / steps, fromY + ((y - fromY) * n) / steps);
  work.last = [x, y];
  paintCup();
}

function cleanAt(x, y) {
  for (const cell of work.cells) {
    const [cellX, cellY] = cell.split(":").map(Number);
    if (Math.hypot(cellX - x, cellY - y) <= CLOTH) work.cells.delete(cell);
  }
}

function rub(event) {
  if (!work || work.isDone) return;
  if (!event.buttons) {
    work.last = null;
    return;
  }
  const box = cupCanvas.getBoundingClientRect();
  wipe(((event.clientX - box.left) / box.width) * CUP_SIZE, ((event.clientY - box.top) / box.height) * CUP_SIZE);
  sparkTrail(event.clientX, event.clientY);
  if (work.cells.size <= work.total * (1 - SHINE_SHARE)) finishCup();
}

cupCanvas.addEventListener("pointerdown", rub);
cupCanvas.addEventListener("pointermove", rub);
