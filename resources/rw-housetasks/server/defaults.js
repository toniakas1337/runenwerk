// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

module.exports = {
  week: { day: "sunday", time: "20:00", timeZone: "Europe/Berlin", minDays: 3 },
  draw: { pauseWeeks: 3, seenDays: 28 },
  share: { perWeek: 2 },
  members: { least: 3, activeDays: 14, exemptGroups: ["teacher"], graduates: false },
  duel: { forfeitS: 20 },
  rewards: { goal: 30, best: 20, bestFrom: 0.5 },
  announce: true,
  notices: true,
  permission: "school",
  record: { weeks: 12 },
  tasks: {
    lessons: { counts: "lesson", goal: 1, perDay: 2 },
    topics: { counts: "topic", goal: 1, perDay: 2 },
    brewing: { counts: "potion", goal: 4, perDay: 3 },
    gathering: { counts: "ingredient", goal: 10, perDay: 6 },
    duels: { counts: "duel", goal: 2, perDay: 2 },
    evening: { counts: "evening", goal: 0.25, perDay: 1 },
    letters: { counts: "letter", goal: 2, perDay: 2 },
    reading: { counts: "book", goal: 1, perDay: 1 },
    homework: { counts: "homework", goal: 2, perDay: 2 },
    meals: { counts: "meal", goal: 4, perDay: 2 },
    pets: { counts: "pet", goal: 2, perDay: 1 },
    journeys: { counts: "journey", goal: 2, perDay: 2 },
  },
};
