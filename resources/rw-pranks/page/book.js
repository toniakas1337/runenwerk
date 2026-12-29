// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function dayLabel(at) {
  return new Date(at).toLocaleString(textCode, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

function buildRow(title, remark, end, n) {
  const row = build("li", "entry");
  const words = build("div", "what");
  words.append(build("strong", "", title));
  if (remark) words.append(build("span", "caption", remark));
  row.append(words);
  if (end) row.append(build("i", "leader"), end);
  return setVars(row, { n: Math.min(n, 14) });
}

function buildAction(text, className, run) {
  const button = build("button", `button ${className}`, text);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

function writeSheet({ lead = "", note = "", rows = [], empty = "", tools = [] }) {
  byId("lead").textContent = lead;
  byId("lead").hidden = !lead;
  byId("note").textContent = note;
  byId("note").hidden = !note;
  byId("tools").replaceChildren(...tools);
  byId("tools").hidden = !tools.length;
  byId("rows").replaceChildren(...rows);
  byId("empty").textContent = rows.length ? "" : empty;
  byId("empty").hidden = rows.length > 0;
}

function showStanding({ rank }) {
  const { number, fame, from, next } = rank;
  byId("rank-hint").textContent = t("rankHint");
  byId("rank").textContent = t(`ranks.r${number}`);
  byId("fame-count").textContent = plural("fameCount", fame);
  byId("fame-next").textContent = next === null ? t("fameTop") : plural("fameNext", next - fame);
  burnFuse(next === null ? 1 : (fame - from) / (next - from));
}

function dutyLine({ detention }) {
  if (!detention) return "";
  if (detention.hasPlace) return t("duty.owed", { name: detention.catcher });
  return plural("duty.wait", detention.minutes, { name: detention.catcher });
}

function showBag(view) {
  const rows = view.bag.map((good, n) => {
    const act = buildAction(t(`use.${good.kind}`), "quiet", () => dispatch({ action: "use", id: good.id }));
    act.disabled = Boolean(view.detention);
    return buildRow(good.amount > 1 ? t("amount", { name: good.name, count: good.amount }) : good.name, good.text, act, n);
  });
  const note = view.armed ? plural("armed", view.armed) : "";
  writeSheet({ lead: dutyLine(view), note, rows, empty: t("empty.bag") });
}

function outcomeLabel(entry) {
  if (entry.outcome !== "caught") return t(`outcome.${entry.outcome}`);
  return entry.role ? t("outcome.caughtByRole", { name: entry.catcher, role: entry.role }) : t("outcome.caughtBy", { name: entry.catcher });
}

function showRecord({ summary, entries }) {
  const span = summary.isYear ? t("spanYear") : plural("spanDays", summary.days);
  const rows = entries.map((entry, n) => {
    const remark = [dayLabel(entry.at), entry.victims ? plural("hits", entry.victims) : t("hits.none"), outcomeLabel(entry)].join(", ");
    const sign = entry.fame > 0 ? `+${entry.fame}` : String(entry.fame).replace("-", "−");
    return buildRow(entry.good || t("unknownPrank"), remark, entry.fame ? build("span", entry.fame > 0 ? "gain" : "loss", sign) : null, n);
  });
  const lead = summary.caught ? plural("caughtCount", summary.caught) : summary.escaped ? t("caughtCount.never") : "";
  const note = summary.escaped || summary.caught ? t("recordNote", { escaped: plural("escapedCount", summary.escaped), span }) : "";
  writeSheet({ lead, note, rows, empty: t("empty.record") });
}

function showFame({ fame, summary }) {
  const rows = fame.rows.map((row, n) => {
    const name = row.name || t("fame.unknown");
    const entry = buildRow(name, row.isSelf ? t("fame.self") : "", build("em", "title", t(`ranks.r${row.rank}`)), n);
    entry.dataset.place = String(n + 1);
    entry.classList.add("famous");
    return entry;
  });
  const rank = t(`ranks.r${fame.fromRank}`);
  const span = summary.isYear ? t("spanYear") : plural("spanDays", summary.days);
  writeSheet({ lead: t("fame.lead"), note: t("fame.note", { rank, span }), rows, empty: t("empty.fame") });
}

const SHEETS = { bag: showBag, record: showRecord, fame: showFame };
