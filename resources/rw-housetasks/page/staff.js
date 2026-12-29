// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REASON_LEAST = 5;
const REASON_MOST = 200;
const LOT = "";
const STAFF_COLUMNS = [
  { text: "staff.house", kind: "name" },
  { text: "staff.heads", kind: "number", width: "9rem" },
  { text: "staff.done", kind: "strong", width: "12rem" },
];

const staffTally = buildTally(STAFF_COLUMNS);
let chosenTask = LOT;
let redrawForm = null;

function nextText({ staff, rules }) {
  const next = staff.tasks.find(({ id }) => id === chosenTask);
  const time = formatMoment(staff.endsAt, rules.timeZone);
  return next ? t("staff.nextTask", { next: next.title, time }) : t("staff.nextLot", { time });
}

function checkReason({ reason }) {
  return reason.length < REASON_LEAST ? { name: "reason", text: plural("staff.reasonShort", REASON_LEAST) } : null;
}

function askRedraw(reason) {
  const order = { weekId: currentView.week?.id ?? null, taskId: chosenTask, reason };
  const text = [currentView.week ? t("staff.askText", { title: currentView.week.task.title }) : "", nextText(currentView)].filter(Boolean).join(" ");
  askOnSlip(book, { side: "right", title: t("staff.ask"), text, yes: t("staff.yes"), no: t("keep") }, () => act("redraw", order));
}

function buildRedrawForm() {
  redrawForm = buildForm(
    { fields: [{ name: "reason", label: t("staff.reason"), placeholder: t("staff.reasonHint"), max: REASON_MOST }], submit: t("staff.redraw"), check: checkReason },
    ({ reason }) => askRedraw(reason),
  );
  byId("redraw").replaceChildren(redrawForm.el);
}

function clearReason() {
  redrawForm.inputs.reason.value = "";
}

function buildTaskEntry({ id, title, deed, state, isPickable }, view) {
  const entry = buildEntry({ id: `task-${id}`, name: title, remark: t("staff.entry", { unit: unitOf({ deed }), state: t(`states.${state}`) }), isCurrent: id === chosenTask }, () => chooseTask(id, view));
  entry.disabled = !isPickable;
  return entry;
}

function buildLotEntry(view) {
  return buildEntry({ id: "task-lot", name: t("staff.lot"), remark: t("staff.lotHint"), isCurrent: chosenTask === LOT }, () => chooseTask(LOT, view));
}

function chooseTask(id, view) {
  chosenTask = id;
  showStaff(view);
}

function buildRedrawn({ id, title, at, by, reason }, zone) {
  const line = buildLine({ name: title, remark: t("staff.redrawnBy", { name: by, date: formatDay(at, zone), reason }) });
  line.dataset.key = `redrawn-${id}`;
  return line;
}

function showStaff(view) {
  const { staff, week, rules } = view;
  if (!staff) return;
  if (!staff.tasks.some(({ id, isPickable }) => id === chosenTask && isPickable)) chosenTask = LOT;
  writePageHead(byId("staff-head"), t("staff.title"), week ? t("staff.running", { title: week.task.title }) : t("staff.nothing"));
  staffTally.fill(
    staff.houses.map(({ house, heads, goal, done }) => ({ cells: [buildResultName({ house, goal, done }), formatNumber(heads), amountOf(done, goal)] })),
    t("week.none"),
  );
  refill(byId("task-list"), [buildLotEntry(view), ...staff.tasks.map((task) => buildTaskEntry(task, view))]);
  byId("redrawn-title").hidden = !staff.redrawn.length;
  refill(byId("redrawn"), staff.redrawn.map((entry) => buildRedrawn(entry, rules.timeZone)));
}

byId("staff-tally").append(staffTally.el);
walkByArrows(byId("task-list"), ".entry");
