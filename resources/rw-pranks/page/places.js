// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SPOT_KINDS = ["shop", "detention", "quiet"];
const SURE_MS = 4000;

function coins(amount) {
  return amount ? plural("coins", amount) : t("coins.free");
}

function showShop({ goods, cash }) {
  const rows = goods.map((good, n) => {
    const offer = build("div", "offer");
    const buy = buildAction(t("shop.buy"), "quiet", () => dispatch({ action: "buy", id: good.id }));
    buy.disabled = cash !== null && cash < good.price;
    offer.append(build("em", "", coins(good.price)), buy);
    return buildRow(good.name, good.text, offer, n);
  });
  const carried = goods.reduce((sum, good) => sum + good.amount, 0);
  writeSheet({ lead: cash === null ? "" : plural("shop.cash", cash), note: carried ? plural("shop.carried", carried) : "", rows, empty: t("empty.shop") });
}

function askTwice(button, run) {
  let timer = 0;
  const calm = button.textContent;
  button.addEventListener("click", () => {
    window.clearTimeout(timer);
    if (button.dataset.sure) {
      run();
      return;
    }
    button.dataset.sure = "yes";
    button.textContent = t("staff.sure");
    timer = window.setTimeout(() => {
      delete button.dataset.sure;
      button.textContent = calm;
    }, SURE_MS);
  });
  return button;
}

function showStaff({ spots, traps, metres }) {
  const tools = SPOT_KINDS.map((kind) => buildAction(t(`staff.place.${kind}`), "quiet", () => dispatch({ action: "place", kind })));
  const clear = buildAction(plural("staff.clear", traps), "", () => dispatch({ action: "clear" }));
  clear.disabled = !traps;
  const rows = spots.map((spot, n) => {
    const remark = spot.metres === null ? t("staff.elsewhere", { area: spot.area }) : plural("staff.away", spot.metres);
    const remove = askTwice(buildAction(t("staff.remove"), "quiet", () => {}), () => dispatch({ action: "remove", id: spot.id }));
    return buildRow(t(`staff.kinds.${spot.kind}`), remark, remove, n);
  });
  writeSheet({ lead: t("staff.lead"), note: plural("staff.around", metres), tools: [...tools, clear], rows, empty: t("empty.staff") });
}

function showDuty({ duty }) {
  byId("standing").hidden = true;
  byId("silver").hidden = false;
  showCupsLeft(duty.done, duty.cups);
  startCup(duty.seconds);
  writeSheet({ lead: plural("duty.left", duty.cups - duty.done), note: t("duty.how"), empty: t("duty.motto", { name: duty.catcher }) });
}
