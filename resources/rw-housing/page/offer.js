// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function canAfford({ rent, balance, cash, takesPouch }) {
  return balance >= rent || (takesPouch && cash >= rent);
}

function obstacleOf(offer) {
  return offer.obstacle || (canAfford(offer) ? "" : t("offer.noMoney"));
}

function termTexts({ terms, takesPouch }) {
  return [
    t("offer.paying", { days: daysText(terms.days) }),
    takesPouch && t("offer.pouch"),
    t("offer.grace", { days: daysText(terms.graceDays) }),
    t("offer.goods"),
    t("offer.notice"),
  ].filter(Boolean);
}

function showOffer(offer) {
  const obstacle = obstacleOf(offer);
  showBookmarks(book, []);
  showSpread(book, "offer");
  writeHead("offer-head", offer.title, t("offer.isFree", { kind: offer.kind }));
  fill("offer-facts", ...buildFacts([
    [t("facts.rent"), rentText(offer.rent, offer.terms.days)],
    [t("facts.chest"), t("facts.pieces", { pieces: count(offer.pieces) })],
    [t("facts.keys"), plural("facts.keyCount", offer.keys)],
  ]).children);
  fill("offer-terms", ...termTexts(offer).map((text) => build("p", "term", text)));
  fill("offer-bill", buildBillRow(t("offer.account"), coins(offer.balance)), buildBillRow(t("offer.cash"), coins(offer.cash)), buildBillRow(t("offer.first"), coins(offer.rent), true));
  byId("obstacle").textContent = obstacle;
  byId("obstacle").hidden = !obstacle;
  fill("offer-deeds", ...(obstacle ? [] : [buildDeed("rent", t("offer.rent"), () => order({ action: "rent", id: offer.id, rent: offer.rent }), "button")]));
}

byId("offer-facts").after(buildPageSigil(4));
