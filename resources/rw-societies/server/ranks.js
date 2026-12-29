// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { ranks } = require("./config.js");
const { refuse } = require("./base.js");

const NOVICE = 1;
const MEMBER = 2;
const ELDER = 3;
const LEADER = 4;

function may(member, right) {
  return member.rank >= ranks[right];
}

function demand(member, right) {
  if (!may(member, right)) refuse("ranks.notAllowed");
}

function rightsOf(member) {
  return Object.fromEntries(Object.keys(ranks).map((right) => [right, may(member, right)]));
}

module.exports = { NOVICE, MEMBER, ELDER, LEADER, may, demand, rightsOf };
