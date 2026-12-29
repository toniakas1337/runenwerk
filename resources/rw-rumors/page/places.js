// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let placeForm = null;

function buildPlaceForm() {
  let hasModel = limits.hasBoardModel;
  const model = buildSwitch(t("staff.boardModel"));
  const form = buildForm({
    fields: [{ name: "title", label: t("staff.boardName"), max: limits.boardTitle }],
    submit: t("staff.boardCreate"),
    check: ({ title }) => (title.length < 2 ? { name: "title", text: t("staff.boardShort") } : null),
  }, ({ title }) => order({ action: "createBoard", title, hasModel }));
  setSwitch(model, hasModel);
  model.addEventListener("click", () => {
    hasModel = !hasModel;
    setSwitch(model, hasModel);
  });
  if (limits.hasBoardModel) form.el.querySelector(".input-error").before(model, build("p", "remark", t("staff.boardModelHint")));
  return { el: form.el, reset: () => (form.inputs.title.value = "") };
}

function askRemovePlace({ id, title }) {
  askOnSlip(book, { side: "right", title: t("staff.boardRemove"), text: t("staff.boardRemoveSure", { title }), yes: t("staff.boardRemoveDo"), no: t("back") }, () => order({ action: "removeBoard", id }));
}

function buildPlaceRow(place) {
  const { id, title, area, hasModel } = place;
  const turn = buildDeed("button quiet", "staff.boardTurn", () => order({ action: "turnBoard", id }));
  const remove = buildDeed("button quiet risky", "staff.boardRemoveDo", () => askRemovePlace(place));
  turn.dataset.key = `turn-${id}`;
  remove.dataset.key = `remove-${id}`;
  return buildLine({ name: title, remark: area }, ...(hasModel ? [turn] : []), remove);
}

function showPlaces() {
  fillList("board-list", current.boards.map(buildPlaceRow), t("staff.noBoards"));
}

function setUpPlaces() {
  placeForm = buildPlaceForm();
  byId("board-form").replaceChildren(placeForm.el);
}
