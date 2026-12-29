// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ID = /^[a-z0-9-]{3,32}$/;
const KINDS = ["textbook", "history", "reference", "story"];
const SUBJECTS = ["charms", "defence", "transfiguration", "potions", "herbology", "flying"];
const SHELVES = ["open", "forbidden"];
const YEARS = 7;
const SCHOOL_CHAPTERS = 8;
const CHAPTERS_MAX = 40;
const ANSWERS = 4;
const LINE_BREAK = /[\r\n]/;

function demand(isRight, text) {
  if (!isRight) throw new Error(text);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readLine(value, where) {
  demand(typeof value === "string" && value.trim() !== "", `${where} is not a text`);
  demand(!LINE_BREAK.test(value), `${where} contains a line break`);
  return value.trim();
}

function readQuestion(question, where) {
  demand(isObject(question), `${where} is not an object`);
  demand(Array.isArray(question.answers) && question.answers.length === ANSWERS, `${where} needs ${ANSWERS} answers`);
  const answers = question.answers.map((answer, index) => readLine(answer, `${where}.answers[${index}]`));
  demand(new Set(answers).size === ANSWERS, `${where} has the same answer twice`);
  demand(Number.isInteger(question.right) && question.right >= 0 && question.right < ANSWERS, `${where}.right is not one of 0 to ${ANSWERS - 1}`);
  return { ask: readLine(question.ask, `${where}.ask`), answers, right: question.right };
}

function readChapter(chapter, where) {
  demand(isObject(chapter), `${where} is not an object`);
  demand(Array.isArray(chapter.text) && chapter.text.length > 0, `${where}.text has no paragraphs`);
  demand(Array.isArray(chapter.questions), `${where}.questions is not a list`);
  return {
    title: readLine(chapter.title, `${where}.title`),
    text: chapter.text.map((paragraph, index) => readLine(paragraph, `${where}.text[${index}]`)),
    questions: chapter.questions.map((question, index) => readQuestion(question, `${where}.questions[${index}]`)),
  };
}

function readBlock(block, where) {
  demand(isObject(block), `the block ${where} is missing`);
  demand(Array.isArray(block.chapters) && block.chapters.length > 0, `${where}.chapters is empty`);
  demand(block.chapters.length <= CHAPTERS_MAX, `${where} has more than ${CHAPTERS_MAX} chapters`);
  return {
    title: readLine(block.title, `${where}.title`),
    author: readLine(block.author, `${where}.author`),
    about: readLine(block.about, `${where}.about`),
    chapters: block.chapters.map((chapter, index) => readChapter(chapter, `${where}.chapters[${index}]`)),
  };
}

function compare(own, first) {
  demand(own.chapters.length === first.chapters.length, "en has another number of chapters than de");
  own.chapters.forEach((chapter, index) => {
    const expected = first.chapters[index].questions.map(({ right }) => right).join();
    demand(chapter.questions.map(({ right }) => right).join() === expected, `en.chapters[${index}] has other questions or right answers than de`);
  });
}

function readBook(raw, name) {
  demand(isObject(raw), "the file holds no object");
  demand(ID.test(raw.id ?? ""), "id is not usable");
  demand(raw.id === name, `id ${raw.id} differs from the file name`);
  demand(KINDS.includes(raw.kind), `kind ${raw.kind} is not known`);
  demand(SHELVES.includes(raw.shelf ?? "open"), `shelf ${raw.shelf} is not known`);
  const isTextbook = raw.kind === "textbook";
  demand(!isTextbook || SUBJECTS.includes(raw.subject), `subject ${raw.subject} is not known`);
  demand(!isTextbook || (Number.isInteger(raw.year) && raw.year >= 1 && raw.year <= YEARS), `year ${raw.year} is not a class`);
  const de = readBlock(raw.de, "de");
  const en = raw.en === undefined ? null : readBlock(raw.en, "en");
  demand(!isTextbook || de.chapters.length === SCHOOL_CHAPTERS, `a textbook needs ${SCHOOL_CHAPTERS} chapters`);
  demand(!isTextbook || de.chapters.every(({ questions }) => questions.length > 0), "a chapter of a textbook has no questions");
  if (en) compare(en, de);
  return { id: raw.id, kind: raw.kind, subject: isTextbook ? raw.subject : null, year: isTextbook ? raw.year : null, shelf: raw.shelf ?? "open", de, en };
}

module.exports = { KINDS, SUBJECTS, readBook };
