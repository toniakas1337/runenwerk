// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { subjects, topics, rooms, paths } = require("./config.js");

const topicById = new Map(topics.map((entry) => [entry.id, entry]));
const subjectById = new Map(subjects.map((entry) => [entry.id, entry]));
const roomById = new Map(rooms.map((entry) => [entry.id, entry]));

function subject(id) {
  return subjectById.get(id) ?? null;
}

function subjectName(id) {
  return subjectById.get(id)?.name ?? String(id);
}

function roomName(id) {
  return roomById.get(id)?.name ?? String(id);
}

function roomList() {
  return rooms.map(({ id, name }) => ({ id, name }));
}

function topic(id) {
  return topicById.get(id) ?? null;
}

function topicsOf(subjectId, year) {
  return topics.filter((entry) => entry.subject === subjectId && entry.year === year);
}

function topicsOfSubject(subjectId) {
  return topics.filter((entry) => entry.subject === subjectId);
}

function topicsOfYear(year) {
  return topics.filter((entry) => entry.year === year);
}

function isCompulsory(subjectId, year) {
  return subjectById.get(subjectId)?.compulsory === true && topicsOf(subjectId, year).length > 0;
}

function isSecret(subjectId) {
  return subjectById.get(subjectId)?.secret === true;
}

function subjectsOfYear(year) {
  const taught = subjects.filter((entry) => topicsOf(entry.id, year).length > 0);
  return [...taught.filter((entry) => entry.compulsory), ...taught.filter((entry) => !entry.compulsory)];
}

function offered(year) {
  const list = year === undefined ? subjects : subjectsOfYear(year);
  return list.map(({ id, name, compulsory, secret }) => ({ id, name, isCompulsory: compulsory === true, isSecret: secret === true }));
}

function compulsorySubjects(year) {
  return subjects.filter((entry) => isCompulsory(entry.id, year));
}

function checksum(text) {
  return [...text].reduce((sum, character) => sum + character.charCodeAt(0), 0);
}

function pathFor(topicId) {
  return paths[checksum(topicId) % paths.length];
}

function pathInTurn(subjectId, round) {
  return paths[(checksum(subjectId) + round) % paths.length];
}

module.exports = {
  subject,
  subjectName,
  roomName,
  roomList,
  topic,
  topicsOf,
  topicsOfSubject,
  topicsOfYear,
  isCompulsory,
  isSecret,
  subjectsOfYear,
  offered,
  compulsorySubjects,
  pathFor,
  pathInTurn,
};
