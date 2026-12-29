// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DRAFT_MS = 1500;

let drafts = new Map();
let writingAt = 0;
let draftTimer = 0;

function essayOf({ id, essay }) {
  return drafts.get(id) ?? essay;
}

function keepDraft() {
  if (!draftTimer) return;
  clearTimeout(draftTimer);
  draftTimer = 0;
  dispatch("draft", { task: writingAt, text: drafts.get(writingAt) });
}

function forgetDrafts() {
  clearTimeout(draftTimer);
  draftTimer = 0;
  writingAt = 0;
  drafts = new Map();
}

function countLetters() {
  const { essayMin, essayMax } = view.rules;
  const { length } = byId("essay-text").value.trim();
  byId("essay-count").textContent = length < essayMin ? plural("essay.missing", essayMin - length) : t("essay.count", { count: length, max: essayMax });
  byId("essay-hand").disabled = !canHand(openTask(writingAt));
}

function openEssay(entry) {
  const field = byId("essay-text");
  writingAt = entry.id;
  writePageHead(byId("essay-head"), t("essay.title"), placeOf(entry));
  byId("essay-question").textContent = entry.question;
  field.maxLength = view.rules.essayMax;
  field.value = essayOf(entry);
  countLetters();
  goTo("open", "essay");
  field.focus({ preventScroll: true });
}

function leaveEssay() {
  keepDraft();
  showOpen();
  goTo("open");
}

byId("essay-text").addEventListener("input", ({ target }) => {
  drafts = new Map([...drafts, [writingAt, target.value]]);
  clearTimeout(draftTimer);
  draftTimer = setTimeout(keepDraft, DRAFT_MS);
  countLetters();
});
byId("essay-back").addEventListener("click", leaveEssay);
byId("essay-hand").addEventListener("click", () => askToHand(openTask(writingAt)));
