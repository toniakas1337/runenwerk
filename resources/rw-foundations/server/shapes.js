// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LAUNCHER = "host-account";

function time(value) {
  return new Date(value).getTime();
}

function character(source) {
  return source ? { id: source.id, name: source.name } : null;
}

function account({ account: source, principal }) {
  return {
    id: source.id,
    launcherId: principal.provider === LAUNCHER ? String(principal.subject) : "",
    isVerified: principal.trust === "verified",
  };
}

function session(source) {
  return { player: source.player, account: account(source), character: character(source.character) };
}

function transaction(source) {
  return {
    reference: source.reference,
    kind: source.type,
    fromAccount: source.fromAccountId,
    toAccount: source.toAccountId,
    amount: source.amount,
    memo: source.memo,
    module: source.resource,
    status: source.status,
    at: time(source.completedAt ?? source.createdAt),
  };
}

module.exports = { time, character, account, session, transaction };
