// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpJobs = Imports.get("hmp-jobs");

const MANAGE = "employees.manage";

function shapeJob(job) {
  return {
    id: job.id,
    module: job.resource,
    name: job.label,
    grades: job.grades.map((grade) => ({ grade: grade.level, name: grade.label, salary: grade.salary ?? 0 })),
  };
}

function contextFor({ module, reason }) {
  return { resource: module, reason };
}

function register({ id, module, name, grades, payIntervalMs }) {
  return HmpJobs.jobs.register({
    id,
    resource: module,
    label: name,
    grades: grades.map((row) => ({
      level: row.grade,
      label: row.name,
      salary: row.salary,
      permissions: row.canManage ? [MANAGE] : [],
    })),
    payroll: { intervalMs: payIntervalMs, requireDuty: true, source: "system" },
  });
}

function get(id) {
  const job = HmpJobs.jobs.get(id);
  return job ? shapeJob(job) : null;
}

function list(module) {
  return HmpJobs.jobs.list(module).map(shapeJob);
}

async function positions(target) {
  const all = await HmpJobs.employment.list(target);
  return all
    .filter((position) => position.status === "employed")
    .map((position) => ({ job: position.jobId, grade: position.grade, primary: position.active, characterId: position.characterId }));
}

function onDuty(player, jobId) {
  return HmpJobs.duty.isOnDuty(player, jobId);
}

async function toggleDuty(player, jobId) {
  return Boolean(await HmpJobs.duty.toggle(player, jobId));
}

async function hire(characterId, jobId, grade, context) {
  await HmpJobs.employment.hire(characterId, jobId, grade, contextFor(context));
}

async function setGrade(characterId, jobId, grade, context) {
  await HmpJobs.employment.setGrade(characterId, jobId, grade, contextFor(context));
}

async function dismiss(characterId, jobId, context) {
  await HmpJobs.employment.fire(characterId, jobId, contextFor(context));
}

module.exports = { register, get, list, positions, onDuty, toggleDuty, hire, setGrade, dismiss };
