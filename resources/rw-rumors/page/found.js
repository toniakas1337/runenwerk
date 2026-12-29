// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function showFoundDeeds() {
  const { note } = current;
  byId("found-deeds").replaceChildren(buildDeeds(
    buildDeed("button", "found.take", () => order({ action: "take" })),
    buildDeed("button quiet", "found.leave", leave),
    !note.isOwn && buildDeed("button quiet risky", "report.do", reportFound),
  ));
}

function reportFound() {
  const report = buildReport(current.note.id, showFoundDeeds);
  byId("found-deeds").replaceChildren(report.el);
  report.focus();
}

function showFound() {
  put("found-place", t(current.isUnderDoor ? "found.door" : "found.lying"));
  byId("found-sheet").replaceChildren(buildSheet(current.note));
  if (!byId("found-deeds").querySelector("form")) showFoundDeeds();
}

function setUpFound() {
  byId("found-deeds").replaceChildren();
}
