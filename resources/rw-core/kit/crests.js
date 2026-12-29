// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const CREST_SIGNS = {
    gryffindor: "M50 34L73 76H27Z",
    hufflepuff: "M50 86L27 44H73ZM35 66H65",
    ravenclaw: "M50 34L73 76H27ZM35 54H65",
    slytherin: "M50 86L27 44H73Z",
};

function crestPart(tag, attributes, children = []) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    el.append(...children);
    return el;
}

function setUpCrests() {
    const crests = Object.entries(CREST_SIGNS).map(([name, d]) =>
        crestPart("g", { id: `crest-${name}` }, [
            crestPart("circle", { class: "crest-ground", cx: 50, cy: 60, r: 44 }),
            crestPart("path", { class: "crest-sign", d }),
        ]),
    );
    document.body.prepend(crestPart("svg", { class: "crest-store", "aria-hidden": "true" }, [crestPart("defs", {}, crests)]));
}

function buildCrest(name) {
    return crestPart("svg", { class: "crest", viewBox: "0 0 100 120", "aria-hidden": "true" }, [crestPart("use", { href: `#crest-${name}` })]);
}

setUpCrests();
