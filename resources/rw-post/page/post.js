// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EMPTY = { name: "", cash: 0, letters: [], flying: [], blocks: [], postage: {}, length: {}, capacity: 0, canReview: false };

let post = EMPTY;
let tab = "mailbox";
let intro = "long";

function request(name, data) {
  setBusy(true);
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function renderHead() {
  byId("purse").textContent = plural("purse", post.cash, { amount: post.cash.toLocaleString(textCode) });
  document.querySelector('[data-tab="review"]').hidden = !post.canReview;
}

function renderTab() {
  if (tab === "mailbox") renderMailbox();
  else if (tab === "writing") renderWriting();
  else renderReview();
}

function turnTo(next) {
  tab = next;
  for (const button of document.querySelectorAll("#tabs button")) button.setAttribute("aria-current", String(button.dataset.tab === tab));
  for (const panel of document.querySelectorAll(".panel")) panel.hidden = panel.dataset.panel !== tab;
  renderTab();
  if (tab === "writing") unrollSheet();
  if (tab === "review") request("review", {});
}

function openPost(data) {
  setTexts(data.locale, data.texts);
  post = data;
  noteAuthor(post.name);
  forgetChoice();
  setBusy(false);
  byId("hall").hidden = false;
  renderHead();
  turnTo(post.canReview && post.tab === "review" ? "review" : "mailbox");
  playIntro(byId("desk"), intro);
  playIntro(medallion, intro);
  sparkBurst(...centerOf(medallion), { count: intro === "long" ? 34 : 12, force: 1.8 });
  intro = "short";
}

function takeState(data) {
  setBusy(false);
  post = data;
  renderHead();
  if (tab === "mailbox") renderMailbox();
}

function fail(data) {
  setBusy(false);
  sparkBurst(...centerOf(medallion), { count: 26, force: 2.2, color: EMBER });
  showToast("error", data.message);
}

function closePost() {
  byId("hall").hidden = true;
  clearSparks();
  if (inGame) toGame("close");
  else playPreview("close");
}

for (const button of document.querySelectorAll("#tabs button")) button.addEventListener("click", () => turnTo(button.dataset.tab));
byId("close").addEventListener("click", closePost);

window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  closePost();
});

fromGame("rw-post:open", openPost);
fromGame("rw-post:state", takeState);
fromGame("rw-post:letter", takeLetter);
fromGame("rw-post:sent", takeSent);
fromGame("rw-post:reports", takeReports);
fromGame("rw-post:done", ({ message }) => {
  setBusy(false);
  showToast("success", message);
});
fromGame("rw-post:error", fail);

loadFonts();
toGame("ready");
