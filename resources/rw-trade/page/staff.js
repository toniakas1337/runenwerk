// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const plan = { counterId: 0, kind: "person", owner: "" };
let office = null;

function chooseOwner(kind, owner) {
  Object.assign(plan, { kind, owner });
  byId("owner").value = kind === "person" ? owner : "";
  forgive(byId("counter-form"));
  showOwners();
}

function buildOwner(kind, owner, name, value) {
  return buildEntry({ id: `${kind}:${owner}`, name, value, isCurrent: plan.kind === kind && plan.owner === owner }, () => chooseOwner(kind, owner));
}

function chooseCounter(id) {
  plan.counterId = id;
  forgive(byId("counter-form"));
  showStaff(office);
}

function buildCounter({ id, title, owner, pieces, till }) {
  return buildEntry({ id: `counter:${id}`, name: title, remark: owner, value: count(pieces), strong: count(till), isCurrent: plan.counterId === id }, () => chooseCounter(id));
}

function ownerName() {
  if (plan.kind === "job") return office.jobs.find(({ id }) => id === plan.owner)?.name ?? "";
  return plan.owner;
}

function showOwners() {
  const name = ownerName();
  refill(byId("owners"), [
    ...office.near.map((person) => buildOwner("person", person.name, person.name, "")),
    ...office.jobs.map((job) => buildOwner("job", job.id, job.name, t("staff.job"))),
  ]);
  byId("owner-note").textContent = name ? t("staff.for", { name }) : t("staff.chooseOwner");
}

function writeCounterHead(row) {
  if (!row) {
    writeHead("counter-head", t("staff.new"), t("staff.newHint"));
    return;
  }
  writeHead("counter-head", row.title, t("staff.belongsTo", { name: row.owner }), t("staff.holds", { pieces: plural("staff.pieces", row.pieces), coins: coins(row.till) }));
}

function showStaff(data) {
  office = data;
  const row = data.counters.find(({ id }) => id === plan.counterId);
  if (!row) plan.counterId = 0;
  showSpread(book, "staff");
  refill(byId("counters"), data.counters.length ? data.counters.map(buildCounter) : [buildEmpty(t("staff.none"))]);
  hideAll(["counters-columns"], !data.counters.length);
  byId("new-counter").setAttribute("aria-pressed", String(!row));
  writeCounterHead(row);
  byId("title-row").hidden = Boolean(row);
  byId("counter-remove").hidden = !row;
  byId("counter-save").textContent = t(row ? "staff.assign" : "staff.create");
  showOwners();
}

function leaveStaff() {
  office = null;
  Object.assign(plan, { counterId: 0, kind: "person", owner: "" });
  byId("owner").value = "";
  byId("counter-title").value = "";
  forgive(byId("counter-form"));
}

function submitStaff() {
  const { kind, owner, counterId } = plan;
  const title = byId("counter-title").value.trim();
  if (!counterId && title.length < 2) complain(byId("counter-title"), t("errors.title"));
  else if (!owner) complain(byId("owner"), t("errors.owner"));
  else if (counterId) order({ action: "assign", id: counterId, kind, owner });
  else order({ action: "create", title, kind, owner });
}

function removeCounter() {
  const { id, title } = office.counters.find((row) => row.id === plan.counterId);
  askOnSlip(book, { side: "left", title: t("staff.sure"), text: t("staff.sureNote", { name: title }), yes: t("staff.remove"), no: t("staff.keep") }, () => order({ action: "remove", id }));
}

byId("owner").addEventListener("input", (event) => {
  Object.assign(plan, { kind: "person", owner: event.target.value.trim() });
  forgive(event.target.form);
  showOwners();
});
byId("counter-title").addEventListener("input", (event) => forgive(event.target.form));
onSubmit("counter-form", submitStaff);
byId("counter-remove").addEventListener("click", removeCounter);
byId("new-counter").addEventListener("click", () => chooseCounter(0));
walkByArrows(byId("counters"), ".entry");
walkByArrows(byId("owners"), ".entry");
