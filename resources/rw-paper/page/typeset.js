// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const COLUMNS = 3;
const OPENING_LINES = 3;
const FULL_LINE = 0.82;
const WORDS_KEPT = 7;
const LONG_WORD = /(\S{40})(?=\S)/g;
const BALANCE_STEPS = 9;
const BALANCE_ROOM = 6;

function isOverfull(column) {
  return column.scrollHeight > column.clientHeight + 1;
}

function blockOf(piece) {
  if (piece.kind === "text") return build("p", piece.isRest ? "print rest" : "print", piece.text);
  const opening = build("div", "opening");
  if (piece.section) opening.append(build("h2", "print-section", piece.section));
  opening.append(build("h3", "print-headline", piece.headline), build("p", "print-byline", piece.byline));
  return opening;
}

function piecesOf({ headline, byline, body }, section, isLead) {
  const texts = body.split(/\n+/).filter(Boolean).map((text) => ({ kind: "text", text: text.replace(LONG_WORD, "$1 ") }));
  return isLead ? texts : [{ kind: "opening", section, headline, byline }, ...texts];
}

function flowOf(articles) {
  const [lead, ...others] = articles;
  const sections = [...new Set(others.map(({ section }) => section))];
  const rest = sections.flatMap((section) =>
    others.filter((article) => article.section === section).flatMap((article, index) => piecesOf(article, index ? "" : article.sectionName, false)),
  );
  return [...piecesOf(lead, "", true), ...rest];
}

function fitWords(column, block, words) {
  let [low, high] = [0, words.length];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    block.textContent = words.slice(0, middle).join(" ");
    if (isOverfull(column)) high = middle - 1;
    else low = middle;
  }
  return low;
}

function endsInFullLine(block) {
  const range = document.createRange();
  range.selectNodeContents(block);
  const line = [...range.getClientRects()].at(-1);
  return line.width >= block.getBoundingClientRect().width * FULL_LINE;
}

function splitText(column, block, piece) {
  const words = piece.text.split(" ");
  let fitting = Math.min(fitWords(column, block, words), words.length - WORDS_KEPT);
  if (fitting < WORDS_KEPT) {
    block.remove();
    return column.childElementCount ? piece : null;
  }
  block.textContent = words.slice(0, fitting).join(" ");
  while (fitting > WORDS_KEPT && !endsInFullLine(block)) {
    fitting -= 1;
    block.textContent = words.slice(0, fitting).join(" ");
  }
  if (endsInFullLine(block)) block.classList.add("broken");
  return { ...piece, text: words.slice(fitting).join(" "), isRest: true };
}

function hasRoomBelow(column, block) {
  const line = parseFloat(getComputedStyle(column).lineHeight);
  return column.clientHeight - (block.offsetTop + block.offsetHeight) >= line * OPENING_LINES;
}

function pourColumn(column, pieces) {
  for (const [index, piece] of pieces.entries()) {
    const block = blockOf(piece);
    const isFirst = !column.childElementCount;
    column.append(block);
    if (piece.kind === "opening") {
      if (isFirst || (!isOverfull(column) && hasRoomBelow(column, block))) continue;
      block.remove();
      return pieces.slice(index);
    }
    if (!isOverfull(column)) continue;
    const rest = splitText(column, block, piece);
    if (rest) return [rest, ...pieces.slice(index + 1)];
    column.append(block);
    block.textContent = piece.text;
  }
  return [];
}

function pourColumns(area, pieces, height, side) {
  const columns = Array.from({ length: COLUMNS }, () => build("div", "column"));
  area.replaceChildren(...columns);
  area.style.height = `${height}px`;
  return columns.reduce((rest, column, index) => {
    if (side && index === COLUMNS - 1) column.append(side);
    return pourColumn(column, rest);
  }, pieces);
}

function balance(area, pieces, full, side) {
  let [low, high] = [0, full];
  for (let step = 0; step < BALANCE_STEPS; step += 1) {
    const middle = (low + high) / 2;
    const isEnough = !pourColumns(area, pieces, middle, side).length && ![...area.children].some(isOverfull);
    if (isEnough) high = middle;
    else low = middle;
  }
  const height = Math.min(full, Math.ceil(high) + BALANCE_ROOM);
  if (pourColumns(area, pieces, height, side).length) pourColumns(area, pieces, full, side);
}

function pourPage(area, pieces, side) {
  const full = area.clientHeight;
  area.style.flex = "none";
  const rest = pourColumns(area, pieces, full, side);
  if (!rest.length) balance(area, pieces, full, side);
  return rest;
}
