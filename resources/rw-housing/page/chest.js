// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const chestPicks = { goods: 0, bag: "" };
const takeDeal = setUpDeal("take-deal", {
  submit: "chest.take",
  all: "chest.all",
  run: ({ id }, amount) => order({ action: "take", id, amount }),
});
const putDeal = setUpDeal("put-deal", {
  submit: "chest.put",
  all: "chest.all",
  run: ({ id }, amount) => order({ action: "put", item: id, amount }),
});

let chest = null;

function showGoods(listId, part, rows, empty) {
  const picked = pickFrom(rows, chestPicks[part]);
  chestPicks[part] = picked?.id;
  fill(listId, ...(picked ? rows.map((row) => buildEntry({
    id: `${part}-${row.id}`,
    name: row.name,
    strong: count(row.amount),
    isCurrent: row.id === picked.id,
  }, () => {
    chestPicks[part] = row.id;
    showChest(chest);
  })) : [buildEmpty(empty)]));
  return picked;
}

function showChest(data) {
  chest = data;
  showBookmarks(book, []);
  showSpread(book, "chest");
  writeHead("chest-head", t("chest.title"), t("chest.space", { title: chest.title, used: count(chest.used), max: count(chest.max) }));
  takeDeal.show(showGoods("chest-list", "goods", chest.goods, t("chest.empty")));
  putDeal.show(showGoods("bag-list", "bag", chest.bag.map(({ item, ...row }) => ({ id: item, ...row })), t("chest.bagEmpty")));
}

function leaveChest() {
  chest = null;
  Object.assign(chestPicks, { goods: 0, bag: "" });
  takeDeal.show(null);
  putDeal.show(null);
}
