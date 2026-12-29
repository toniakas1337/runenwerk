// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

module.exports = {
  permission: "school",
  exemptGroups: ["teacher"],
  calendar: { isOn: true, afterDays: 2, leastDaysLeft: 2, compulsoryOnly: true },
  questions: { tries: 2, pauseMinutes: 10, readFirst: true },
  marks: { shares: [1, 0.8, 0.6, 0.4, 0.2] },
  essay: { min: 200, max: 3000, waitDays: 7 },
  teacher: { questionMax: 300, remarkMax: 300, weeksAhead: 2, leastHours: 12, openMax: 12 },
  points: { byGrade: [3, 2, 1], perWeek: 8 },
  missed: { leastHours: 24 },
  record: { entries: 40 },
  blocked: [],
  notices: true,
};
