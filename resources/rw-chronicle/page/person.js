// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ROMAN = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const GRADUATED = 8;

function roman(number) {
  const [value, letters] = ROMAN.find(([amount]) => amount <= number) ?? [];
  return value ? letters + roman(number - value) : "";
}

function chapterTitle({ schoolYear, year }) {
  if (schoolYear === null) return t("chapters.all");
  if (schoolYear === 0) return t("chapters.before");
  if (year === GRADUATED) return t("chapters.graduated");
  return year ? t(`chapters.year${year}`) : t("chapters.unnamed", { number: schoolYear });
}

function showOwner({ name, house }) {
  const hasCrest = Boolean(house) && Boolean(byId(`crest-${house}`));
  if (house) book.dataset.house = house;
  else delete book.dataset.house;
  byId("owner").textContent = name;
  byId("belongs").textContent = house ? t("belongs", { house: t(`houses.${house}`) }) : t("noHouse");
  byId("emblem").replaceChildren(...(hasCrest ? [buildCrest(house)] : []));
}

function buildChapter(entry, index) {
  const isCurrent = entry.schoolYear === current.chapter;
  const row = buildEntry({
    id: `chapter-${entry.schoolYear}`,
    name: chapterTitle(entry),
    value: plural("contentsAmount", entry.amount),
    isCurrent,
  }, () => {
    if (entry.schoolYear !== current.chapter) act("turn", { schoolYear: entry.schoolYear });
  });
  row.prepend(build("span", "chapter-number", roman(index + 1)));
  return row;
}

function showChapters({ chapters }) {
  refill(byId("chapters"), chapters.map(buildChapter));
  byId("no-chapters").hidden = chapters.length > 0;
}

function findChapter() {
  byId("chapters").querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
}

function showMilestones({ year, hasGraduated, spells, duels, duelsWon, days }) {
  const amount = (count) => count.toLocaleString(textCode);
  const rows = [
    [plural("milestones.spells", spells), amount(spells)],
    [plural("milestones.duels", duels), duels ? t("milestones.won", { duels: amount(duels), count: amount(duelsWon) }) : amount(0)],
    [plural("milestones.days", days), amount(days)],
  ];
  const school = hasGraduated ? [t("milestones.school"), t("milestones.graduated")] : [t("milestones.year"), String(year)];
  const all = year ? [school, ...rows] : rows;
  byId("milestones").replaceChildren(...all.map(([name, value]) => buildSlimLine(name, value)));
}

function showPerson(view) {
  showOwner(view.owner);
  showChapters(view);
  showMilestones(view.milestones);
  findChapter();
}
