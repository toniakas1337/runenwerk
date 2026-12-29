// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function plain() {
  return { kind: "open", isEnabled: true };
}

function forbidden(step, spell = "", topic = "") {
  return { kind: "forbidden", step, spell, topic, isEnabled: true };
}

function untested(step, spell) {
  return { ...forbidden(step, spell), isEnabled: false };
}

module.exports = {
  unforgivables: false,
  permissions: { shelves: "world", traces: "school" },
  night: { clock: "real", start: "22:00", end: "06:00" },
  shelves: { limit: 40, reachM: 2.5, maxBooks: 16, mapMarker: false, lyingMinutes: 30 },
  reading: { perNight: 1, restHours: 12, stepByStep: true, plainSeconds: 20 },
  longBooks: { schoolBooks: "own", wordsPerMinute: 350, leastSeconds: 30 },
  trial: { maxMisses: 1, holdSeconds: 2.5, whisperSeconds: 8, graceMs: 1200 },
  steps: {
    1: { sittings: 2, seconds: 60, beats: 3, runes: 3, snapMs: 700 },
    2: { sittings: 3, seconds: 80, beats: 4, runes: 4, snapMs: 600 },
    3: { sittings: 4, seconds: 100, beats: 5, runes: 4, snapMs: 520 },
    4: { sittings: 6, seconds: 120, beats: 6, runes: 5, snapMs: 440 },
  },
  noise: { radiusM: 15, heightM: 4, pauseSeconds: 60, tellsCatchers: true, groups: ["teacher", "prefect"], jobs: ["caretaker"] },
  traces: { entries: 80 },
  books: {
    dittany: plain(),
    horklump: plain(),
    houses: plain(),
    staircases: plain(),
    duelling: plain(),
    owls: plain(),
    register: forbidden(1),
    cutting: forbidden(1, "Diffindo", "diffindo"),
    blasting: forbidden(2, "Confringo", "confringo"),
    shattering: forbidden(2, "Bombarda", "bombarda"),
    cursedfire: forbidden(3, "FiendFyre", "fiendfyre"),
    puppets: forbidden(4, "Imperius"),
    torment: forbidden(4, "Crucio"),
    lastlight: forbidden(4, "AvadaKedavra"),
    silence: untested(1, "Silencio"),
    confusion: untested(2, "Confundo"),
    ropes: untested(2, "Incarcerous"),
    forgetting: untested(3, "Obliviate"),
  },
};
