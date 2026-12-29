// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let roomForm = null;

function askRemoveRoom({ id, title }) {
  askOnSlip(book, { side: "left", title: t("rooms.removeTitle"), text: t("rooms.removeText", { title }), yes: t("remove.yes"), no: t("remove.no") }, () => order({ action: "removeRoom", id }));
}

function showNewRoom() {
  writeHead("room-head", t("rooms.new"), t("rooms.newHint"));
  byId("room-band").hidden = true;
  roomForm ??= buildForm({ fields: [titleField()], submit: t("rooms.create"), check: checkTitle }, ({ title }) => order({ action: "createRoom", title }));
  fill("room-body", roomForm.el);
}

function showRoom(room) {
  const { id, hasChest, uses, area } = room;
  writeHead("room-head", room.title);
  byId("room-band").hidden = false;
  fill("room-body", buildFacts([
    [t("facts.chest"), t(hasChest ? "rooms.hasChest" : "rooms.missing")],
    [t("rooms.usedBy"), uses ? plural("rooms.uses", uses) : t("rooms.unused")],
    [t("facts.area"), area],
  ]), build("p", "advice", t(hasChest ? "rooms.advice" : "rooms.chestAdvice")));
  fill(
    "room-deeds",
    buildDeed("place-chest", t(hasChest ? "rooms.moveChest" : "rooms.placeChest"), () => order({ action: "placeChest", id }), hasChest ? "button quiet" : "button"),
    buildDeed("move-entry", t("rooms.moveEntry"), () => order({ action: "moveEntry", id })),
    ...(uses ? [] : [buildRisk("remove-room", t("rooms.remove"), () => askRemoveRoom(room))]),
  );
}

function showRooms() {
  if (!staff.canManage) return;
  const room = staffPick("rooms", staff.rooms);
  fill(
    "room-list",
    ...buildNewEntry("rooms", t("rooms.new"), !room),
    ...staff.rooms.map((row) => buildEntry({
      id: `room-${row.id}`,
      name: row.title,
      remark: row.hasChest ? row.area : t("rooms.noChest"),
      value: row.uses ? plural("rooms.uses", row.uses) : "",
      isCurrent: row.id === room?.id,
    }, () => pickStaff("rooms", row.id))),
  );
  if (room) showRoom(room);
  else showNewRoom();
}
