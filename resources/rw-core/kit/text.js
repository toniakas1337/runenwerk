// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TEXT_FALLBACK = "en";
const TEXT_SLOT = /\{(\w+)\}/g;
const TEXT_ATTRIBUTES = ["title", "placeholder", "aria-label"];
const TEXT_PAGE_PREFIX = "page.";
const TEXT_FILE_CODE = /(?:^|\/)([a-z]{2,3}(-[A-Za-z0-9]{2,8})?)\.json$/;

let textCode = TEXT_FALLBACK;
let textTable = {};
let textForms = new Intl.PluralRules(TEXT_FALLBACK);

function fillText(template, values) {
    return template.replace(TEXT_SLOT, (slot, name) => (values[name] === undefined ? slot : String(values[name])));
}

function t(key, values = {}) {
    const template = textTable[key];
    return template === undefined ? key : fillText(template, values);
}

function plural(key, count, values = {}) {
    const form = `${key}.${textForms.select(count)}`;
    return t(textTable[form] === undefined ? `${key}.other` : form, { ...values, count });
}

function textTargets(root, attribute) {
    const inside = [...root.querySelectorAll(`[${attribute}]`)];
    return root.hasAttribute?.(attribute) ? [root, ...inside] : inside;
}

function applyTexts(root = document) {
    for (const el of textTargets(root, "data-t")) el.textContent = t(el.dataset.t);
    for (const name of TEXT_ATTRIBUTES) {
        for (const el of textTargets(root, `data-t-${name}`)) el.setAttribute(name, t(el.getAttribute(`data-t-${name}`)));
    }
}

function knownTextCode(code) {
    try {
        return typeof code === "string" && Intl.PluralRules.supportedLocalesOf(code).length > 0 ? code : TEXT_FALLBACK;
    } catch (_) {
        return TEXT_FALLBACK;
    }
}

function setTexts(code, table) {
    textCode = knownTextCode(code);
    textForms = new Intl.PluralRules(textCode);
    textTable = { ...table };
    document.documentElement.lang = textCode;
    applyTexts(document);
}

function isTextTree(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function flattenTexts(tree, prefix = "") {
    return Object.entries(tree).flatMap(([name, value]) =>
        isTextTree(value) ? flattenTexts(value, `${prefix}${name}.`) : [[`${prefix}${name}`, String(value)]],
    );
}

function loadPreviewTexts(url) {
    const code = (url.match(TEXT_FILE_CODE) || [])[1] || textCode;
    return fetch(url)
        .then((answer) => {
            if (!answer.ok) throw new Error(`Language file ${url} could not be loaded (${answer.status})`);
            return answer.json();
        })
        .then((tree) => {
            const texts = flattenTexts(tree).filter(([key]) => key.startsWith(TEXT_PAGE_PREFIX));
            setTexts(code, Object.fromEntries(texts.map(([key, text]) => [key.slice(TEXT_PAGE_PREFIX.length), text])));
        });
}
