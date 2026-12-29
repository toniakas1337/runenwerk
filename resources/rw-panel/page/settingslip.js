// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DECIMAL_MARKS = /^-?\d+(?:[.,]\d+)?$/;
const THOUSANDS = { de: /\.\d{3}$/, en: /,\d{3}$/ };

function parseSettingNumber(text) {
  if (!DECIMAL_MARKS.test(text) || THOUSANDS[textCode.slice(0, 2)]?.test(text)) return null;
  const number = Number(text.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

function formatSettingNumber(number) {
  return number.toLocaleString(textCode, { useGrouping: false, maximumFractionDigits: 20 });
}

function buildSettingText({ value }) {
  const { frame, field } = buildSlipField("input", "wide", t("settings.value"), value);
  field.maxLength = settingTextMax;
  field.spellcheck = false;
  return { part: frame, field, read: () => field.value.trim() };
}

function buildSettingNumber({ value }) {
  const { frame, field } = buildSlipField("input", "large short", t("settings.value"), formatSettingNumber(value));
  field.inputMode = "decimal";
  field.maxLength = 16;
  return { part: frame, field, read: () => parseSettingNumber(field.value.trim()) };
}

function buildSettingSwitch({ value, title }) {
  const input = buildPlaceSwitch({ label: title, value });
  return { part: input.parts[0], read: input.read };
}

const SETTING_FIELDS = { text: buildSettingText, number: buildSettingNumber, switch: buildSettingSwitch };

function buildSettingActions(setting) {
  const actions = build("div", "page-actions");
  actions.append(build("button", "button", t("settings.save")));
  if (setting.isChanged) actions.append(buildQuietButton(t("settings.reset"), () => act("setting-reset", { module: chosenModule, id: setting.id })));
  actions.append(buildQuietButton(t("question.cancel"), () => liftSlip(book)));
  return actions;
}

function openSetting(setting) {
  const title = settingName(setting);
  const module = chosenModule;
  const form = build("form", "question setting-form");
  const input = SETTING_FIELDS[setting.kind]({ ...setting, title });
  const error = build("p", "input-error");
  const facts = buildFacts([
    [t("settings.now"), settingValue(setting, setting.value)],
    [t("settings.presetName"), settingValue(setting, setting.preset)],
    [t("settings.key"), setting.id],
  ]);
  error.setAttribute("role", "alert");
  form.noValidate = true;
  form.append(buildPageHead(title, settingGroup(setting)), facts, input.part, error, buildSettingActions(setting));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.read();
    error.textContent = value === null ? t("settings.badNumber") : "";
    if (value !== null) act("setting-set", { module, id: setting.id, value });
    else {
      input.field.closest(".input").classList.add("invalid");
      input.field.focus();
    }
  });
  laySlip(book, "left", title, [form]);
  (input.field ?? input.part).focus({ preventScroll: true });
}

finishers["setting-set"] = finishers["setting-reset"] = () => liftSlip(book);
