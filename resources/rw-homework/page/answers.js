// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let quiz = null;

function isSameSheet(before, { task, questions }) {
  return before?.task === task && !before.marks && JSON.stringify(before.questions) === JSON.stringify(questions);
}

function beginQuiz({ task, questions }) {
  quiz = isSameSheet(quiz, { task, questions }) ? quiz : { task, questions, picks: questions.map(() => null), at: 0, marks: null };
  showQuiz();
  goTo("open", "quiz");
}

function pick(answer) {
  const picks = quiz.picks.map((before, index) => (index === quiz.at ? answer : before));
  const next = picks.indexOf(null, quiz.at + 1);
  quiz = { ...quiz, picks, at: next < 0 ? quiz.at : next };
  showQuiz();
}

function markText(index) {
  if (quiz.marks) return t(quiz.marks[index] ? "quiz.right" : "quiz.wrong");
  return quiz.picks[index] === null ? t("quiz.missing") : "";
}

function buildQuestion({ ask, answers }, index) {
  const picked = quiz.picks[index];
  const entry = buildEntry({ id: `ask-${index}`, front: index + 1, name: ask, remark: picked === null ? "" : answers[picked], value: markText(index), isCurrent: index === quiz.at }, () => {
    quiz = { ...quiz, at: index };
    showQuiz();
  });
  if (quiz.marks) entry.classList.add(quiz.marks[index] ? "right" : "wrong");
  return entry;
}

function buildAnswer(text, index) {
  const button = buildSlipButton("answer", "", () => pick(index));
  button.dataset.key = `answer-${index}`;
  button.setAttribute("role", "radio");
  button.setAttribute("aria-checked", String(quiz.picks[quiz.at] === index));
  button.append(build("i", "ringlet"), build("span", "", text));
  return button;
}

function buildCard() {
  const { ask, answers } = quiz.questions[quiz.at];
  const group = build("div", "answers");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", ask);
  group.append(...answers.map(buildAnswer));
  return [build("p", "caption", t("quiz.number", { number: quiz.at + 1, count: quiz.questions.length })), build("h2", "ask", ask), buildScroll(group)];
}

function resultText(entry) {
  if (quiz.marks.every(Boolean)) return t("quiz.full");
  if (!entry?.triesLeft) return t("quiz.over");
  return t("quiz.retry", { time: clockAt(pauseEnd(entry)) });
}

function buildResult() {
  const right = quiz.marks.filter(Boolean).length;
  return [
    build("h2", "outcome", t("quiz.result", { right, count: quiz.marks.length })),
    build("p", "outcome-text", resultText(openTask(quiz.task))),
    buildActions(buildSlipButton("button", t("quiz.toTask"), leaveQuiz)),
  ];
}

function showQuiz() {
  const entry = openTask(quiz.task);
  writePageHead(byId("quiz-head"), t("quiz.title"), entry?.chapterTitle);
  refill(byId("quiz-list"), quiz.questions.map(buildQuestion));
  byId("quiz-submit").disabled = quiz.picks.includes(null);
  byId("quiz-submit").hidden = Boolean(quiz.marks);
  refill(byId("quiz-card"), quiz.marks ? buildResult() : buildCard());
}

function takeResult({ task, marks }) {
  if (quiz?.task !== task) return;
  quiz = { ...quiz, marks };
  if (marks.every(Boolean)) sealBurst(book);
  showQuiz();
}

function leaveQuiz() {
  if (quiz?.marks) quiz = null;
  showOpen();
  goTo("open");
}

walkByArrows(byId("quiz-list"), ".entry");
walkByArrows(byId("quiz-card"), ".answer");
byId("quiz-back").addEventListener("click", leaveQuiz);
byId("quiz-submit").addEventListener("click", () => order("answer", { task: quiz.task, picks: quiz.picks }));
