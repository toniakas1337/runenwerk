// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const CODES = new Map([
  ["HMP_BANK_FUNDS", "money:insufficient"],
  ["HMP_BANK_CASH", "money:insufficient-cash"],
  ["HMP_BANK_BUSY", "money:busy"],
  ["HMP_BANK_ACCESS", "money:no-access"],
  ["HMP_BANK_ACCOUNT", "money:no-account"],
  ["HMP_ADMIN_FORBIDDEN", "admin:forbidden"],
  ["HMP_ADMIN_PLAYER_NOT_FOUND", "admin:not-found"],
  ["HMP_ADMIN_SESSION_MISSING", "admin:not-found"],
  ["HMP_ADMIN_SELF_TARGET", "admin:self"],
  ["HMP_ADMIN_WORLD_MISMATCH", "admin:other-world"],
  ["HMP_ADMIN_AREA_MISMATCH", "admin:other-area"],
  ["HMP_ADMIN_LOCATION_UNAVAILABLE", "admin:loading"],
  ["HMP_ADMIN_TELEPORT_REJECTED", "admin:travel-rejected"],
  ["HMP_ADMIN_TELEPORT_TIMEOUT", "admin:travel-timeout"],
  ["HMP_ADMIN_TELEPORT_FAILED", "admin:travel-failed"],
  ["HMP_ADMIN_PLAYER_DISCONNECTED", "admin:disconnected"],
  ["HMP_ADMIN_ACTION_UNAVAILABLE", "admin:unavailable"],
  ["HMP_ADMIN_UNVERIFIED_BAN", "admin:ban-unverified"],
  ["HMP_ADMIN_ENVIRONMENT_REJECTED", "admin:environment-rejected"],
]);

function translate(err) {
  const code = CODES.get(err?.code);
  return code ? Object.assign(new Error(err.message, { cause: err }), { code }) : err;
}

function rethrow(err) {
  throw translate(err);
}

function guard(run) {
  return (...values) => {
    try {
      const value = run(...values);
      return typeof value?.then === "function" ? value.then(undefined, rethrow) : value;
    } catch (err) {
      throw translate(err);
    }
  };
}

function wrap(service) {
  return Object.fromEntries(Object.entries(service).map(([name, run]) => [name, guard(run)]));
}

module.exports = { wrap };
