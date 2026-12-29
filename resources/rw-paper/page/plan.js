// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function buildStep(id, step, isDisabled) {
  const key = step < 0 ? "plan.up" : "plan.down";
  const arrow = build("button", `leaf-arrow ${step < 0 ? "up" : "down"}`);
  arrow.type = "button";
  arrow.disabled = isDisabled;
  arrow.dataset.key = `${key}-${id}`;
  arrow.setAttribute("aria-label", t(key));
  arrow.addEventListener("click", () => order({ action: "move", id, step }));
  return arrow;
}

function buildPlacedRow(article, index, { length }) {
  const { id, headline, sectionName } = article;
  const out = buildAction("button quiet", "plan.unplace", () => order({ action: "unplace", id }));
  out.dataset.key = `out-${id}`;
  const remark = index ? `${sectionName}, ${signedBy(article)}` : t("plan.lead", { signed: signedBy(article) });
  return buildLine({ name: headline, remark }, buildStep(id, -1, index === 0), buildStep(id, 1, index === length - 1), out);
}

function buildFreeRow(article, isFull) {
  const { id, headline, sectionName, length } = article;
  const into = buildAction("button quiet", "plan.place", () => order({ action: "place", id }), isFull);
  into.dataset.key = `in-${id}`;
  return buildLine({ name: headline, remark: `${sectionName}, ${signedBy(article)}, ${plural("plan.length", length, { amount: length.toLocaleString(textCode) })}` }, into);
}

function planObstacle({ placed, min, waitHours, hasChief }) {
  if (!hasChief) return t("plan.noChief");
  if (!current.rights.canPublish) return t("plan.onlyChief");
  if (placed.length < min) return plural("plan.missing", min - placed.length);
  return waitHours ? plural("plan.wait", waitHours) : "";
}

function askPublish() {
  const { number, stamp } = current.data;
  const text = t(current.paper.isShownOutside ? "plan.sureOutside" : "plan.sure");
  askOnSlip(book, { side: "right", title: t("plan.publishTitle", { number }), text, yes: t("plan.publishDo"), no: t("back") }, () => order({ action: "publish", stamp }));
}

function showPlan(data) {
  const { number, placed, free, min, max, fee, isStandingIn } = data;
  const obstacle = planObstacle(data);
  put("plan-title", t("issues.number", { number }));
  put("plan-hint", [t("plan.hint", { min, max }), fee.amount && fee.articlesPerAuthor ? plural("plan.fee", fee.amount) : ""].filter(Boolean).join(" "));
  put("plan-wait", obstacle || (isStandingIn ? t("plan.standingIn") : ""));
  fillList("plan-list", placed.map(buildPlacedRow), t("plan.none"));
  fillList("free-list", free.map((article) => buildFreeRow(article, placed.length >= max)), t("plan.noFree"));
  byId("plan-publish").hidden = !current.rights.canPublish;
  byId("plan-publish").disabled = Boolean(obstacle);
  byId("plan-preview").disabled = !placed.length;
}

byId("plan-publish").addEventListener("click", askPublish);
byId("plan-preview").addEventListener("click", () => order({ action: "preview" }));
