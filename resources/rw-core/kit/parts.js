// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TOAST_STAY_MS = 4400;
const TOAST_LEAVE_MS = 280;
const TOAST_ICONS = {
    success: { threads: ["8,25 19,37 40,11"], knots: [[8, 25], [19, 37], [40, 11]], color: "--rw-green-rgb" },
    error: { threads: ["11,11 37,37", "37,11 11,37"], knots: [[11, 11], [37, 11], [24, 24], [11, 37], [37, 37]], color: "--rw-ember-rgb" },
};
const STAR_WIDTH = 480;
const STAR_MARGIN = 36;
const STAR_GAP = 60;
const STAR_OFFSETS = [22, 26, 20, 28];

let toastTimer = 0;

function buildToastIcon(kind) {
    const { threads, knots } = TOAST_ICONS[kind];
    return shape("svg", { class: "toast-icon", viewBox: "0 0 48 48", "aria-hidden": "true" }, [
        ...threads.map((points) => shape("polyline", { pathLength: 1, points })),
        ...knots.map(([cx, cy], k) => setVars(shape("circle", { cx, cy, r: 2.3 }), { k })),
    ]);
}

function toastBox() {
    const existing = document.querySelector(".toasts");
    if (existing) return existing;
    const box = build("div", "toasts");
    box.setAttribute("aria-live", "polite");
    document.body.append(box);
    return box;
}

function showToast(kind, text) {
    const toast = build("div", `toast ${kind}`);
    const icon = buildToastIcon(kind);
    toast.setAttribute("role", kind === "error" ? "alert" : "status");
    toast.append(icon, build("p", "", text));
    toastBox().replaceChildren(toast);
    sparkBurst(...centerOf(icon), { count: 22, force: 1.1, color: TOAST_ICONS[kind].color });
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        toast.classList.add("leaving");
        window.setTimeout(() => toast.remove(), TOAST_LEAVE_MS);
    }, TOAST_STAY_MS);
}

function buildStar(row, index, [x, y]) {
    const side = index % 2 ? "right" : "left";
    const star = build("div", row.isLit ? `star ${side} lit` : `star ${side}`);
    const words = build("p", "words");
    if (row.caption) words.append(build("span", "caption", row.caption));
    if (row.value) words.append(build("strong", row.isEngraved ? "engraved" : "", row.value));
    if (row.remark) words.append(build("span", "remark", row.remark));
    star.append(build("i", "twinkle"), words);
    return setVars(star, { x, y, n: index });
}

function buildConstellation(rows, gap = STAR_GAP) {
    const middle = STAR_WIDTH / 2;
    const height = STAR_MARGIN * 2 + (rows.length - 1) * gap;
    const spots = rows.map((row, index) => [middle + (index % 2 ? 1 : -1) * STAR_OFFSETS[index % STAR_OFFSETS.length], STAR_MARGIN + index * gap]);
    const route = [[middle, 0], ...spots, [middle, height]];
    const chart = shape("svg", { class: "chart", viewBox: `0 0 ${STAR_WIDTH} ${height}`, "aria-hidden": "true" }, [
        shape("polyline", { class: "thread", pathLength: 1, points: route.map((point) => point.join(",")).join(" ") }),
        shape("circle", { class: "knot", cx: middle, cy: 0, r: 2.4 }),
        shape("circle", { class: "knot", cx: middle, cy: height, r: 2.4 }),
    ]);
    const constellation = build("div", "constellation");
    constellation.append(chart, ...rows.map((row, index) => buildStar(row, index, spots[index])));
    return setVars(constellation, { height });
}

function showLeaf(box, position) {
    const leaves = [...box.children].filter((child) => child.classList.contains("leaf"));
    const target = Math.max(0, Math.min(position, leaves.length - 1));
    const nav = box.querySelector(".leaf-nav");
    box.dataset.leaf = target;
    leaves.forEach((leaf, index) => leaf.classList.toggle("shown", index === target));
    [...nav.querySelectorAll(".leaf-dot")].forEach((dot, index) => dot.classList.toggle("on", index === target));
    nav.querySelector(".back").disabled = target === 0;
    nav.querySelector(".forward").disabled = target === leaves.length - 1;
}

function turnLeaf(box, step) {
    showLeaf(box, Number(box.dataset.leaf) + step);
}

function buildLeafArrow(box, className, key, step) {
    const arrow = build("button", `leaf-arrow ${className}`);
    arrow.type = "button";
    arrow.dataset.tAriaLabel = key;
    arrow.setAttribute("aria-label", t(key));
    arrow.addEventListener("click", () => turnLeaf(box, step));
    return arrow;
}

function setLeaves(box, leaves) {
    const nav = build("nav", "leaf-nav");
    nav.hidden = leaves.length < 2;
    nav.append(buildLeafArrow(box, "back", "kit.leafBack", -1), ...leaves.map(() => build("i", "leaf-dot")), buildLeafArrow(box, "forward", "kit.leafForward", 1));
    box.replaceChildren(...leaves, nav);
    showLeaf(box, Number(box.dataset.leaf) || 0);
}

function buildSwitch(label) {
    const toggle = build("button", "switch");
    toggle.type = "button";
    toggle.setAttribute("role", "switch");
    toggle.append(build("i", "wick"), build("span", "", label), build("i", "leader"), build("em"));
    return toggle;
}

function setSwitch(toggle, isOn) {
    const state = toggle.querySelector("em");
    toggle.setAttribute("aria-checked", String(isOn));
    state.dataset.t = isOn ? "kit.on" : "kit.off";
    state.textContent = t(state.dataset.t);
}

function buildLevel(label, extra) {
    const level = build("button", "level");
    level.type = "button";
    level.setAttribute("role", "radio");
    level.append(build("i", "ringlet"), build("span", "", label), build("i", "leader"), build("em", "", extra));
    return level;
}
