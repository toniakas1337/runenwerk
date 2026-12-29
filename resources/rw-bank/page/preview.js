// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_REPLY_MS = 260;
const PREVIEW_PAUSE_MS = 900;
const PREVIEW_HOUR_MS = 3600000;
const PREVIEW_ROWS = 12;
const PREVIEW_OWNERS = {
  "HMP-0000003F": "Corwin Ashdown",
  "HMP-0000004M": "Bartholomew Featherstonehaugh-Wynne",
};
const PREVIEW_HISTORY = [
  [3, "allowance.memo"],
  [-12, "history.transferOutMemo", "preview.memos.ingredients"],
  [40, "history.deposit"],
  [-250000, "history.transferOutMemo", "preview.memos.shop"],
  [125000, "history.transferInMemo", "preview.memos.cauldrons"],
  [-8, "history.withdraw"],
  [3, "allowance.memo"],
  [640, "history.transferInMemo", "preview.memos.bet"],
  [-75, "history.transferOut"],
  [3, "allowance.memo"],
  [-120, "history.withdraw"],
  [999999, "history.deposit"],
];
const PREVIEW_STATES = {
  "": { name: "Elspeth Marlowe", number: "HMP-0000002K", balance: 1250, cash: 43, rows: 3 },
  "#full": { name: "Bartholomew Featherstonehaugh-Wynne", number: "HMP-0000002K", balance: 250000, cash: 125000, rows: 12 },
  "#empty": { name: "Ada Quill", number: "HMP-0000009Z", balance: 0, cash: 1, rows: 0 },
};

const [PREVIEW_MARK, PREVIEW_LIGHT] = location.hash.split("-");

let previewState = null;

function fire(name, data, wait = PREVIEW_REPLY_MS) {
  window.setTimeout(() => window.dispatchEvent(new CustomEvent(name, { detail: data })), wait);
}

function loadAllTexts(url) {
  return loadPreviewTexts(url)
    .then(() => fetch(url))
    .then((answer) => answer.json())
    .then((tree) => setTexts(textCode, { ...Object.fromEntries(flattenTexts(tree)), ...textTable }));
}

function openPreview(wait) {
  fire("rw-bank:open", { ...previewState, locale: textCode, texts: textTable }, wait);
}

function describePreview([amount, key, memo], index) {
  return { amount, text: t(key, { memo: memo ? t(memo) : "" }), at: Date.now() - index * 7 * PREVIEW_HOUR_MS };
}

function beginPreview() {
  const { rows, ...head } = PREVIEW_STATES[PREVIEW_MARK] || PREVIEW_STATES[""];
  previewState = { ...head, history: PREVIEW_HISTORY.slice(0, rows).map(describePreview) };
  openPreview(0);
}

function bookPreview(amount, cash, text, message) {
  const entries = [{ amount, text, at: Date.now() }, ...previewState.history].slice(0, PREVIEW_ROWS);
  previewState = { ...previewState, balance: previewState.balance + amount, cash: previewState.cash + cash, history: entries };
  fire("rw-bank:state", { ...previewState, message });
}

function namePreviewAccount(number) {
  return t("counter.accountOf", { name: PREVIEW_OWNERS[number] });
}

function checkPreview(data) {
  if (data.number === previewState.number) fire("rw-bank:error", { message: t("counter.ownAccount") });
  else if (!PREVIEW_OWNERS[data.number]) fire("rw-bank:error", { message: t("counter.noAccount") });
  else fire("rw-bank:confirm", { ...data, recipient: namePreviewAccount(data.number) });
}

function transferPreview({ number, amount, memo }) {
  const text = memo ? t("history.transferOutMemo", { memo }) : t("history.transferOut");
  bookPreview(-amount, 0, text, plural("counter.transferred", amount, { recipient: namePreviewAccount(number) }));
}

const PREVIEW_REPLIES = {
  open: beginPreview,
  close: () => openPreview(PREVIEW_PAUSE_MS),
  deposit: ({ amount }) => bookPreview(amount, -amount, t("history.deposit"), plural("counter.deposited", amount)),
  withdraw: ({ amount }) => bookPreview(-amount, amount, t("history.withdraw"), plural("counter.withdrawn", amount)),
  check: checkPreview,
  transfer: transferPreview,
};

function playPreview(name, data) {
  if (PREVIEW_MARK === "#failure" && name !== "open" && name !== "close") fire("rw-bank:error", { message: t("counter.tooFast") });
  else PREVIEW_REPLIES[name](data);
}

if (!inGame) {
  document.documentElement.className = PREVIEW_LIGHT === "bright" ? "backdrop bright" : "backdrop";
  loadAllTexts(PREVIEW_TEXTS).then(() => playPreview("open"));
}
