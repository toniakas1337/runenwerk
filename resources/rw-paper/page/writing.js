// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SAVE_MS = 1500;
const SAVE_AGAIN_MS = 4000;

let writer = null;
let saveTimer = 0;
let saveNumber = 0;

function writtenText() {
  return {
    id: writer.id,
    section: writer.section,
    headline: byId("write-headline").value,
    body: byId("write-body").value,
    penName: byId("write-pen").value,
  };
}

function showSaved(key) {
  byId("write-saved").textContent = key ? t(key) : "";
}

function showCount() {
  const { bodyMin, bodyMax } = current.limits.article;
  const { length } = byId("write-body").value.trim();
  const [amount, max] = [length, bodyMax].map((count) => count.toLocaleString(textCode));
  byId("write-count").textContent = length < bodyMin ? plural("write.missing", bodyMin - length) : t("write.count", { amount, max });
}

function saveDraft() {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  if (!writer?.isDirty || writer.isCorrection) return;
  saveNumber += 1;
  writer = { ...writer, isDirty: false };
  const draft = { ...writtenText(), seq: saveNumber };
  if (inGame) toGame("draft", draft);
  else window.setTimeout(() => takeSaved({ id: draft.id, seq: draft.seq, isSaved: true }), SAVE_MS / 10);
}

function planSaving(delay) {
  if (!saveTimer) saveTimer = window.setTimeout(saveDraft, delay);
}

function takeSaved({ id, seq, isSaved }) {
  if (writer?.id !== id || writer.isCorrection || seq !== saveNumber) return;
  if (!isSaved) {
    writer = { ...writer, isDirty: true };
    planSaving(SAVE_AGAIN_MS);
  }
  if (isSaved && writer.isDirty) return;
  showSaved(isSaved ? "write.saved" : "write.notSaved");
}

function noteWriting() {
  if (!writer) return;
  writer = { ...writer, isDirty: true };
  showCount();
  if (writer.isCorrection) return;
  showSaved("write.saving");
  planSaving(SAVE_MS);
}

function markSection() {
  for (const level of byId("write-sections").children) level.setAttribute("aria-checked", String(level.dataset.section === writer.section));
}

function buildSectionChoice({ id, name }) {
  const level = buildLevel(name, "");
  level.dataset.section = id;
  level.addEventListener("click", () => {
    writer = { ...writer, section: id };
    markSection();
    noteWriting();
  });
  return level;
}

function honestNote(penName) {
  const key = penName.editorsSeeAuthor ? "write.honest" : "write.honestHidden";
  return current.paper.isShownOutside ? `${t(key)} ${t("write.outside")}` : t(key);
}

function openWriter(article, name, isCorrection = false) {
  const { article: limits, penName } = current.limits;
  writer = { id: article.id, revision: article.revision, section: article.section, isCorrection, isDirty: false };
  put("write-title", t(isCorrection ? "write.correctTitle" : "write.title"));
  put("write-remark", article.remark && !isCorrection ? t("write.remark", { remark: article.remark }) : "");
  Object.assign(byId("write-headline"), { value: article.headline, maxLength: limits.headlineMax });
  Object.assign(byId("write-body"), { value: article.body, maxLength: limits.bodyMax });
  Object.assign(byId("write-pen"), { value: article.penName ?? "", maxLength: penName.max, placeholder: name });
  byId("write-sections").replaceChildren(...current.sections.map(buildSectionChoice));
  byId("write-byline").hidden = isCorrection || !penName.isAllowed;
  byId("write-honest").textContent = honestNote(penName);
  byId("write-submit").textContent = t(isCorrection ? "write.keepCorrection" : "write.submit");
  markSection();
  showCount();
  showSaved("");
  showSpread(book, current.section, "write");
  byId("write-body").scrollTop = 0;
  byId(article.headline ? "write-body" : "write-headline").focus({ preventScroll: true });
}

function closeWriter() {
  saveDraft();
  writer = null;
}

function finishWriting(next) {
  closeWriter();
  render(current);
  next();
}

function leaveWriter(next) {
  if (writer.isCorrection && writer.isDirty) {
    askOnSlip(book, { side: "left", title: t("write.dropTitle"), text: t("write.dropText"), yes: t("write.dropDo"), no: t("write.dropNot") }, () => finishWriting(next));
    return;
  }
  finishWriting(next);
}

function returnFromWriter() {
  const { id } = writer;
  leaveWriter(() => choose(id));
}

function sendWriting(event) {
  event.preventDefault();
  if (!writer || isBookBusy(book)) return;
  const { isCorrection, revision } = writer;
  if (!isCorrection) saveDraft();
  order(isCorrection ? { ...writtenText(), action: "correct", revision } : { ...writtenText(), action: "submit" });
}

for (const id of ["write-headline", "write-body", "write-pen"]) byId(id).addEventListener("input", noteWriting);
walkByArrows(byId("write-sections"), ".level");
byId("write-back").addEventListener("click", returnFromWriter);
byId("write-form").addEventListener("submit", sendWriting);
