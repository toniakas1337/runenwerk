// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LETTER_RUNES = [0, 1, 3, 5, 8, 10];
const HOWLER_RUNE = 4;

let chosenId = 0;
let chosenText = null;

function chosenLetter() {
  return post.letters.find((letter) => letter.id === chosenId) ?? null;
}

function isSealedHowler(letter) {
  return letter.kind === "howler" && !letter.isRead;
}

function describeLetter(letter) {
  if (isSealedHowler(letter)) return t("mailbox.waiting");
  return formatDate(letter.at);
}

function markLetter(letter) {
  if (letter.isReported) return t("mailbox.reported");
  return letter.isKept ? t("mailbox.kept") : "";
}

function buildLetter(letter) {
  return buildEntry({
    name: letter.from,
    remark: describeLetter(letter),
    mark: markLetter(letter),
    rune: letter.kind === "howler" ? HOWLER_RUNE : LETTER_RUNES[letter.id % LETTER_RUNES.length],
    className: `${letter.kind} ${letter.isRead ? "" : "unread"}`,
    isCurrent: letter.id === chosenId,
    choose: () => chooseLetter(letter.id),
  });
}

function buildBlock({ id, name }) {
  return buildNameRow(name, "", buildAction(t("mailbox.unblock"), () => request("act", { action: "unblock", id })));
}

function renderMailboxList() {
  byId("mailbox-count").textContent = post.letters.length ? t("mailbox.count", { count: post.letters.length, max: post.capacity }) : "";
  byId("mailbox-empty").hidden = post.letters.length > 0;
  byId("letters").replaceChildren(...post.letters.map(buildLetter));
  byId("blocks").hidden = !post.blocks.length;
  byId("block-list").replaceChildren(...post.blocks.map(buildBlock));
}

function letterActions(letter) {
  const act = (action) => request("act", { action, id: letter.id });
  setActions(
    buildAction(t("actions.answer"), () => answer(letter), "button"),
    buildAction(t(letter.isKept ? "actions.unkeep" : "actions.keep"), () => act("keep")),
    askTwice(t("actions.discard"), () => act("discard")),
    letter.isBlocked ? null : askTwice(t("actions.block"), () => act("block")),
    letter.isReported ? null : askTwice(t("actions.report"), () => act("report")),
  );
}

function renderLetter() {
  const letter = chosenLetter();
  if (!letter) {
    showBlank({ text: post.letters.length ? t("mailbox.choose") : "" });
    setActions();
    return;
  }
  if (isSealedHowler(letter)) {
    showBlank({ kind: "howler", title: t("mailbox.howlerFrom", { name: letter.from }), text: t("mailbox.howlerWarning") });
    setActions(buildAction(t("actions.open"), () => request("read", { id: letter.id }), "button warning"));
    return;
  }
  if (chosenText === null) return;
  showSheet({ kind: letter.kind, to: t("mailbox.greeting", { name: post.name }), date: formatDate(letter.at), text: chosenText, from: letter.from });
  letterActions(letter);
}

function renderMailbox() {
  if (!chosenLetter()) chosenId = 0;
  renderMailboxList();
  renderLetter();
}

function chooseLetter(id) {
  if (id === chosenId && chosenText !== null) return;
  chosenId = id;
  chosenText = null;
  renderMailbox();
  const letter = chosenLetter();
  if (letter && !isSealedHowler(letter)) request("read", { id });
}

function takeLetter({ id, text }) {
  setBusy(false);
  if (id !== chosenId || tab !== "mailbox") return;
  chosenText = String(text);
  post = { ...post, letters: post.letters.map((letter) => (letter.id === id ? { ...letter, isRead: true } : letter)) };
  renderMailbox();
  unrollSheet();
}

function forgetChoice() {
  chosenId = 0;
  chosenText = null;
}
