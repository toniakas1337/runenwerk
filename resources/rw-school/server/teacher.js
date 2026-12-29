// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, tell, tellCharacter } = require("./base.js");
const { Refusal, readChoice, demand } = require("./validate.js");
const { exam } = require("./config.js");
const Curriculum = require("./curriculum.js");
const Standing = require("./standing.js");
const Records = require("./records.js");
const Lesson = require("./lesson.js");
const Practice = require("./practice.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

async function runOf(character) {
  const run = Lesson.runOf(character.id);
  if (!run) throw new Refusal(Locale.text("lesson.noneRunning"));
  if (!(await Records.teaches(character.id, run.lesson.subject))) {
    throw new Refusal(Locale.text("lesson.noLongerTeaching", { subject: Curriculum.subjectName(run.lesson.subject) }));
  }
  return run;
}

function meant(run, characterId) {
  if (characterId === undefined || characterId === null) return [...run.participants.values()];
  const participant = Number.isInteger(characterId) ? run.participants.get(characterId) : null;
  if (!participant) throw new Refusal(Locale.text("lesson.characterNotEnrolled"));
  return [participant];
}

function isReady(participant, teacher) {
  const player = Characters.playerOf(participant.characterId);
  return Lesson.isNear(player, teacher) && !Practice.isBusy(player.id);
}

async function assess(lesson, topic, student, status) {
  const player = Characters.playerOf(student.id);
  if (status === "completed") {
    Lesson.update(lesson.id, student.id, { practice: "completed" });
    await Records.learn(player, student, topic, "lesson", lesson.id);
    tell(player, Locale.text("practice.learned", { topic: topic.name }), "success");
    tellCharacter(lesson.teacherId, Locale.text("practice.completedNotice", { name: student.name }));
    return;
  }
  Lesson.update(lesson.id, student.id, { practice: status === "error" ? Lesson.NONE : "failed" });
  if (status === "error") tell(player, Locale.text("practice.notStarted"), "warning");
  if (status === "failed" || status === "cancelled") {
    tell(player, Locale.text("practice.failed"), "warning");
  }
}

function offer(lesson, topic, participant) {
  const student = { id: participant.characterId, name: participant.name };
  const offered = Practice.forTopic(topic, "lesson");
  const isOpen = Practice.offer(Characters.playerOf(student.id), student, offered, (status) => assess(lesson, topic, student, status));
  if (isOpen) Lesson.update(lesson.id, student.id, { practice: "running" });
  return isOpen;
}

async function releasePractice(character, data) {
  const run = await runOf(character);
  if (!run.lesson.topic) throw new Refusal(Locale.text("practice.freeTitle"));
  const topic = demand(Curriculum.topic(run.lesson.topic), Locale.text("practice.topicGone"));
  const teacher = Characters.playerOf(character.id);
  const near = meant(run, data.characterId).filter((participant) => isReady(participant, teacher));
  const knowers = await Records.knowers(near.map((participant) => participant.characterId), topic.id);
  const started = near
    .filter((participant) => !knowers.includes(participant.characterId))
    .filter((participant) => offer(run.lesson, topic, participant));
  if (!started.length) throw new Refusal(Locale.text("practice.nobodyReady"));
  if (started.length === 1) return Locale.text("practice.releasedOne", { name: started[0].name });
  return Locale.text("practice.releasedMany", { count: started.length });
}

async function grade(character, data) {
  const run = await runOf(character);
  const { lesson } = run;
  if (lesson.kind !== "exam") throw new Refusal(Locale.text("grading.examLessonOnly"));
  const given = demand(readChoice(data.grade, exam.grades), Locale.text("grading.unknownGrade"));
  const participant = Number.isInteger(data.characterId) ? run.participants.get(data.characterId) : null;
  if (!participant) throw new Refusal(Locale.text("lesson.characterNotEnrolled"));
  if (!Lesson.isNear(Characters.playerOf(participant.characterId), Characters.playerOf(character.id))) {
    throw new Refusal(Locale.text("grading.notNear", { name: participant.name }));
  }
  const student = await Records.read(participant.characterId);
  if (!student || student.graduated || student.year !== lesson.year) {
    throw new Refusal(Locale.text("grading.wrongYear", { name: participant.name }));
  }
  const old = await Standing.grade(student.characterId, lesson.subject, lesson.schoolYear, student.year);
  await Standing.writeGrade({
    characterId: student.characterId,
    subject: lesson.subject,
    schoolYear: lesson.schoolYear,
    year: student.year,
    grade: given,
    mistakes: exam.grades.indexOf(given),
    via: "teacher",
    examinerName: character.name,
    attempts: old?.attempts ?? 0,
  });
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}) gives character ${student.characterId} the grade ${given} in ${lesson.subject}`);
  tellCharacter(
    student.characterId,
    Locale.text("grading.received", { teacher: character.name, subject: Curriculum.subjectName(lesson.subject), grade: given }),
    Standing.isPassed(given) ? "success" : "warning",
  );
  return Locale.text("grading.given", { name: participant.name, grade: given });
}

module.exports = { releasePractice, grade };
