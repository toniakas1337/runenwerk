// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function askStandRemoval({ id, title }) {
  askOnSlip(book, { side: "left", title, text: t("stands.sure"), yes: t("stands.removeDo"), no: t("back") }, () => order({ action: "removeStand", id }));
}

function showStands({ stands, stand, max }) {
  const rows = stands.map(({ id, title, area }) => buildEntry({ id: `stand-${id}`, name: title, remark: area, isCurrent: id === stand?.id }, () => choose(id)));
  refill(byId("stand-list"), [buildEntry({ id: "stand-new", name: t("stands.create"), isCurrent: !stand }, () => choose(null)), ...rows]);
  if (stand) {
    fillSheet("stand-sheet", { title: stand.title, remarks: [stand.area], parts: [build("p", "", t("stands.hint"))], actions: [buildAction("button quiet risky", "stands.remove", () => askStandRemoval(stand))] });
    return;
  }
  const { part } = buildField("stands.name", "stands.createDo", (title) => order({ action: "createStand", title }), current.limits.standTitle.max);
  fillSheet("stand-sheet", { title: t("stands.create"), remarks: [t("stands.createHint", { max })], parts: [part] });
}

walkByArrows(byId("stand-list"), ".entry");
