// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const FIELDS = {
  state: "state",
  holderId: "holder_id",
  boardId: "board_id",
  isHidden: "is_hidden",
  isUnread: "is_unread",
  isUnderDoor: "is_under_door",
  area: "area_id",
  x: "x",
  y: "y",
  z: "z",
  movedAt: "moved_at",
  endsAt: "ends_at",
};
const LIVE = ["carried", "lying", "pinned", "talked"];

function numberOrNull(value) {
  return value === null ? null : Number(value);
}

function shape(row) {
  return {
    id: Number(row.id),
    kind: String(row.kind),
    title: String(row.title),
    body: String(row.body),
    hand: String(row.hand),
    isSigned: Number(row.is_signed) === 1,
    author: { id: Number(row.author_id), account: Number(row.author_account), name: String(row.author_name) },
    state: String(row.state),
    isHidden: Number(row.is_hidden) === 1,
    holderId: numberOrNull(row.holder_id),
    isUnread: Number(row.is_unread) === 1,
    isUnderDoor: Number(row.is_under_door) === 1,
    boardId: numberOrNull(row.board_id),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: 0 },
    createdAt: Number(row.created_at),
    movedAt: Number(row.moved_at),
    endsAt: Number(row.ends_at),
  };
}

async function select(where, values) {
  return (await Db.query(`SELECT * FROM rw_rumors_text WHERE ${where}`, values)).map(shape);
}

async function get(id) {
  return Number.isSafeInteger(id) && id > 0 ? ((await select("id = ?", [id]))[0] ?? null) : null;
}

async function count(where, values) {
  const [row] = await Db.query(`SELECT COUNT(*) AS total FROM rw_rumors_text WHERE ${where}`, values);
  return Number(row.total);
}

async function add(text) {
  const now = Date.now();
  const { author, place } = text;
  const row = await Db.query(
    `INSERT INTO rw_rumors_text
       (kind, title, body, hand, is_signed, author_id, author_account, author_name, state, holder_id, board_id, area_id, x, y, z, created_at, moved_at, ends_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      text.kind, text.title, text.body, text.hand, text.isSigned ? 1 : 0, author.id, author.account, author.name,
      text.state, text.holderId ?? null, text.boardId ?? null, place.area, place.x, place.y, place.z, now, now, text.endsAt,
    ],
  );
  return get(Number(row.insertId));
}

async function change(text, patch) {
  const names = Object.keys(patch);
  const values = names.map((name) => (typeof patch[name] === "boolean" ? Number(patch[name]) : patch[name]));
  const row = await Db.query(
    `UPDATE rw_rumors_text SET ${names.map((name) => `${FIELDS[name]} = ?`).join(", ")}
     WHERE id = ? AND state = ? AND holder_id <=> ? AND board_id <=> ? AND moved_at = ?`,
    [...values, text.id, text.state, text.holderId, text.boardId, text.movedAt],
  );
  return row.affectedRows === 1;
}

function isLive({ state }) {
  return LIVE.includes(state);
}

module.exports = { LIVE, shape, select, get, count, add, change, isLive };
