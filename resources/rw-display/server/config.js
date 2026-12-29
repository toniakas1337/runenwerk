// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-display";
const MESH_PATH = /^\/Game\/[\w/-]+\.\w+$/;
const TURNINGS = ["auto", "respawn", "off"];
const DEFAULTS = {
  permission: "staff",
  enabled: true,
  turning: "auto",
  fallback: "/Game/Environment/Hogwarts/Meshes/Props/SM_HW_DAO_JewelryBox_A.SM_HW_DAO_JewelryBox_A",
  light: { enabled: true, intensity: 3, radius: 320, temperature: 3200, seconds: 600 },
};

const settings = Core.config(RESOURCE, DEFAULTS);

function pick(value, fallback, name, isValid) {
  if (isValid(value)) return value;
  console.warn(`[${RESOURCE}] The setting ${name} is not usable, the default applies.`);
  return fallback;
}

function top(name, isValid) {
  return pick(settings[name], DEFAULTS[name], name, isValid);
}

function lamp(name, isValid) {
  return pick(settings.light?.[name], DEFAULTS.light[name], `light.${name}`, isValid);
}

function number(from, to) {
  return (value) => typeof value === "number" && value >= from && value <= to;
}

function isBoolean(value) {
  return typeof value === "boolean";
}

function isPath(value) {
  return typeof value === "string" && value.length <= 300 && MESH_PATH.test(value);
}

module.exports = {
  RESOURCE,
  isPath,
  permission: top("permission", (value) => typeof value === "string" && value !== ""),
  enabled: top("enabled", isBoolean),
  turning: top("turning", (value) => TURNINGS.includes(value)),
  fallback: top("fallback", isPath),
  light: {
    enabled: lamp("enabled", isBoolean),
    intensity: lamp("intensity", number(0, 60)),
    radius: lamp("radius", number(50, 1500)),
    temperature: lamp("temperature", number(1700, 12000)),
    seconds: lamp("seconds", number(30, 3600)),
  },
};
