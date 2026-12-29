// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BOOK_ART = new URL("art/", document.currentScript.src).href;
const WIDE_ART = ["half-left", "half-right", "spine", "seal-disc", "seal-rete", "seal-hub", "cover"];
const SLIM_ART = ["slim-left", "slim-right"];
const HAND_PATH = "M0 -25L3 -5V6L0 12.6L-3 6V-5Z";
const HAND_TURNS = { left: [40, 150], right: [65, 160] };
const SKY_CIRCLES = [150, 255, 420, 560, 700];
const SKY_HOURS = 24;
const SKY_STARS = 210;
const SKY_SEED = 5;
const SKY_FIGURES = [
    [[-560, -250], [-500, -290], [-440, -262], [-402, -210], [-330, -215], [-318, -150], [-396, -146], [-402, -210]],
    [[250, -330], [312, -290], [368, -322], [430, -280], [405, -210]],
    [[-250, 300], [-190, 262], [-120, 290], [-150, 352], [-250, 300]],
    [[470, 60], [530, 110], [505, 180], [580, 215], [640, 170]],
    [[-620, 90], [-560, 130], [-575, 200], [-500, 240], [-430, 215]],
    [[210, 330], [280, 372], [345, 340], [420, 372], [470, 330]],
    [[-160, -390], [-90, -360], [-40, -410], [30, -372]],
    [[330, 40], [285, 95], [330, 150], [385, 100], [330, 40]],
];
const MOON_MONTH_MS = 29.530588 * 86400000;
const MOON_NEW = Date.UTC(2000, 0, 6, 18, 14);
const MOON_RADIUS = 21;
const MOON_SEAS = [[-6, -7, 5], [5, -2, 3.4], [-3, 8, 4], [8, 9, 2.2]];
const EMBLEMS = {
    book: "M6 60C22 51 39 53 48 62V91C38 83 22 82 6 89ZM94 60C78 51 61 53 52 62V91C62 83 78 82 94 89ZM44 34H56V54L50 58L44 54ZM50 2C59 13 61 23 50 30C39 23 41 13 50 2Z",
    wands: "M8 90L15 97L40 71L34 65ZM36 63L42 69L88 14L86 12ZM92 90L85 97L60 71L66 65ZM64 63L58 69L51 60.6L55.4 53ZM45 53.5L49.4 45.7L14 12L12 14ZM50 4L53 15L64 18L53 21L50 32L47 21L36 18L47 15Z",
    quill: "M86 4C58 8 36 28 30 58L40 52L34 64C44 65 54 61 61 54L52 54L68 46C75 38 80 28 82 20L72 24L84 14ZM29 60L33 62L22 92L16 97L18 89ZM46 78H88V84H46ZM40 89H78V95H40Z",
};
const FITTING_PATH = "M4 4H96C84 9 75 18 72 32C62 24 50 25 45 35C40 37 37 40 35 45C25 50 24 62 32 72C18 75 9 84 4 96Z";
const FITTING_LINES = ["M12 12L36 36", "M12 12C34 12 50 18 60 26", "M12 12C12 34 18 50 26 60"];
const SEAL_LOBES = [56, 53, 57, 54, 55, 52, 57, 55, 53, 56, 54, 57];
const COVER_REST_MS = 600000;
const FAN_SHEETS = 2;
const SEAL_STEP_DEGREES = 60;
const TURN_MS = 460;
const TURN_STRIPS = 5;
const TURN_BEND = 11;
const BOOK_BUSY_MS = 8000;
const BOOK_REFUSED_MS = 900;
const BOOK_EMBER = "--rw-ember-rgb";

const bookState = new WeakMap();

function buildTone(id, isRadial, spots) {
    const box = isRadial ? { cx: 0.36, cy: 0.3, r: 0.75 } : {};
    return shape(isRadial ? "radialGradient" : "linearGradient", { id, ...box }, spots.map(([offset, color]) => shape("stop", { offset, style: `stop-color: ${color}` })));
}

function sealEdge() {
    const spots = SEAL_LOBES.map((radius, index) => polar((360 / SEAL_LOBES.length) * index, radius));
    const middles = spots.map(([x, y], index) => {
        const [nextX, nextY] = spots[(index + 1) % spots.length];
        return [round((x + nextX) / 2), round((y + nextY) / 2)];
    });
    const curves = spots.map(([x, y], index) => `Q${x} ${y} ${middles[index].join(" ")}`);
    return `M${middles[middles.length - 1].join(" ")}${curves.join("")}Z`;
}

function loadArt(names) {
    return names.map((name) => {
        const image = new Image();
        image.src = `${BOOK_ART}${name}.webp`;
        return image;
    });
}

function buildDialHand(height, turn) {
    const hand = shape("svg", { class: `dial-hand ${height}`, viewBox: "-37 -37 74 74", "aria-hidden": "true" }, [
        shape("path", { d: HAND_PATH }),
        shape("circle", { r: 3.2 }),
    ]);
    return setVars(hand, { from: `${turn}deg` });
}

function buildBinding(side) {
    const half = build("div", `binding ${side}`);
    const [high, low] = HAND_TURNS[side];
    half.append(buildDialHand("high", high), buildDialHand("low", low));
    return half;
}

function setBookSlim(book, isSlim) {
    if (book.classList.contains("slim") === isSlim) return;
    book.classList.toggle("slim", isSlim);
    if (!isSlim) return;
    book.classList.remove("covered");
    bookState.get(book).slimArt ??= loadArt(SLIM_ART);
}

function seeded(seed) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}

function skyStars() {
    const random = seeded(SKY_SEED);
    return Array.from({ length: SKY_STARS }, () => {
        const [x, y] = polar(random() * 360, 90 + Math.sqrt(random()) * 690);
        const size = random();
        return glintPath(x, y, size > 0.93 ? 6 + random() * 5 : 1.4 + size * 1.8);
    });
}

function skyLines() {
    const hours = Array.from({ length: SKY_HOURS }, (_, index) => `M${polar(index * 15, 150).join(" ")}L${polar(index * 15, 700).join(" ")}`);
    return [
        ...SKY_CIRCLES.map((r) => shape("circle", { r })),
        shape("circle", { cx: 96, cy: -40, r: 470 }),
        shape("circle", { cx: 96, cy: -40, r: 484 }),
        shape("path", { d: hours.join("") + tickPath(1.5, 700, 708, 716, 10) + tickPath(3, 420, 426, 432, 5) }),
    ];
}

function buildSky() {
    const sky = build("div", "sky");
    const knots = SKY_FIGURES.flatMap((figure) => figure.map(([x, y], index) => glintPath(x, y, index % 3 ? 5 : 8)));
    sky.append(shape("svg", { class: "sky-chart", viewBox: "-800 -800 1600 1600", "aria-hidden": "true" }, [
        shape("g", { class: "sky-lines" }, skyLines()),
        shape("path", { class: "sky-figures", d: SKY_FIGURES.map((figure) => `M${figure.map((spot) => spot.join(" ")).join("L")}`).join("") }),
        shape("path", { class: "sky-stars", d: [...skyStars(), ...knots].join("") }),
    ]));
    return sky;
}

function moonPath(share) {
    const bulge = round(Math.cos(share * 2 * Math.PI) * MOON_RADIUS);
    const isWaxing = share < 0.5;
    return `M0 ${-MOON_RADIUS}A${MOON_RADIUS} ${MOON_RADIUS} 0 0 ${isWaxing ? 1 : 0} 0 ${MOON_RADIUS}A${Math.abs(bulge)} ${MOON_RADIUS} 0 0 ${bulge > 0 === isWaxing ? 0 : 1} 0 ${-MOON_RADIUS}Z`;
}

function buildBookSpine() {
    const spine = build("div", "spine");
    spine.append(shape("svg", { class: "moon", viewBox: "-21 -21 42 42", "aria-hidden": "true" }, [
        shape("circle", { class: "moon-dark", r: MOON_RADIUS }),
        shape("path", { class: "moon-lit", d: "" }),
        ...MOON_SEAS.map(([cx, cy, r]) => shape("circle", { class: "moon-seas", cx, cy, r })),
    ]));
    return spine;
}

function setMoon(book) {
    const age = (Date.now() - MOON_NEW) / MOON_MONTH_MS;
    book.querySelector(".moon-lit").setAttribute("d", moonPath(age - Math.floor(age)));
}

function buildBookSeal() {
    const seal = build("div", "book-seal");
    seal.setAttribute("aria-hidden", "true");
    seal.append(
        build("i", "seal-runes"),
        shape("svg", { class: "seal-face", viewBox: "-70 -70 140 140" }, [shape("path", { class: "seal-sign", transform: "translate(-9 -12.3) scale(1.12)", d: "" })]),
        shape("svg", { class: "seal-comet", viewBox: "-70 -70 140 140" }, [shape("path", { d: arcPath(57, -80, 0) })]),
    );
    return seal;
}

function buildSheetFan() {
    return Array.from({ length: FAN_SHEETS }, (_, index) => {
        const box = build("div", "fan");
        box.append(setVars(build("i", "fan-sheet"), { i: index }));
        return box;
    });
}

function buildCover() {
    const cover = build("div", "book-cover");
    cover.setAttribute("aria-hidden", "true");
    cover.append(build("i", "cover-metal"), shape("svg", { class: "cover-emblem" }), build("p", "cover-title"));
    return cover;
}

function drawEmblem(place, name, rune) {
    const tone = buildTone("emblem-tone", false, [[0, "var(--rw-emblem-light)"], [0.45, "var(--rw-emblem)"], [1, "var(--rw-emblem-deep)"]]);
    if (byId(`crest-${name}`)) {
        place.setAttribute("viewBox", "0 0 100 120");
        place.replaceChildren(shape("use", { href: `#crest-${name}` }));
        return;
    }
    if (EMBLEMS[name]) {
        place.setAttribute("viewBox", "-10 -10 120 120");
        place.replaceChildren(shape("defs", {}, [tone]), shape("path", { d: EMBLEMS[name], fill: "url(#emblem-tone)" }));
        return;
    }
    tone.setAttribute("gradientUnits", "userSpaceOnUse");
    for (const [side, value] of Object.entries({ x1: 0, y1: 0, x2: 16, y2: 22 })) tone.setAttribute(side, value);
    place.setAttribute("viewBox", "-5 -2 26 26");
    place.replaceChildren(
        shape("defs", {}, [tone]),
        shape("path", { class: "emblem-line emblem-shade", d: RUNES[rune] }),
        shape("path", { class: "emblem-line", d: RUNES[rune], stroke: "url(#emblem-tone)" }),
    );
}

function dressCover(book) {
    const { cover, sections, label } = bookState.get(book);
    const place = book.querySelector(".book-cover");
    const house = cover.house ?? book.closest("[data-house]")?.dataset.house;
    const words = cover.title ? t(cover.title) : book.querySelector(".book-foot h1")?.textContent || t(label);
    const title = place.querySelector(".cover-title");
    if (house) place.dataset.house = house;
    else delete place.dataset.house;
    title.textContent = words;
    setVars(title, { letters: Math.max(10, words.length) });
    drawEmblem(place.querySelector(".cover-emblem"), cover.emblem ?? house, sections[0].rune);
}

function chooseOpening(book) {
    const state = bookState.get(book);
    const isRested = performance.now() - state.restedAt > COVER_REST_MS;
    const isCovered = isRested && !state.isOpen && !isReducedMotion && !book.classList.contains("slim");
    state.isOpen = true;
    book.classList.toggle("covered", isCovered);
    setMoon(book);
    if (isCovered) dressCover(book);
}

function skipOpening(book) {
    if (!book.classList.contains("covered")) return;
    for (const animation of book.getAnimations({ subtree: true })) {
        if (animation.effect.getComputedTiming().endTime !== Infinity) animation.finish();
    }
}

function buildBookmark(book, entry, index, onChoose) {
    const mark = build("button", "bookmark");
    const label = build("span");
    mark.type = "button";
    mark.dataset.section = entry.id;
    label.dataset.t = entry.text;
    label.textContent = t(entry.text);
    mark.append(label);
    mark.addEventListener("click", () => {
        if (mark.getAttribute("aria-current") !== "true") sparkBurst(...centerOf(mark), { count: 14, force: 0.8 });
        onChoose(entry.id);
    });
    return setVars(mark, { i: index, silk: `var(--rw-silk-${(index % 6) + 1})` });
}

function setUpBook(book, { sections, label, onChoose, cover = {} }) {
    const marks = build("nav", "bookmarks");
    const toasts = build("div", "toasts");
    toasts.setAttribute("aria-live", "polite");
    marks.dataset.tAriaLabel = label;
    marks.append(...sections.map((entry, index) => buildBookmark(book, entry, index, onChoose)));
    walkByArrows(marks, ".bookmark");
    book.prepend(build("div", "halo"), buildBinding("left"), buildBinding("right"), buildSky(), buildBookSpine());
    book.append(buildBookSeal(), marks, build("div", "slips"), toasts, ...buildSheetFan(), buildCover());
    bookState.set(book, { sections, label, cover, shown: "", degrees: 0, slip: null, stopTurn: null, busyTimer: 0, refusedTimer: 0, isOpen: false, restedAt: -Infinity, art: loadArt(WIDE_ART) });
    book.addEventListener("intro", () => chooseOpening(book));
    for (const name of ["pointerdown", "keydown"]) window.addEventListener(name, () => skipOpening(book), true);
    for (const area of book.querySelectorAll(".page-scroll")) softenEdges(area);
    book.addEventListener("click", (event) => {
        const { slip } = bookState.get(book);
        if (!slip || slip.el.contains(event.target)) return;
        if (!holdSlip(slip)) {
            liftSlip(book);
            return;
        }
        event.preventDefault();
        event.stopPropagation();
    }, true);
}

function showBookmarks(book, ids) {
    for (const mark of book.querySelectorAll(".bookmark")) mark.hidden = !ids.includes(mark.dataset.section);
    book.classList.toggle("bare", ids.length === 0);
}

function setSealRune(book, rune) {
    const state = bookState.get(book);
    state.degrees -= SEAL_STEP_DEGREES;
    book.querySelector(".seal-sign").setAttribute("d", RUNES[rune]);
    book.querySelector(".seal-runes").style.transform = `rotate(${state.degrees}deg)`;
}

function showSpread(book, id, spread = id) {
    const state = bookState.get(book);
    const order = state.sections.map((entry) => entry.id);
    const before = state.shown;
    for (const pane of book.querySelectorAll(".spread")) {
        pane.classList.toggle("first", !before);
        pane.hidden = pane.dataset.spread !== spread;
    }
    for (const mark of book.querySelectorAll(".bookmark")) mark.setAttribute("aria-current", String(mark.dataset.section === id));
    if (before === id) return;
    state.shown = id;
    liftSlip(book);
    setSealRune(book, state.sections[order.indexOf(id)].rune);
    setVars(book, { opened: order.indexOf(id) });
    if (before) turnPage(book, order.indexOf(id) > order.indexOf(before));
}

function buildTurningSheet() {
    const sheet = build("div", "turning");
    const strips = Array.from({ length: TURN_STRIPS }, (_, index) => setVars(build("i", "strip"), { i: index }));
    strips.reduce((holder, strip) => {
        holder.append(strip);
        return strip;
    }, sheet);
    return { sheet, strips };
}

function turnPage(book, isForward) {
    const state = bookState.get(book);
    if (state.stopTurn) state.stopTurn();
    if (isReducedMotion || !book.offsetWidth) return;
    const box = build("div", "turn-box");
    const { sheet, strips } = buildTurningSheet();
    const bend = isForward ? -TURN_BEND : TURN_BEND;
    const [from, to] = isForward ? [0, -180] : [-180, 0];
    box.append(sheet);
    book.append(box);
    sheet.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { duration: TURN_MS, easing: "cubic-bezier(.4,.05,.4,1)", fill: "both" });
    for (const strip of strips.slice(1)) {
        strip.animate([
            { transform: "rotateY(0deg)" },
            { transform: `rotateY(${bend}deg)`, offset: 0.3 },
            { transform: `rotateY(${-bend * 0.5}deg)`, offset: 0.72 },
            { transform: "rotateY(0deg)" },
        ], { duration: TURN_MS });
    }
    const fading = box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], { duration: TURN_MS, fill: "both" });
    const stop = () => {
        box.remove();
        if (state.stopTurn === stop) state.stopTurn = null;
    };
    state.stopTurn = stop;
    fading.onfinish = stop;
}

function setBookBusy(book, isBusy) {
    const state = bookState.get(book);
    clearTimeout(state.busyTimer);
    book.classList.toggle("busy", isBusy);
    if (isBusy) state.busyTimer = setTimeout(() => setBookBusy(book, false), BOOK_BUSY_MS);
}

function restBook(book) {
    const state = bookState.get(book);
    liftSlip(book);
    setBookBusy(book, false);
    if (state.stopTurn) state.stopTurn();
    state.shown = "";
    if (state.isOpen) state.restedAt = performance.now();
    state.isOpen = false;
    book.classList.remove("open", "covered");
}

function isBookBusy(book) {
    return book.classList.contains("busy");
}

function sealBurst(book, options) {
    sparkBurst(...centerOf(book.querySelector(".book-seal")), options);
}

function refuseOnBook(book) {
    const state = bookState.get(book);
    clearTimeout(state.refusedTimer);
    book.classList.remove("refused");
    void book.offsetWidth;
    book.classList.add("refused");
    sealBurst(book, { count: 26, force: 1.8, color: BOOK_EMBER });
    state.refusedTimer = setTimeout(() => book.classList.remove("refused"), BOOK_REFUSED_MS);
}
