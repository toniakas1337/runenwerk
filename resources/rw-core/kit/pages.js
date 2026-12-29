// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WALK_STEPS = { ArrowDown: 1, ArrowUp: -1 };
const TALLY_CELLS = { name: "entry-name", number: "tally-number", strong: "tally-number strong" };

function softenEdges(area) {
    const mark = () => {
        const rest = area.scrollHeight - area.clientHeight - area.scrollTop;
        area.classList.toggle("more-above", area.scrollTop > 2);
        area.classList.toggle("more-below", rest > 2);
    };
    area.addEventListener("scroll", mark, { passive: true });
    new ResizeObserver(mark).observe(area);
    new MutationObserver(mark).observe(area, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
    mark();
    return area;
}

function walkByArrows(box, selector) {
    box.addEventListener("keydown", (event) => {
        const step = WALK_STEPS[event.key];
        const current = event.target.closest(selector);
        if (!step || !current) return;
        const stops = [...box.querySelectorAll(selector)].filter((stop) => !stop.hidden && !stop.disabled);
        const next = stops[stops.indexOf(current) + step];
        event.preventDefault();
        if (next) next.focus();
    });
    return box;
}

function refill(box, children) {
    const scrolled = box.scrollTop;
    const active = document.activeElement;
    const key = box.contains(active) ? active.dataset.key : "";
    box.replaceChildren(...children);
    box.scrollTop = scrolled;
    if (key) [...box.querySelectorAll("[data-key]")].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
    return box;
}

function buildPageHead(title, ...remarks) {
    const head = build("header", "page-head");
    head.append(build("h2", "page-title", title), ...remarks.filter(Boolean).map((text) => build("p", "remark", text)));
    return head;
}

function writePageHead(box, title, ...remarks) {
    const fresh = buildPageHead(title, ...remarks);
    const head = box.querySelector(":scope > .page-head");
    if (head?.querySelector(".page-title").textContent !== title) {
        box.replaceChildren(fresh);
        return;
    }
    for (const old of head.querySelectorAll(".remark")) old.remove();
    head.append(...fresh.querySelectorAll(".remark"));
}

function buildEntryFront(front) {
    return front instanceof Node ? front : build("span", "entry-front", String(front));
}

function buildEntryWords({ lead, name, remark }) {
    const words = build("span", "entry-words");
    if (lead) words.append(build("span", "entry-lead", lead));
    words.append(build("span", "entry-name", name));
    if (remark) words.append(build("span", "entry-remark", remark));
    return words;
}

function buildEntry(entry, run) {
    const button = build("button", entry.isUnseen ? "entry unseen" : "entry");
    button.type = "button";
    button.dataset.key = entry.id;
    button.setAttribute("aria-current", String(entry.isCurrent === true));
    if (entry.front !== undefined) button.append(buildEntryFront(entry.front));
    button.append(buildEntryWords(entry));
    if (entry.value) button.append(build("span", "entry-value", entry.value));
    if (entry.strong !== undefined) button.append(build("span", "entry-value strong", entry.strong));
    button.addEventListener("click", run);
    return button;
}

function buildLine(line, ...actions) {
    const row = build("li", "line");
    if (line.front !== undefined) row.append(buildEntryFront(line.front));
    row.append(buildEntryWords(line));
    if (line.value) row.append(build("span", "entry-value", line.value));
    if (line.strong !== undefined) row.append(build("span", "entry-value strong", line.strong));
    row.append(...actions);
    return row;
}

function buildSlimLine(name, value, isDone) {
    const row = build("li", isDone ? "line slim done" : "line slim");
    if (isDone !== undefined) row.append(build("i", "wick"));
    row.append(buildEntryWords({ name }), build("i", "leader"), build("span", "entry-value", value));
    return row;
}

function buildPageSigil(rune) {
    return shape("svg", { class: "page-sigil", viewBox: "-110 -110 220 220", "aria-hidden": "true" }, [
        rim(98),
        runeWreath(70, 14, 0.62),
        shape("path", { class: "sigil-sign", transform: "translate(-20 -27.5) scale(2.5)", d: RUNES[rune] }),
    ]);
}

function buildFacts(facts) {
    const list = build("dl", "facts");
    list.append(...facts.flatMap(([name, value]) => [build("dt", "", name), build("dd", "", value)]));
    return list;
}

function buildHouseMark(house) {
    const mark = build("i", house ? "house-mark" : "house-mark hollow");
    if (house) mark.dataset.house = house;
    return mark;
}

function buildTallyCell(content, kind) {
    const cell = build("span", TALLY_CELLS[kind]);
    cell.append(content);
    return cell;
}

function buildTallyHead(columns) {
    const head = build("div", "tally-head");
    head.append(...columns.map(({ text, kind }) => {
        const cell = buildTallyCell(text ? t(text) : "", kind === "number" || kind === "strong" ? "number" : "");
        if (text) cell.dataset.t = text;
        return cell;
    }));
    return head;
}

function buildTallyRow(columns, { id, cells, note, isCurrent, isMarked, run }) {
    const row = build(run ? "button" : "div", run ? "entry tally-row" : "tally-row");
    row.classList.toggle("marked", isMarked === true);
    row.append(...cells.map((content, index) => buildTallyCell(content, columns[index].kind)));
    if (note) row.append(build("span", "tally-note", note));
    if (!run) return row;
    row.type = "button";
    row.dataset.key = id;
    row.setAttribute("aria-current", String(isCurrent === true));
    row.addEventListener("click", run);
    return row;
}

function buildTally(columns) {
    const el = build("div", "tally");
    const head = buildTallyHead(columns);
    const rows = build("div", "page-scroll fills tally-rows");
    const band = build("div", "page-band");
    const foot = build("div", "tally-foot");

    function fill(entries, empty) {
        head.hidden = entries.length === 0;
        refill(rows, entries.length ? entries.map((entry) => buildTallyRow(columns, entry)) : [build("p", "page-empty", empty)]);
    }

    function setFoot(entry) {
        band.hidden = !entry;
        refill(foot, entry ? [buildTallyRow(columns, entry)] : []);
    }

    setVars(el, { columns: columns.map(({ width }) => width ?? "minmax(0, 1fr)").join(" ") });
    band.append(foot);
    band.hidden = true;
    el.append(head, softenEdges(walkByArrows(rows, ".tally-row")), band);
    return { el, rows, fill, setFoot };
}

function isOnShow(el) {
    return el.isConnected && el.getClientRects().length > 0;
}

function slipStops(el) {
    return [el, ...el.querySelectorAll("a, button, input, textarea, select, [tabindex]")];
}

function keepSlipFocus(el, active, place) {
    const stops = slipStops(el);
    const twin = stops.find((stop) => stop === active || (active.dataset.key && stop.dataset.key === active.dataset.key)) ?? stops[place];
    const canTakeOver = twin && twin.tagName === active.tagName && !twin.disabled && isOnShow(twin);
    (canTakeOver ? twin : el).focus({ preventScroll: true });
}

function laySlip(book, side, label, parts, onLift) {
    const state = bookState.get(book);
    const before = state.slip?.label === label ? state.slip : null;
    const active = document.activeElement;
    const place = before ? slipStops(before.el).indexOf(active) : -1;
    const el = build("div", before ? `slip ${side} settled` : `slip ${side}`);
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", label);
    el.tabIndex = -1;
    el.append(build("i", "slip-pin"), ...parts);
    if (!before) liftSlip(book);
    book.querySelector(".slips").replaceChildren(el);
    const typed = new Set([...(before?.typed ?? [])].filter((field) => el.contains(field)));
    el.addEventListener("input", (event) => typed.add(event.target));
    state.slip = { el, label, focused: before ? before.focused : active, typed, onLift };
    if (!before) el.focus({ preventScroll: true });
    else if (place >= 0) keepSlipFocus(el, active, place);
    return el;
}

function holdSlip({ el, typed }) {
    const draft = [...typed].filter((field) => el.contains(field) && field.value.trim());
    if (!draft.length) return false;
    el.classList.remove("held");
    void el.offsetWidth;
    el.classList.add("held");
    draft[draft.length - 1].focus({ preventScroll: true });
    return true;
}

function returnFocus(book, el) {
    if (!el) return;
    const twin = isOnShow(el) ? el : [...book.querySelectorAll("[data-key]")].find((other) => other.dataset.key === el.dataset.key && isOnShow(other));
    twin?.focus({ preventScroll: true });
}

function liftSlip(book) {
    const state = bookState.get(book);
    if (!state.slip) return false;
    const { el, focused, onLift } = state.slip;
    const hadFocus = el.contains(document.activeElement);
    state.slip = null;
    el.remove();
    if (hadFocus) returnFocus(book, focused);
    if (onLift) onLift();
    return true;
}

function buildSlipButton(className, text, run) {
    const button = build("button", className, text);
    button.type = "button";
    button.addEventListener("click", run);
    return button;
}

function askOnSlip(book, { side = "right", title, text, yes, no }, run) {
    const actions = build("div", "page-actions");
    const keep = buildSlipButton("button quiet", no, () => liftSlip(book));
    actions.append(buildSlipButton("button warning", yes, () => {
        liftSlip(book);
        run();
    }), keep);
    laySlip(book, side, title, [buildPageHead(title), build("p", "", text), actions]);
    keep.focus({ preventScroll: true });
}
