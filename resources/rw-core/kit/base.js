// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const inGame = typeof window.callEvent === "function";

function toGame(name, data) {
    if (inGame) window.callEvent(name, JSON.stringify(data || {}));
}

function fromGame(name, run) {
    window.addEventListener(name, (event) => run(event.detail || {}));
}

function byId(id) {
    return document.getElementById(id);
}

function build(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
}
