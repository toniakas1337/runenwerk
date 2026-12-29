// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PADLOCK = {
  fill: "M-13 -1H13V19H-13ZM0 4.6A3.2 3.2 0 0 0 -1.7 10.5V15H1.7V10.5A3.2 3.2 0 0 0 0 4.6Z",
  stroke: "M-8 -2V-9C-8 -21 8 -21 8 -10",
};
const BLAST = {
  kind: "damage",
  fill: "M0 -13L3 -5L11 -8L7.5 -1L14 4L6 5L4.4 13L-1 7L-9 10L-6.4 3L-14 -1L-6.6 -3L-8 -10L-2 -6ZM12 -18L18 -17L17 -11L11 -12ZM-18 -14L-13 -18L-10 -13L-15 -10ZM12 11L18 13L15 19L10 16ZM-17 12L-12 14L-14 19L-19 18Z",
};
const GLYPHS = {
  incendio: {
    kind: "damage",
    fill: "M1 -21C4 -12 14 -7 14 5C14 14 8 20 0 20C-8 20 -14 14 -14 5C-14 0 -11 -4 -8 -7C-8 -3 -6 -1 -4 -1C-6 -8 -4 -15 1 -21ZM0 4C-3 8 -6 10 -6 13.5C-6 17 -3 18.6 0 18.6C3 18.6 6 17 6 13.5C6 10 3 8 0 4Z",
  },
  confringo: {
    kind: "damage",
    fill: "M0 -21L4 -8L15 -15L8 -4L21 0L8 4L15 15L4 8L0 21L-4 8L-15 15L-8 4L-21 0L-8 -4L-15 -15L-4 -8ZM0 -5L-5 0L0 5L5 0Z",
  },
  diffindo: {
    kind: "damage",
    fill: "M-19 14C-9 11 8 -3 18 -19C15 0 -3 15 -19 14ZM-20 1C-13 -2 -4 -10 1 -19C0 -7 -9 2 -20 1ZM0 20C8 17 16 9 20 0C20 11 11 20 0 20Z",
  },
  expelliarmus: {
    kind: "damage",
    stroke: "M-15 6C-15 -9 -1 -17 12 -11M-8 9C-8 0 -1 -6 7 -4",
    fill: "M20 -20L15 -3L12.4 -5.6L-10 18L-15 20L-13 15L9.6 -8.4L7 -11Z",
  },
  bombarda: BLAST,
  expulso: BLAST,
  stupefy: { kind: "damage", fill: "M6 -21L-12 3H-1L-6 21L13 -5H2Z" },
  levioso: {
    kind: "control",
    fill: "M0 -21L10 -10L0 1L-10 -10Z",
    stroke: "M-10 8C-5 11 5 11 10 8M-17 13C-9 19 9 19 17 13M-17 -4V-14M17 -4V-14M-20 -11L-17 -14.4L-14 -11M14 -11L17 -14.4L20 -11",
  },
  glacius: {
    kind: "control",
    stroke: "M0 -20V20M-17.3 -10L17.3 10M-17.3 10L17.3 -10M-5 -17L0 -12L5 -17M-5 17L0 12L5 17M-17.2 -4.2L-10.4 -6L-12.2 -12.8M17.2 4.2L10.4 6L12.2 12.8M-17.2 4.2L-10.4 6L-12.2 12.8M17.2 -4.2L10.4 -6L12.2 -12.8",
  },
  arrestomomentum: {
    kind: "control",
    stroke: "M-11 -19H11M-11 19H11M-8 -19C-8 -8 8 8 8 19M8 -19C8 -8 -8 8 -8 19",
    fill: "M-5 17C-4 11 4 11 5 17ZM-4 -11H4L0 -4Z",
  },
  petrificus: {
    kind: "control",
    fill: "M0 -21A5.4 5.4 0 1 0 .01 -21ZM-7 -8H7L5.6 19H-5.6Z",
    stroke: "M-15 -5L15 0M-15 4L15 9M-15 13L15 18",
  },
  confundo: {
    kind: "control",
    stroke: "M0 1C3 -3 8 1 5 6C0 12 -10 8 -10 -1C-10 -11 2 -16 10 -9C18 -1 15 13 4 18",
    fill: "M-14 -20L-12.4 -15.6L-8 -14L-12.4 -12.4L-14 -8L-15.6 -12.4L-20 -14L-15.6 -15.6ZM-14 10L-12.8 13.8L-9 15L-12.8 16.2L-14 20L-15.2 16.2L-19 15L-15.2 13.8Z",
  },
  incarcerous: {
    kind: "control",
    stroke: "M0 -19A16 5.4 0 1 0 .01 -19ZM0 -9A16 5.4 0 1 0 .01 -9ZM0 1A16 5.4 0 1 0 .01 1ZM15 9C21 13 19 19 11 19",
  },
  silencio: { kind: "control", stroke: "M-20 0C-13 -10 -6 -13 0 -8C6 -13 13 -10 20 0C12 13 -12 13 -20 0ZM-9 -16V15M0 -14V17M9 -16V15" },
  accio: {
    kind: "force",
    fill: "M-17 7L-3 7L-10 19Z",
    stroke: "M-10 8C-10 -6 -2 -15 9 -15C16 -15 20 -10 20 -5C20 1 15 5 10 4C6 3 5 -2 9 -4",
  },
  depulso: {
    kind: "force",
    fill: "M4 -18L21 0L4 18L9 0Z",
    stroke: "M-4 -14L1 0L-4 14M-12 -10L-8 0L-12 10M-19 -6L-17 0L-19 6",
  },
  descendo: {
    kind: "force",
    fill: "M-6 -21H6V-3H14L0 12L-14 -3H-6Z",
    stroke: "M-20 18H-11L-7 14M20 18H11L7 14M-5 19H5",
  },
  flipendo: {
    kind: "force",
    fill: "M4 -21L19 -14L6 -5Z",
    stroke: "M7 -13C-6 -17 -17 -8 -17 3C-17 13 -9 19 0 19C9 19 16 12 16 4M-5 4L0 -2L5 4L0 10Z",
  },
  wingardium: {
    kind: "force",
    stroke: "M17 -20C-1 -18 -14 -5 -11 12C5 10 18 -2 17 -20ZM-18 20L8 -11M-5 4L-6 -6M1 -3H11",
  },
  oppugno: {
    kind: "force",
    fill: "M-20 -17L-2 -10L-18 -5L-14 -10.5ZM-14 -6L4 0L-14 6L-10 0ZM-20 17L-2 10L-18 5L-14 10.5Z",
    stroke: "M11 -17C19 -7 19 7 11 17",
  },
  revelio: {
    kind: "utility",
    stroke: "M-20 3C-12 -8 12 -8 20 3C12 14 -12 14 -20 3ZM0 -12V-20M-11 -9L-15 -16M11 -9L15 -16",
    fill: "M0 -3A6 6 0 1 0 .01 -3ZM2 -1A2.2 2.2 0 1 1 1.99 -1Z",
  },
  reparo: {
    kind: "utility",
    stroke: "M0 -19A19 19 0 1 0 .01 -19ZM4 -18L-3 -8L4 0L-4 8L2 18M-9 -6L-1 -11M-4 5L6 3M-9 14L0 11",
  },
  alohomora: { kind: "utility", ...PADLOCK },
  alohomora_l2: { kind: "utility", fill: PADLOCK.fill, stroke: `${PADLOCK.stroke}M14.5 -20V-12M20 -20V-12` },
  alohomora_l3: { kind: "utility", fill: PADLOCK.fill, stroke: `${PADLOCK.stroke}M13 -20V-12M17.8 -20V-12M22.6 -20V-12` },
  disillusionment: {
    kind: "utility",
    fill: "M-1 -20A6 6 0 0 0 -1 -8ZM-1 -4C-11 -4 -14 4 -14 19H-1Z",
    stroke: "M4 -19L7 -15.6M7 -11.6L4 -9M4 -3L9 -.4M12 4L13.4 9M14 14V18.6H10M5.4 18.6H3.4",
  },
  transformation: {
    kind: "utility",
    stroke: "M-9 -16A18.5 18.5 0 0 1 18 -4M9 16A18.5 18.5 0 0 1 -18 4M12.5 -7L18.2 -3L21 -9.4M-12.5 7L-18.2 3L-21 9.4",
    fill: "M0 0C-2 -9 -12 -9 -11 -2C-10 2 -4 3 0 0ZM0 0C2 -9 12 -9 11 -2C10 2 4 3 0 0ZM0 1.6C-5 2 -9 6 -5.6 9.6C-3 11 -.6 7 0 1.6ZM0 1.6C5 2 9 6 5.6 9.6C3 11 .6 7 0 1.6Z",
  },
  conjuration: {
    kind: "utility",
    fill: "M0 -21L2.8 -12.8L11 -10L2.8 -7.2L0 1L-2.8 -7.2L-11 -10L-2.8 -12.8Z",
    stroke: "M-16 3V15L0 20L16 15V3M-16 3L0 8L16 3M0 8V20",
  },
  vanishment: {
    kind: "utility",
    fill: "M-18 -5H-1V16H-18ZM3 -11H10V-4H3ZM3 0H8.6V5.6H3ZM13 -19H18V-14H13ZM14 -7H18V-3H14ZM4 10H7.6V13.6H4ZM12 3H15V6H12Z",
  },
  obliviate: {
    kind: "utility",
    stroke: "M-18 -14H17M-18 -5H7M-18 4H-3M-18 13H-11",
    fill: "M11 0L13.4 6.6L20 9L13.4 11.4L11 18L8.6 11.4L2 9L8.6 6.6Z",
  },
  lumos: {
    kind: "utility",
    fill: "M4 -17L7 -8L16 -5L7 -2L4 7L1 -2L-8 -5L1 -8Z",
    stroke: "M-19 20L-5 5M14 -15L17 -18M-6 -15L-9 -18M14 5L17 8",
  },
  protego: { kind: "utility", stroke: "M0 -20L17 -14V0C17 10 9 17 0 21C-9 17 -17 10 -17 0V-14Z", fill: "M0 -11L7.6 -1L0 10L-7.6 -1Z" },
  apparition: {
    kind: "utility",
    stroke: "M-10 -19C-10 -8 10 -9 10 0C10 9 -10 8 -10 19M10 -19C10 -8 -10 -9 -10 0C-10 9 10 8 10 19",
  },
  fiendfyre: {
    kind: "dark",
    fill: "M0 -21C3 -13 8 -10 9 -3C11 -6 11 -9 10 -12C16 -6 19 1 17 8C15 16 8 20 0 20C-8 20 -15 16 -17 8C-19 1 -16 -6 -10 -12C-11 -9 -11 -6 -9 -3C-8 -10 -3 -13 0 -21ZM-11 3L-2 8L-8 11.4ZM11 3L2 8L8 11.4Z",
  },
  crucio: { kind: "dark", stroke: "M-14 -19L-7 -8L-14 0L-7 8L-14 19M14 -19L7 -8L14 0L7 8L14 19", fill: "M0 -16L3.2 0L0 16L-3.2 0Z" },
  imperius: {
    kind: "dark",
    stroke: "M-16 -19H16M-13 -19L-12 4L-5 7M13 -19L12 4L5 7M0 -19V-9",
    fill: "M0 -9A4.8 4.8 0 1 0 .01 -9ZM-5 3H5L3.6 20H-3.6Z",
  },
  avadakedavra: {
    kind: "dark",
    fill: "M0 -20C-11 -20 -17 -12 -17 -4C-17 2 -14 6 -9 8V18H9V8C14 6 17 2 17 -4C17 -12 11 -20 0 -20ZM-7 -7A4.2 4.2 0 1 0 -6.99 -7ZM7 -7A4.2 4.2 0 1 0 7.01 -7ZM0 4L2.6 9H-2.6Z",
  },
};
const UNKNOWN_GLYPH = {
  kind: "neutral",
  fill: "M0 -11L3 -3L11 0L3 3L0 11L-3 3L-11 0L-3 -3Z",
  stroke: "M0 -19A19 19 0 1 0 .01 -19Z",
};
const GLYPH_PREFIX = /^spell_/;

function findGlyph(spell) {
  const name = String(spell).toLowerCase().replace(GLYPH_PREFIX, "");
  return Object.hasOwn(GLYPHS, name) ? GLYPHS[name] : UNKNOWN_GLYPH;
}

function drawGlyph({ fill, stroke }) {
  return [
    ...(stroke ? [shape("path", { class: "line", d: stroke })] : []),
    ...(fill ? [shape("path", { class: "solid", d: fill })] : []),
  ];
}
