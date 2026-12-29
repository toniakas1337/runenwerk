// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function listNames(names) {
  return names.length ? names.join(", ") : t("inspection.nobody");
}

function showInspection() {
  const { inspection } = staff;
  if (!inspection) return;
  const { title, tenant, holders, inside, goods, log } = inspection;
  writeHead("inspection-head", title, t("inspection.hint"));
  fill(
    "inspection-body",
    buildFacts([
      [t("facts.tenant"), tenant || t("lodgings.nobody")],
      [t("inspection.holders"), listNames(holders)],
      [t("inspection.inside"), listNames(inside)],
    ]),
    build("h3", "page-sub", t("chest.title")),
    ...(goods.length ? goods.map(({ name, amount }) => buildSlimLine(name, count(amount))) : [buildEmpty(t("chest.empty"))]),
  );
  fill("inspection-log", ...(log.length ? log.map(({ at, text }) => {
    const line = build("p", "log-line");
    line.append(build("span", "entry-lead", at), build("span", "", text));
    return line;
  }) : [buildEmpty(t("inspection.noLog"))]));
  fill("inspection-deeds", buildDeed("close-inspection", t("inspection.close"), () => order({ action: "closeInspection" })));
}
