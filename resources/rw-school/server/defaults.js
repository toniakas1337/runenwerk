// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WINDOW = [140, 100];
const STROKE = 44;

function spell(subject, year, name) {
  return { id: name.toLowerCase(), kind: "spell", subject, year, spell: name };
}

function recipe(year, id, item) {
  return { id, kind: "recipe", subject: "potions", year, item };
}

function herb(year, id) {
  return { id, kind: "knowledge", subject: "herbology", year };
}

const CURRICULUM = [
  spell("charms", 1, "Revelio"),
  spell("charms", 1, "Levioso"),
  spell("charms", 2, "Accio"),
  spell("charms", 2, "Reparo"),
  spell("charms", 3, "Incendio"),
  spell("charms", 3, "Wingardium"),
  spell("charms", 4, "Glacius"),
  spell("charms", 4, "Alohomora"),
  spell("charms", 5, "ArrestoMomentum"),
  spell("charms", 5, "Disillusionment"),
  spell("charms", 6, "Alohomora_L2"),
  spell("charms", 7, "Alohomora_L3"),
  spell("defence", 1, "Flipendo"),
  spell("defence", 2, "Expelliarmus"),
  spell("defence", 3, "Depulso"),
  spell("defence", 3, "Descendo"),
  spell("defence", 4, "Diffindo"),
  spell("defence", 5, "Confringo"),
  spell("defence", 5, "Petrificus"),
  spell("defence", 6, "Bombarda"),
  spell("transfiguration", 3, "Transformation"),
  spell("dark_arts", 6, "FiendFyre"),
  recipe(1, "recipe_wiggenweld", "WoundCleaning"),
  recipe(3, "recipe_edurus", "Edurus"),
  recipe(5, "recipe_maxima", "Maxima"),
  herb(1, "herb_dittany"),
  herb(2, "herb_mandrake"),
  herb(3, "herb_chomping_cabbage"),
  herb(4, "herb_venomous_tentacula"),
  { id: "broom_flight", kind: "flight", subject: "flying", year: 1 },
];

const PATHS = [
  {
    id: "bolt",
    path: [[250, 160], [700, 330], [360, 560], [790, 860]],
    checkpoints: [
      { at: 0.34, button: 1, window: WINDOW },
      { at: 0.63, button: 2, window: WINDOW },
    ],
    finalButton: 2,
    stroke: STROKE,
  },
  {
    id: "crown",
    path: [[160, 800], [330, 300], [512, 640], [694, 300], [864, 800]],
    checkpoints: [
      { at: 0.29, button: 1, window: WINDOW },
      { at: 0.5, button: 2, window: WINDOW },
      { at: 0.71, button: 3, window: WINDOW },
    ],
    finalButton: 1,
    stroke: STROKE,
  },
  {
    id: "wave",
    path: [
      [130, 512], [162, 435], [194, 371], [226, 327], [257, 312], [289, 327], [321, 371], [353, 435],
      [385, 512], [416, 589], [448, 653], [480, 697], [512, 712], [544, 697], [576, 653], [608, 589],
      [639, 512], [671, 435], [703, 371], [735, 327], [767, 312], [798, 327], [830, 371], [862, 435],
      [894, 512],
    ],
    checkpoints: [
      { at: 0.2, button: 1, window: WINDOW },
      { at: 0.5, button: 2, window: WINDOW },
      { at: 0.8, button: 3, window: WINDOW },
    ],
    finalButton: 3,
    stroke: STROKE,
  },
  {
    id: "spiral",
    path: [
      [562, 512], [567, 530], [565, 550], [555, 571], [537, 589], [512, 601], [482, 604], [451, 596],
      [421, 578], [398, 549], [384, 512], [383, 470], [396, 428], [423, 390], [463, 361], [512, 346],
      [566, 347], [619, 365], [665, 401], [700, 451], [717, 512], [714, 578], [690, 642], [646, 697],
      [585, 736], [512, 756], [434, 751], [360, 722], [296, 669], [251, 597], [230, 512], [236, 422],
      [271, 337], [332, 265], [415, 214], [512, 191], [614, 199], [710, 240], [791, 310], [847, 403],
      [872, 512],
    ],
    checkpoints: [
      { at: 0.2, button: 1, window: WINDOW },
      { at: 0.45, button: 2, window: WINDOW },
      { at: 0.7, button: 3, window: WINDOW },
      { at: 0.88, button: 4, window: WINDOW },
    ],
    finalButton: 4,
    stroke: STROKE,
  },
  {
    id: "eight",
    path: [
      [512, 512], [576, 449], [638, 395], [695, 360], [745, 347], [786, 360], [817, 395], [836, 449],
      [842, 512], [836, 575], [817, 629], [786, 664], [745, 677], [695, 664], [638, 629], [576, 575],
      [512, 512], [448, 449], [386, 395], [329, 360], [279, 347], [238, 360], [207, 395], [188, 449],
      [182, 512], [188, 575], [207, 629], [238, 664], [279, 677], [329, 664], [386, 629], [448, 575],
      [512, 512],
    ],
    checkpoints: [
      { at: 0.25, button: 1, window: WINDOW },
      { at: 0.5, button: 2, window: WINDOW },
      { at: 0.75, button: 3, window: WINDOW },
    ],
    finalButton: 2,
    stroke: STROKE,
  },
  {
    id: "hook",
    path: [
      [380, 140], [380, 600], [385, 641], [401, 680], [427, 713], [460, 739], [499, 755], [540, 760],
      [581, 755], [620, 739], [653, 713], [679, 680], [695, 641], [700, 600], [700, 430],
    ],
    checkpoints: [
      { at: 0.4, button: 1, window: WINDOW },
      { at: 0.72, button: 2, window: WINDOW },
    ],
    finalButton: 1,
    stroke: STROKE,
  },
  {
    id: "loop",
    path: [
      [144, 540], [166, 605], [203, 663], [254, 710], [314, 740], [380, 750], [446, 740], [506, 710],
      [557, 663], [595, 605], [616, 540], [621, 475], [610, 417], [586, 370], [551, 340], [512, 330],
      [473, 340], [438, 370], [414, 417], [403, 475], [408, 540], [429, 605], [467, 663], [518, 710],
      [578, 740], [644, 750], [710, 740], [770, 710], [821, 663], [858, 605], [880, 540],
    ],
    checkpoints: [
      { at: 0.22, button: 1, window: WINDOW },
      { at: 0.5, button: 2, window: WINDOW },
      { at: 0.78, button: 3, window: WINDOW },
    ],
    finalButton: 3,
    stroke: STROKE,
  },
];

module.exports = {
  key: "f8",
  schoolYear: { start: "2027-01-04", weeks: 8, termWeeks: 4, examDays: 7 },
  promotion: { lessonsPerTerm: 2, passed: ["O", "E", "A"] },
  homework: { weight: 0.25, maxSteps: 1, least: 2 },
  lesson: {
    durations: [30, 45, 60, 90],
    maxSeats: 30,
    planAheadDays: 14,
    earlyMin: 10,
    lateMin: 30,
    overrunMin: 30,
    nearM: 25,
    tickS: 30,
    presentMin: 10,
    minDurationMin: 15,
    teacherAwayMin: 5,
  },
  difficulty: { lesson: 8, selfStudy: 4, exam: 4 },
  practice: { minS: 4 },
  selfStudy: { rounds: 3, attemptsPerDay: 3 },
  exam: { rounds: 5, attempts: 2, grades: ["O", "E", "A", "M", "S", "T"] },
  flying: { subject: "flying", loanBroom: "BroomFlyingClass1", ownBroom: "BroomFlyingClass1", fromYear: 2 },
  rooms: [
    { id: "charms_classroom" },
    { id: "defence_classroom" },
    { id: "transfiguration_classroom" },
    { id: "potions_dungeon" },
    { id: "greenhouses" },
    { id: "flying_lawn" },
    { id: "great_hall" },
    { id: "library" },
  ],
  subjects: [
    { id: "charms", compulsory: true },
    { id: "defence", compulsory: true },
    { id: "transfiguration", compulsory: true },
    { id: "potions", compulsory: true },
    { id: "herbology", compulsory: true },
    { id: "flying", compulsory: true },
    { id: "dark_arts", compulsory: false, secret: true },
  ],
  topics: CURRICULUM,
  paths: PATHS,
};
