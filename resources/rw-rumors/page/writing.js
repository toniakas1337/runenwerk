// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HANDWRITINGS = ["neat", "hasty", "block"];

function buildHands(onChoose) {
  const row = build("div", "choice-row hands");
  const choose = (hand) => {
    for (const pick of row.querySelectorAll(".button")) pick.setAttribute("aria-pressed", String(pick.dataset.hand === hand));
    onChoose(hand);
  };
  row.append(build("span", "caption", t("writing.hand")), ...HANDWRITINGS.map((hand) => {
    const pick = buildSlipButton(`button quiet hand-${hand}`, t(`hands.${hand}`), () => choose(hand));
    pick.dataset.hand = hand;
    return pick;
  }));
  return { row, choose };
}

function writingFields(kind) {
  const text = { name: "text", label: " ", isLong: true, max: limits[kind], sendsOnEnter: kind === "rumor" };
  return kind === "notice" ? [{ name: "title", label: t("writing.title"), max: limits.title }, text] : [text];
}

function checkWriting(values) {
  const missing = ["title", "text"].find((name) => values[name] === "");
  return missing ? { name: missing, text: t(`writing.no.${missing}`) } : null;
}

function buildWriting(kind, action) {
  let hand = HANDWRITINGS[0];
  let isSigned = false;
  const form = buildForm({ fields: writingFields(kind), submit: t(`writing.${kind}.submit`), check: checkWriting }, (values) => order({ action, ...values, hand, isSigned }));
  const { text } = form.inputs;
  const honesty = build("p", "remark honesty");
  const signature = buildSwitch(t("writing.sign"));
  const hands = buildHands((chosen) => {
    hand = chosen;
    for (const input of Object.values(form.inputs)) input.dataset.hand = hand;
  });

  function count() {
    text.previousElementSibling.textContent = t(`writing.${kind}.text`, { left: limits[kind] - text.value.length });
  }

  function sign(wanted) {
    isSigned = wanted;
    setSwitch(signature, wanted);
    honesty.textContent = t(wanted ? "writing.signed" : "writing.anonymous");
  }

  function reset() {
    for (const input of Object.values(form.inputs)) input.value = "";
    sign(false);
    count();
  }

  if (kind !== "rumor") {
    hands.choose(hand);
    form.el.querySelector(".input-error").before(hands.row, signature);
  }
  form.el.classList.add("writing");
  form.el.querySelector(".input-error").before(honesty);
  text.addEventListener("input", count);
  signature.addEventListener("click", () => sign(!isSigned));
  reset();
  return { el: form.el, reset, focus: form.focus };
}
