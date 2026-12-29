// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function keepDigitsOnly(input) {
    const digits = input.value.replace(/\D/g, "");
    if (digits !== input.value) input.value = digits;
}

function sendOnEnter(input) {
    input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
        event.preventDefault();
        if (!event.repeat) input.form.requestSubmit();
    });
}

function buildQuickPicks(input, choices) {
    const row = build("div", "choice-row");
    const mark = () => {
        for (const pick of row.children) pick.setAttribute("aria-pressed", String(pick.dataset.value === input.value.trim()));
    };
    row.append(...choices.map(([value, text]) => {
        const pick = buildSlipButton("button quiet", text, () => {
            input.value = value;
            input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        pick.dataset.value = value;
        return pick;
    }));
    input.addEventListener("input", mark);
    mark();
    return row;
}

function buildFormField({ name, label, value = "", max, placeholder = "", isLong, isNumber, sendsOnEnter, choices = [] }) {
    const el = build("div", "form-field");
    const frame = build("label", isNumber ? "input large short" : "input wide");
    const input = build(isLong ? "textarea" : "input");
    Object.assign(input, { value, placeholder, autocomplete: "off", spellcheck: false });
    if (max) input.maxLength = max;
    if (isNumber) {
        input.inputMode = "numeric";
        input.addEventListener("input", () => keepDigitsOnly(input));
    }
    if (isLong && sendsOnEnter) sendOnEnter(input);
    frame.append(build("span", "", label), input);
    if (choices.length) el.append(buildQuickPicks(input, choices));
    el.append(frame);

    function read() {
        const text = isLong ? input.value.trim() : input.value.replace(/\s+/g, " ").trim();
        if (!isNumber) return text;
        return text ? Number(text) : null;
    }

    return { name, el, frame, input, read };
}

function buildForm({ fields, submit, cancel, isRisky, check, onCancel }, run) {
    const el = build("form", "page-form");
    const flaw = build("p", "input-error");
    const actions = build("div", "page-actions");
    const parts = fields.map(buildFormField);

    function forgive() {
        flaw.textContent = "";
        for (const { frame } of parts) frame.classList.remove("invalid");
    }

    function complain(name, text) {
        const part = parts.find((other) => other.name === name);
        const book = el.closest(".book");
        forgive();
        flaw.textContent = text;
        if (book) refuseOnBook(book);
        if (!part) return;
        part.frame.classList.add("invalid");
        part.input.focus({ preventScroll: true });
    }

    function read() {
        return Object.fromEntries(parts.map((part) => [part.name, part.read()]));
    }

    function focus() {
        const { input } = parts.find((part) => !part.input.value) ?? parts[0];
        input.focus({ preventScroll: true });
        input.select();
    }

    el.noValidate = true;
    flaw.setAttribute("role", "alert");
    actions.append(build("button", isRisky ? "button warning" : "button", submit));
    if (cancel) actions.append(buildSlipButton("button quiet", cancel, onCancel));
    el.append(...parts.map((part) => part.el), flaw, actions);
    el.addEventListener("input", forgive);
    el.addEventListener("submit", (event) => {
        event.preventDefault();
        const values = read();
        const mistake = check?.(values);
        if (mistake) complain(mistake.name, mistake.text);
        else run(values);
    });
    return { el, inputs: Object.fromEntries(parts.map(({ name, input }) => [name, input])), read, complain, forgive, focus };
}

function layForm(book, { side = "right", title, text, ...form }, run, onLift) {
    const built = buildForm({ ...form, onCancel: () => liftSlip(book) }, run);
    const intro = text ? [build("p", "", text)] : [];
    laySlip(book, side, title, [buildPageHead(title), ...intro, built.el], onLift);
    built.focus();
    return built;
}

function buildAmountStep(sign, label, run) {
    const button = buildSlipButton("amount-step", sign, run);
    button.setAttribute("aria-label", label);
    return button;
}

function buildAmount({ value = 1, min = 1, max = Infinity, label, less, more }, onChange) {
    const el = build("div", "amount");
    const frame = build("label", "input");
    const input = build("input");
    const back = buildAmountStep("−", less, () => step(-1));
    const forth = buildAmountStep("+", more, () => step(1));
    let most = max;

    function read() {
        const number = Number(input.value);
        return input.value && number >= min && number <= most ? number : null;
    }

    function mark() {
        const number = Number(input.value) || 0;
        back.disabled = number <= min;
        forth.disabled = number >= most;
    }

    function set(next) {
        input.value = String(Math.max(min, Math.min(most, next)));
        mark();
    }

    function setMax(next) {
        most = next;
        set(Number(input.value) || min);
    }

    function step(change) {
        set((Number(input.value) || 0) + change);
        if (onChange) onChange(read());
    }

    Object.assign(input, { inputMode: "numeric", maxLength: 6, autocomplete: "off" });
    input.setAttribute("aria-label", label);
    input.addEventListener("focus", () => input.select());
    input.addEventListener("input", () => {
        keepDigitsOnly(input);
        mark();
        if (onChange) onChange(read());
    });
    input.addEventListener("change", () => {
        set(Number(input.value) || min);
        if (onChange) onChange(read());
    });
    frame.append(input);
    el.append(back, frame, forth);
    set(value);
    return { el, input, read, set, setMax };
}

function buildBillRow(name, value, isTotal) {
    const row = build("div", isTotal ? "bill-row total" : "bill-row");
    row.append(build("span", "", name), value instanceof Node ? value : build("em", "", value));
    return row;
}
