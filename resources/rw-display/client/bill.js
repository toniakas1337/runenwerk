// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const AMOUNT_MAX = 99;

function whole(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
}

function mostOf({ stock, max }) {
  return Math.max(1, Math.min(whole(stock) ?? AMOUNT_MAX, whole(max) ?? AMOUNT_MAX, AMOUNT_MAX));
}

function clampAmount(good, amount) {
  const wanted = Number.isFinite(amount) ? Math.round(amount) : 1;
  return Math.max(1, Math.min(mostOf(good), wanted));
}

function billFor(good, amount, { cash, balance }) {
  const total = (whole(good.price) ?? 0) * amount;
  const purse = whole(cash);
  const account = whole(balance);
  const missing = Math.max(0, total - Math.max(purse ?? 0, account ?? 0));
  if (good.reason) return { state: "blocked", total, missing: 0, from: "" };
  if (good.stock === 0) return { state: "soldOut", total, missing: 0, from: "" };
  if (!total || purse === null || good.takesLess) return { state: "ready", total, missing: 0, from: "" };
  if (total <= purse) return { state: "ready", total, missing: 0, from: "pouch" };
  if (account !== null && total <= account) return { state: "ready", total, missing: 0, from: "account" };
  return { state: "short", total, missing, from: "" };
}

module.exports = { mostOf, clampAmount, billFor };
