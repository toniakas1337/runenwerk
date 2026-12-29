// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const book = byId("book");
const queued = new Map();
let inFlight = null;

function order(data, key = "") {
  if (inFlight) {
    if (key) queued.set(key, data);
    return;
  }
  inFlight = { key, data };
  if (!key) setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function takeNext() {
  inFlight = null;
  setBookBusy(book, false);
  const [next] = queued;
  if (!next) return;
  queued.delete(next[0]);
  order(next[1], next[0]);
}

function dropOrders() {
  inFlight = null;
  queued.clear();
  setBookBusy(book, false);
}

function dropWishes() {
  queued.clear();
  if (inFlight) inFlight = { ...inFlight, key: "" };
}

function wished(key) {
  return (queued.get(key) ?? (inFlight?.key === key ? inFlight.data : null))?.amount;
}
