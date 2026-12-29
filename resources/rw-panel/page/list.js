// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ROW_HEIGHT = 56;
const ROW_BUFFER = 3;

function setUpList(viewport, track, buildRow) {
  let entries = [];
  let first = -1;
  let count = 0;

  function draw(isForced) {
    const height = ROW_HEIGHT * unit();
    const newFirst = Math.max(0, Math.floor(viewport.scrollTop / height) - ROW_BUFFER);
    const newCount = Math.ceil(viewport.clientHeight / height) + 2 * ROW_BUFFER;
    if (!isForced && newFirst === first && newCount === count) return;
    first = newFirst;
    count = newCount;
    refill(track, entries.slice(first, first + count).map((entry, i) => setVars(buildRow(entry), { place: first + i })));
  }

  function set(fresh) {
    entries = fresh;
    setVars(track, { count: fresh.length });
    draw(true);
  }

  function show(place) {
    const height = ROW_HEIGHT * unit();
    const top = place * height;
    if (top < viewport.scrollTop + height) viewport.scrollTop = top - height;
    else if (top + 2 * height > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = top + 2 * height - viewport.clientHeight;
    draw(false);
  }

  setVars(track, { row: `${ROW_HEIGHT / 10}rem` });
  viewport.addEventListener("scroll", () => draw(false), { passive: true });
  window.addEventListener("resize", () => draw(true));
  return { set, show };
}
