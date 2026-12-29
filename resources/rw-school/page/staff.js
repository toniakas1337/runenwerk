// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const STAFF_SHEETS = ["character", "topics", "desks", "looks"];
const PLACE_NAME_MIN = 2;

const staffTabs = buildChoiceRow(turnStaffSheet);
const deskKind = buildChoiceRow(() => {});
let staff = null;
let staffSnapshot = "";
let staffCharacter = null;

function subjectNames(ids) {
  return ids.map((id) => staff.subjects.find((subject) => subject.id === id)?.name ?? id).join(", ");
}

function recordLine(character) {
  const year = character.graduated ? t("common.graduated") : t("common.year", { year: character.year });
  return character.subjects.length ? `${year} · ${t("staff.teaches", { subjects: subjectNames(character.subjects) })}` : year;
}

function chooseCharacter(characterId) {
  staffCharacter = characterId;
  drawStaffSheet();
}

function buildTeacher(teacher) {
  const isOnline = staff.characters.some((character) => character.characterId === teacher.characterId);
  const names = subjectNames(teacher.subjects);
  return buildLine({ name: teacher.name, remark: isOnline ? names : `${names} · ${t("staff.offline")}` });
}

function buildPeople() {
  const characters = build("div");
  const teachers = build("ul");
  characters.append(...staff.characters.map((character) => buildEntry({
    id: `character-${character.characterId}`,
    name: character.name,
    remark: recordLine(character),
    isCurrent: character.characterId === staffCharacter,
  }, () => chooseCharacter(character.characterId))));
  teachers.append(...staff.teachers.map(buildTeacher));
  return [
    build("h3", "page-sub", t("staff.online")),
    staff.characters.length ? characters : build("p", "page-empty", t("staff.nobodyOnline")),
    build("h3", "page-sub", t("staff.teachers")),
    staff.teachers.length ? teachers : build("p", "page-empty", t("staff.noTeachers")),
  ];
}

function buildCharacterSheet(character) {
  const { characterId } = character;
  const years = build("div", "choice-row");
  const subjects = build("div", "switch-list");
  years.append(...YEARS.map((year) => {
    const button = buildAction(String(year), () => act("staff:year", { characterId, year }));
    button.dataset.key = `year-${year}`;
    button.setAttribute("aria-pressed", String(!character.graduated && character.year === year));
    return button;
  }));
  subjects.append(...staff.subjects.map((subject) => {
    const teaches = character.subjects.includes(subject.id);
    const toggle = buildSwitch(subject.name);
    toggle.dataset.key = `teaches-${subject.id}`;
    setSwitch(toggle, teaches);
    toggle.addEventListener("click", () => act("staff:teaching", { characterId, subject: subject.id, on: !teaches }));
    return toggle;
  }));
  return [build("h3", "page-sub", t("staff.setYear")), years, build("h3", "page-sub", t("staff.teaching")), subjects];
}

function collectCurriculum() {
  const own = (overview?.subjects ?? []).flatMap((subject) => subject.topics.map((topic) => ({ ...topic, subject: subject.id, year: overview.character.year })));
  const taught = (teaching?.subjects ?? []).flatMap((subject) => subject.topics.map((topic) => ({ ...topic, subject: subject.id })));
  const all = [...(staff.topics ?? []), ...taught, ...own];
  return all.filter((topic, index) => all.findIndex((other) => other.id === topic.id) === index);
}

function buildTopicRow(topic, character) {
  const { characterId, name } = character;
  return buildLine(
    { name: topic.name, remark: t("staff.topicLine", { subject: subjectNames([topic.subject]), year: topic.year }) },
    buildAction(t("staff.give"), () => act("staff:topic", { characterId, topic: topic.id, on: true })),
    buildRisky(t("staff.take"), { side: "left", title: t("staff.takeAsk"), text: `${name}: ${topic.name}` }, () => act("staff:topic", { characterId, topic: topic.id, on: false })),
  );
}

function buildTopicIdField({ characterId, name }) {
  const row = build("li", "line topic-id");
  const frame = build("label", "input");
  const field = build("input");
  const readTopic = () => {
    const topic = readText(field).toLowerCase();
    if (!topic) warn(t("staff.warn.topicId"), field);
    return topic;
  };
  const give = (topic, on) => act("staff:topic", { characterId, topic, on });
  const take = buildAction(t("staff.take"), () => {
    const topic = readTopic();
    if (topic) askOnSlip(book, { side: "left", title: t("staff.takeAsk"), text: `${name}: ${topic}`, yes: t("staff.take"), no: t("common.keep") }, () => give(topic, false));
  });
  take.classList.add("risky");
  field.id = "topic-id";
  field.type = "text";
  field.maxLength = 48;
  field.value = byId("topic-id")?.value ?? "";
  field.dataset.key = "topic-id";
  field.placeholder = t("staff.topicIdPlaceholder");
  field.autocomplete = "off";
  field.spellcheck = false;
  frame.append(field);
  row.append(frame, buildAction(t("staff.give"), () => {
    const topic = readTopic();
    if (topic) give(topic, true);
  }), take);
  return row;
}

function buildTopicsSheet(character) {
  const list = build("ul");
  list.append(buildTopicIdField(character), ...collectCurriculum().map((topic) => buildTopicRow(topic, character)));
  return [list];
}

function placeDesk() {
  const name = readText(byId("place-name"));
  if (name.length < PLACE_NAME_MIN) warn(t("staff.warn.deskName"), byId("place-name"));
  else act("staff:place:set", { kind: deskKind.read(), name });
}

function buildDesk(desk) {
  const kind = DESKS.includes(desk.kind) ? t(`staff.deskKinds.${desk.kind}`) : desk.kind;
  const remark = `${kind} · ${desk.area}`;
  return buildLine({ name: desk.name, remark }, buildRisky(t("staff.delete"), { side: "left", title: t("staff.deleteAsk"), text: `${desk.name}, ${remark}` }, () => act("staff:place:delete", { name: desk.name })));
}

function buildDeskForm() {
  const form = build("form", "desk-form");
  const frame = build("label", "input");
  const field = build("input");
  field.id = "place-name";
  field.type = "text";
  field.maxLength = 24;
  field.value = byId("place-name")?.value ?? "";
  field.dataset.key = "place-name";
  field.placeholder = t("staff.deskName");
  field.setAttribute("aria-label", t("staff.deskName"));
  field.autocomplete = "off";
  frame.append(field);
  form.noValidate = true;
  form.append(build("p", "", t("staff.newDeskIntro")), deskKind.part, frame, build("button", "button", t("staff.place")));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    placeDesk();
  });
  return form;
}

function buildDeskList() {
  const list = build("ul");
  list.append(...staff.places.map(buildDesk));
  return staff.places.length ? list : build("p", "page-empty", t("staff.noDesks"));
}

function buildLooks() {
  const list = build("ul", "looks");
  list.append(...staff.looks.map((look) => build("li", "", look)));
  return staff.looks.length ? list : build("p", "page-empty", t("staff.noLooks"));
}

function buildCharacterSpread(buildSheet) {
  const character = staff.characters.find((entry) => entry.characterId === staffCharacter);
  if (!character) return { index: buildPeople(), head: [], body: [build("p", "page-empty", t("staff.noCharacter")), buildPageSigil(runeOf("staff"))] };
  return { index: buildPeople(), head: [buildPageHead(character.name, recordLine(character))], body: buildSheet(character) };
}

const STAFF_SPREADS = {
  character: () => buildCharacterSpread(buildCharacterSheet),
  topics: () => buildCharacterSpread(buildTopicsSheet),
  desks: () => ({ index: [build("h3", "page-sub", t("staff.newDesk")), buildDeskForm()], head: [buildPageHead(t("staff.sheets.desks"))], body: [buildDeskList()] }),
  looks: () => ({ index: [build("p", "", t("staff.looksIntro"))], head: [buildPageHead(t("staff.sheets.looks"))], body: [buildLooks()] }),
};

function drawStaffSheet() {
  if (!staff) return;
  const { index, head, body } = STAFF_SPREADS[staffTabs.read()]();
  byId("staff-head").replaceChildren(...head);
  refill(byId("staff-index"), index);
  refill(byId("staff-sheet"), body);
}

function turnStaffSheet() {
  drawStaffSheet();
  byId("staff-index").scrollTop = 0;
  byId("staff-sheet").scrollTop = 0;
}

function takeStaff(data) {
  const snapshot = JSON.stringify(data);
  if (snapshot === staffSnapshot) return;
  staffSnapshot = snapshot;
  staff = data;
  drawStaffSheet();
}

function labelStaffRows() {
  staffTabs.fill(STAFF_SHEETS.map((sheet) => [sheet, t(`staff.sheets.${sheet}`)]));
  deskKind.fill(DESKS.map((kind) => [kind, t(`staff.deskKinds.${kind}`)]));
}

byId("staff-tabs").append(staffTabs.part);
walkByArrows(byId("staff-index"), ".entry");
labelStaffRows();

onData.staff = takeStaff;
onEnter.staff = labelStaffRows;
onDone["staff:place:set"] = () => {
  const field = byId("place-name");
  if (field) field.value = "";
};
