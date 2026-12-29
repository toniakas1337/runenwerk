// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LOG_MS = 20000;
const COLUMNS = ["at", "actor", "action", "target"];
const EVERYTHING = { by: "all", value: "" };

let logAt = 0;
let lines = [];
let filter = EVERYTHING;

function buildLedgerRow(cells, note) {
  const row = build("div", "ledger-row");
  row.setAttribute("role", "row");
  if (note) cells.push(build("span", "note", note));
  for (const cell of cells) cell.setAttribute("role", "cell");
  row.append(...cells);
  return row;
}

function buildLogLine(entry, hasTarget) {
  const action = entry.ok ? entry.action : t("log.failed", { action: entry.action });
  const cells = [build("time", "", formatTime(entry.at)), build("span", "", entry.actor), build("span", entry.ok ? "what" : "what failed", action)];
  if (hasTarget) cells.push(build("span", "", entry.target));
  return buildLedgerRow(cells, entry.text);
}

function passesFilter(entry, { by, value }) {
  if (by === "all") return true;
  return by === "failed" ? !entry.ok : entry[by] === value;
}

function passesSearch(entry) {
  const word = byId("log-search").value.trim().toLowerCase();
  return !word || [entry.actor, entry.action, entry.target, entry.text].some((part) => part.toLowerCase().includes(word));
}

function filterName({ by, value }) {
  return value || t(`log.${by === "failed" ? "onlyFailed" : "all"}`);
}

function isSameFilter(one, other) {
  return one.by === other.by && one.value === other.value;
}

function countLines(option, found) {
  return found.filter((entry) => passesFilter(entry, option)).length;
}

function buildFilter(option, found) {
  return buildEntry({
    id: `log-${option.by}-${option.value}`,
    name: filterName(option),
    value: countLines(option, found).toLocaleString(textCode),
    isCurrent: isSameFilter(option, filter),
  }, () => {
    filter = option;
    drawLog();
    byId("log-lines").scrollTop = 0;
  });
}

function listValues(by) {
  const values = [...new Set(lines.map((entry) => entry[by]).filter(Boolean))].map((value) => ({ by, value }));
  return values.sort((a, b) => countLines(b, lines) - countLines(a, lines) || a.value.localeCompare(b.value, textCode));
}

function drawFilters(found) {
  const failed = { by: "failed", value: "" };
  const general = lines.some((entry) => !entry.ok) ? [EVERYTHING, failed] : [EVERYTHING];
  const groups = ["actor", "action"].flatMap((by) => {
    const options = listValues(by).filter((option) => countLines(option, found) || isSameFilter(option, filter));
    return options.length ? [build("h3", "page-sub", t(`log.columns.${by}`)), ...options.map((option) => buildFilter(option, found))] : [];
  });
  refill(byId("log-filters"), [...general.map((option) => buildFilter(option, found)), ...groups]);
}

function drawLog() {
  if (filter.by !== "all" && !lines.some((entry) => passesFilter(entry, filter))) filter = EVERYTHING;
  const found = lines.filter(passesSearch);
  const shown = found.filter((entry) => passesFilter(entry, filter));
  drawFilters(found);
  byId("log-title").textContent = filterName(filter);
  byId("log-count").textContent = shown.length ? plural("log.count", shown.length) : "";
  byId("log-columns").hidden = !shown.length;
  refill(byId("log-lines"), shown.length ? shown.map((entry) => buildLogLine(entry, true)) : [build("p", "page-empty", t(lines.length ? "log.noMatch" : "log.empty"))]);
}

function buildColumn(id) {
  const column = build("span");
  column.dataset.t = `log.columns.${id}`;
  column.setAttribute("role", "columnheader");
  return column;
}

byId("log-columns").append(...COLUMNS.map(buildColumn));
byId("log-search").addEventListener("input", () => {
  drawLog();
  byId("log-lines").scrollTop = 0;
});
walkByArrows(byId("log-filters"), ".entry");

receivers.log = (data) => {
  lines = data.lines;
  drawLog();
};
entrances.log = drawLog;
refreshers.log = () => {
  if (Date.now() - logAt < LOG_MS) return;
  logAt = Date.now();
  request("log");
};
