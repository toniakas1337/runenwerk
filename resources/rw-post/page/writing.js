// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const MINUTE_MS = 60000;
const CARRY_MS = 900;
const KINDS = ["letter", "howler"];

let kind = "letter";
let replyTo = 0;
let author = "";

function chooseKind(next) {
  kind = next;
  renderWriting();
}

function buildKind(id) {
  const level = buildLevel(t(`kinds.${id}`), plural("writing.price", post.postage[id]));
  level.setAttribute("aria-checked", String(id === kind));
  level.addEventListener("click", () => chooseKind(id));
  return level;
}

function describeFlight({ to, remaining, kind: flown }) {
  const minutes = Math.ceil(remaining / MINUTE_MS);
  return buildNameRow(`${t(`kinds.${flown}`)}: ${to}`, minutes > 0 ? plural("writing.remaining", minutes) : t("writing.soon"));
}

function countCharacters() {
  const max = post.length[kind];
  const count = byId("draft").value.length;
  const counter = byId("actions").querySelector(".remark");
  if (counter) counter.textContent = t("writing.counter", { count, max });
}

function renderSender() {
  const to = byId("to").value.trim();
  byId("sheet-to").textContent = to ? t("mailbox.greeting", { name: to }) : "";
}

function renderWriting() {
  const draft = byId("draft");
  byId("kinds").replaceChildren(...KINDS.map(buildKind));
  byId("kind-hint").textContent = t(`writing.${kind}Hint`);
  byId("flying").hidden = !post.flying.length;
  byId("flying-list").replaceChildren(...post.flying.map(describeFlight));
  draft.maxLength = post.length[kind];
  draft.placeholder = t(kind === "howler" ? "writing.howlerPlaceholder" : "writing.placeholder");
  showSheet({ kind, to: "", from: post.name });
  renderSender();
  setActions(build("p", "remark"), buildAction(t(kind === "howler" ? "writing.sendHowler" : "writing.send"), sendLetter, kind === "howler" ? "button warning" : "button"));
  countCharacters();
}

function sendLetter() {
  request("write", { kind, text: byId("draft").value, to: byId("to").value, replyTo });
}

function answer(letter) {
  replyTo = letter.id;
  kind = "letter";
  byId("to").value = letter.from;
  turnTo("writing");
  byId("draft").focus();
}

function clearDraft() {
  replyTo = 0;
  kind = "letter";
  byId("to").value = "";
  byId("draft").value = "";
}

function takeSent({ message }) {
  setBusy(false);
  clearDraft();
  byId("sheet").classList.add("sending");
  flyAway();
  showToast("success", message);
  setTimeout(() => {
    if (tab !== "writing") return;
    renderWriting();
    unrollSheet();
  }, CARRY_MS);
}

function noteAuthor(name) {
  if (author && author !== name) clearDraft();
  author = name;
}

byId("draft").addEventListener("input", countCharacters);
byId("to").addEventListener("input", () => {
  replyTo = 0;
  renderSender();
});
byId("order").addEventListener("submit", (event) => {
  event.preventDefault();
  byId("draft").focus();
});
