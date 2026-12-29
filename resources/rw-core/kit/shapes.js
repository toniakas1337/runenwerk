// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SVG_NS = "http://www.w3.org/2000/svg";
const RUNES = [
    "M8 1V21M8 6L14 11L8 16",
    "M3 1V21M3 1L13 8L3 15",
    "M2 21L8 1L14 21M5 13H11",
    "M8 1V21M2 7L14 15M14 7L2 15",
    "M3 1V21M13 1V21M3 8L13 14",
    "M8 1V21M8 5L2 11M8 5L14 11",
    "M2 1L14 11L2 21",
    "M8 1V21M2 16L8 10L14 16",
    "M3 21V1L13 6L3 11",
    "M2 4L8 1L14 4M8 1V21M4 21H12",
    "M8 1V7M8 15V21M3 11L8 6L13 11L8 16Z",
    "M2 1L8 11L14 1M8 11V21",
];
const FONTS = [
    "400 1em 'IM Fell English'",
    "italic 400 1em 'IM Fell English'",
    "600 1em Cinzel",
    "700 1em Cinzel",
    "400 1em Numerals",
    "400 1em 'Alegreya Sans'",
    "700 1em 'Alegreya Sans'",
];
const RIM_GAP = 14;
const GLINT_DEGREES = [0, 90, 180, 270];

const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function round(number) {
    return Math.round(number * 100) / 100;
}

function setVars(el, vars) {
    for (const [name, value] of Object.entries(vars)) el.style.setProperty(`--${name}`, value);
    return el;
}

function shape(tag, attributes = {}, children = []) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    el.append(...children);
    return el;
}

function polar(angle, radius) {
    const radians = ((angle - 90) * Math.PI) / 180;
    return [round(Math.cos(radians) * radius), round(Math.sin(radians) * radius)];
}

function arcPath(radius, from, to) {
    const [ax, ay] = polar(from, radius);
    const [bx, by] = polar(to, radius);
    const large = Math.abs(to - from) > 180 ? 1 : 0;
    const sweep = to > from ? 1 : 0;
    return `M${ax} ${ay}A${radius} ${radius} 0 ${large} ${sweep} ${bx} ${by}`;
}

function segmentPath(inner, outer, from, to) {
    const [ax, ay] = polar(from, outer);
    const [bx, by] = polar(to, outer);
    const [cx, cy] = polar(to, inner);
    const [dx, dy] = polar(from, inner);
    return `M${ax} ${ay}A${outer} ${outer} 0 0 1 ${bx} ${by}L${cx} ${cy}A${inner} ${inner} 0 0 0 ${dx} ${dy}Z`;
}

function tickPath(step, inner, shortEnd, longEnd, every) {
    let path = "";
    for (let angle = 0, index = 0; angle < 360; angle += step, index += 1) {
        const [ax, ay] = polar(angle, inner);
        const [bx, by] = polar(angle, index % every === 0 ? longEnd : shortEnd);
        path += `M${ax} ${ay}L${bx} ${by}`;
    }
    return path;
}

function glintPath(x, y, size) {
    const waist = size * 0.26;
    return `M${x} ${y - size}L${x + waist} ${y - waist}L${x + size} ${y}L${x + waist} ${y + waist}L${x} ${y + size}L${x - waist} ${y + waist}L${x - size} ${y}L${x - waist} ${y - waist}Z`;
}

function circleStroke(radius, index, className = "stroke") {
    return setVars(shape("circle", { class: className, r: radius, pathLength: 1, transform: "rotate(-90)" }), { i: index });
}

function runeWreath(radius, count, scale = 1) {
    const wreath = shape("g", { class: "wreath" });
    for (let i = 0; i < count; i += 1) {
        const placement = `rotate(${round((360 / count) * i)}) translate(${-8 * scale} ${-radius - 11 * scale}) scale(${scale})`;
        const rune = shape("g", { class: "rune", transform: placement }, [shape("path", { d: RUNES[(i * 5 + 3) % RUNES.length] })]);
        wreath.append(setVars(rune, { i }));
    }
    return wreath;
}

function rim(radius) {
    const inner = radius - RIM_GAP;
    return shape("g", { class: "rim" }, [
        circleStroke(inner, 0),
        circleStroke(radius, 1, "stroke strong"),
        shape("path", { class: "ticks", d: tickPath(3, inner, inner + 4, inner + 9, 5) }),
        ...GLINT_DEGREES.map((angle) => shape("path", { class: "glint", d: glintPath(...polar(angle, radius + 7), 4.6) })),
    ]);
}

function unit() {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) / 10;
}

function centerOf(el) {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
}

function playIntro(el, intro) {
    el.classList.remove("open");
    el.dataset.intro = intro;
    el.dispatchEvent(new CustomEvent("intro"));
    void el.offsetWidth;
    el.classList.add("open");
}

function glide(from, to, duration, step, done) {
    if (isReducedMotion || duration <= 0) {
        step(to, 0);
        if (done) done();
        return () => {};
    }
    const start = performance.now();
    let before = from;
    let frame = 0;
    function paint(now) {
        const progress = Math.min(1, (now - start) / duration);
        const swing = 1 + 2.1 * (progress - 1) ** 3 + 1.1 * (progress - 1) ** 2;
        const value = from + (to - from) * swing;
        step(value, value - before);
        before = value;
        if (progress < 1) frame = requestAnimationFrame(paint);
        else if (done) done();
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
}

function countUp(el, target, duration) {
    el.dataset.target = target;
    glide(0, target, duration, (value) => {
        if (el.dataset.target === String(target)) el.textContent = Math.min(target, Math.round(value)).toLocaleString(textCode);
    });
}

function loadFonts() {
    return Promise.all(FONTS.map((font) => document.fonts.load(font, "Aä09"))).catch(() => []);
}
