// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const wish = { what: "kind", kind: "", look: 0, treats: 1 };

const adoption = buildField("fields.name", "shop.buy", buyAnimal);

let shopData = null;

function wishedKind() {
  return shopData.kinds.find(({ id }) => id === wish.kind) ?? shopData.kinds[0];
}

function tryOn() {
  const { id, looks } = wishedKind();
  if (!shopData.pet) order({ action: "try", kind: id, look: looks[wish.look] });
}

function chooseKind(id) {
  Object.assign(wish, { what: "kind", kind: id, look: 0 });
  adoption.complain("");
  showShop(shopData);
  tryOn();
}

function chooseOther(what) {
  wish.what = what;
  showShop(shopData);
}

function turnLook(step) {
  const { looks } = wishedKind();
  wish.look = (wish.look + step + looks.length) % looks.length;
  showShop(shopData);
  tryOn();
}

function changeTreats(step) {
  wish.treats = Math.max(1, Math.min(shopData.treat.max, wish.treats + step));
  showShop(shopData);
}

function buyAnimal(text) {
  const kind = wishedKind();
  const { name, error } = readName(text, shopData.name);
  if (error) adoption.complain(error);
  else order({ action: "buy", kind: kind.id, look: kind.looks[wish.look], name, price: kind.price });
}

function askHandBack() {
  const { name, refund } = shopData.pet;
  const text = t("shop.handBackSure", { name, coins: coins(refund) });
  askOnSlip(book, { side: "left", title: t("shop.handBack", { name }), text, yes: t("shop.handBackDo"), no: t("back") }, () => order({ action: "handBack" }));
}

function showGood({ name, price = "", kind = "", text = "", note = "", isWarning = false }) {
  put("good-name", name);
  put("good-price", price);
  put("good-text", text);
  put("good-note", note);
  byId("good-note").classList.toggle("reason", isWarning);
  byId("good-picture").toggleAttribute("hidden", !kind);
  if (kind) drawAnimal(byId("good-picture"), kind);
}

function showKind({ cash, pet, name }) {
  const kind = wishedKind();
  if (!kind) {
    showGood({ name: t("shop.empty"), kind: "paw" });
    return;
  }
  const isTooDear = !pet && cash < kind.price;
  const note = pet ? t("shop.already", { name: pet.name }) : "";
  wish.look = Math.min(wish.look, kind.looks.length - 1);
  showGood({ name: kind.name, price: coins(kind.price), kind: kind.id, text: kind.text, note: isTooDear ? t("shop.tooDear") : note, isWarning: isTooDear });
  byId("looks").hidden = kind.looks.length < 2;
  byId("look").textContent = t("shop.look", { number: wish.look + 1, count: kind.looks.length });
  adoption.entry.maxLength = name.max;
  byId("adoption").hidden = Boolean(pet) || isTooDear;
}

function showTreats({ treat, cash }) {
  const price = wish.treats * treat.price;
  const isTooDear = cash < price;
  showGood({ name: treat.name, price: coins(treat.price), kind: "paw", text: t("shop.treatHint"), note: isTooDear ? t("shop.tooDear") : "", isWarning: true });
  byId("treats").hidden = false;
  byId("treat-count").textContent = `${wish.treats} ×`;
  byId("treat-price").textContent = t("shop.total", { coins: coins(price) });
  byId("treat-less").disabled = wish.treats <= 1;
  byId("treat-more").disabled = wish.treats >= treat.max;
  byId("treat-buy").disabled = isTooDear;
}

function showOwn({ pet }) {
  const isAway = pet.state === "post";
  const { name } = pet;
  showGood({ name, kind: pet.kind, price: pet.kindName, text: t(`states.${pet.state}`, { name }), note: isAway ? "" : t("shop.handBackHint", { name, coins: coins(pet.refund) }) });
  byId("hand-back").hidden = false;
  byId("hand-back").disabled = isAway;
}

function buildGoods({ kinds, treat, pet }) {
  const picked = wish.what === "kind" ? wishedKind()?.id : "";
  const animals = kinds.map(({ id, name, price }) => buildEntry({ id: `kind-${id}`, name, value: coins(price), isCurrent: id === picked }, () => chooseKind(id)));
  const rows = [...animals, build("h3", "page-sub", t("shop.food")), buildEntry({ id: "treat", name: treat.name, value: coins(treat.price), isCurrent: wish.what === "treat" }, () => chooseOther("treat"))];
  if (!pet) return rows;
  return [...rows, build("h3", "page-sub", t("shop.own")), buildEntry({ id: "own", name: pet.name, remark: pet.kindName, isCurrent: wish.what === "own" }, () => chooseOther("own"))];
}

const GOODS = { kind: showKind, treat: showTreats, own: showOwn };

function showShop(data) {
  shopData = data;
  if (wish.what === "own" && !data.pet) wish.what = "kind";
  if (!data.pet) liftSlip(book);
  put("shop-title", data.title);
  put("purse", t("shop.purse", { coins: coins(data.cash) }));
  refill(byId("goods"), buildGoods(data));
  for (const id of ["looks", "treats", "adoption", "hand-back"]) byId(id).hidden = true;
  GOODS[wish.what](data);
  showBookmarks(book, []);
  showSpread(book, "shop");
}

function settleShop({ pet: before }, { pet }) {
  if (!before && pet) {
    wish.what = "own";
    adoption.set("");
  }
}

function leaveShop() {
  shopData = null;
  adoption.set("");
  Object.assign(wish, { what: "kind", kind: "", look: 0, treats: 1 });
}

byId("adoption").append(adoption.part);
byId("look-back").addEventListener("click", () => turnLook(-1));
byId("look-forward").addEventListener("click", () => turnLook(1));
byId("treat-less").addEventListener("click", () => changeTreats(-1));
byId("treat-more").addEventListener("click", () => changeTreats(1));
byId("treat-buy").addEventListener("click", () => order({ action: "treats", amount: wish.treats }));
byId("hand-back").addEventListener("click", askHandBack);
walkByArrows(byId("goods"), ".entry");
