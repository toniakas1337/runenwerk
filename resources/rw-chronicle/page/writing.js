// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const drawer = byId("drawer");
const writing = byId("writing");
const lineField = byId("line");
const writeButton = byId("write");
const freeLine = byId("characters-free");
const shareSwitch = buildSwitch("");

function linesLeft(left) {
  return left ? plural("writing.left", left) : t("writing.none");
}

function showFree() {
  const { left, maxLength } = current.notes;
  freeLine.textContent = plural("writing.free", maxLength - lineField.value.length);
  writeButton.disabled = !left || !lineField.value.trim();
}

function showWriting({ isOwn, notes }) {
  const canWrite = isOwn && notes.perDay > 0;
  byId("writing-band").hidden = !canWrite;
  if (!canWrite) return;
  lineField.maxLength = notes.maxLength;
  byId("write-line").disabled = notes.left === 0;
  byId("lines-left").textContent = linesLeft(notes.left);
  showFree();
}

function layWriting() {
  const title = t("writing.title");
  laySlip(book, "left", title, [buildPageHead(title), writing], () => drawer.append(writing));
  showFree();
  lineField.focus({ preventScroll: true });
}

function resetWriting(notes) {
  lineField.value = "";
  shareSwitch.children[1].textContent = t("writing.share");
  setSwitch(shareSwitch, notes?.isPublic === true);
}

function finishWriting() {
  lineField.value = "";
  if (writing.closest(".slip")) liftSlip(book);
}

shareSwitch.id = "share";
byId("sharing").append(shareSwitch);
shareSwitch.addEventListener("click", () => setSwitch(shareSwitch, shareSwitch.getAttribute("aria-checked") !== "true"));
lineField.addEventListener("input", showFree);
byId("write-line").addEventListener("click", layWriting);
byId("put-away").addEventListener("click", () => liftSlip(book));
writing.addEventListener("submit", (event) => {
  event.preventDefault();
  act("note", { text: lineField.value, isPublic: shareSwitch.getAttribute("aria-checked") === "true" });
});
