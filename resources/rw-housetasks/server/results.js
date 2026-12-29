// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { rewards } = require("./config.js");

function isAhead(a, b) {
  return a.done * b.goal > b.done * a.goal;
}

function isLeading(row, rows) {
  return row.done > 0 && row.done >= row.goal * rewards.bestFrom && !rows.some((other) => isAhead(other, row));
}

function settle(rows) {
  return rows.map((row) => {
    const isBest = isLeading(row, rows);
    return { ...row, isBest, points: (row.done >= row.goal ? rewards.goal : 0) + (isBest ? rewards.best : 0) };
  });
}

module.exports = { settle };
