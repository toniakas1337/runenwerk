// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { timeZone } = require("./config.js");
const { Locale } = require("./util.js");

const FORMAT = { dateStyle: "medium", timeStyle: "short", timeZone };

function formatDate(time) {
  return new Intl.DateTimeFormat(Locale.code, FORMAT).format(time);
}

module.exports = { formatDate };
