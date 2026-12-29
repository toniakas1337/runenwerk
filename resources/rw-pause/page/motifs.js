// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SVG_SPACE = "http://www.w3.org/2000/svg";
const MOTIF_OF = {
  "rw-school/book": "schoolbook",
  "rw-chronicle/journal": "chronicle",
  "rw-post/mailbox": "post",
  "rw-handbook/handbook": "handbook",
  "rw-handbook/rules": "rules",
  "rw-handbook/report": "report",
};
const MOTIFS = {
  map: {
    shapes: [
      ["paper", "M-44 -24L-15 -34V24L-44 34Z"], ["tan", "M-15 -34L15 -24V34L-15 24Z"], ["paper", "M15 -24L44 -34V24L15 34Z"],
      ["sky", "M24 -27L44 -34V-12Q32 -8 24 -14Z"], ["green", "M-44 12Q-30 4 -20 26L-44 34Z"],
      ["red", "M27 6L31 2L35 6L39 2L43 6L39 10L43 14L39 18L35 14L31 18L27 14L31 10Z"],
    ],
    lines: ["M-34 -8Q-24 -20 -12 -8T10 6T26 10"],
  },
  inventory: {
    shapes: [
      ["leather", "M-36 -10H36V26Q36 36 26 36H-26Q-36 36 -36 26Z"], ["tan", "M-40 -14Q-40 -24 -30 -24H30Q40 -24 40 -14L33 8Q0 22 -33 8Z"],
      ["gold", "M-7 4H7V22H-7Z"], ["blue", "M12 -24L20 -46L32 -42L26 -24Z"], ["paper", "M-26 -24L-24 -42H-4L-6 -24Z"],
    ],
    lines: ["M-28 18V30M28 18V30", "M0 8V16"],
  },
  gear: {
    shapes: [
      ["violet", "M-22 18L-4 -26Q-6 -38 -24 -40Q4 -52 12 -30L24 18Q0 28 -22 18Z"], ["gold", "M-25 14Q0 26 26 14L29 24Q0 36 -29 24Z"],
      ["blue", "M-46 28Q-40 18 -27 20Q0 34 28 20Q42 18 47 28Q0 50 -46 28Z"],
    ],
    lines: ["M4 -20Q8 -4 6 8"],
  },
  schoolbook: {
    shapes: [
      ["paper", "M-28 28H34V40H-28Z"], ["blue", "M-34 -34Q-34 -42 -26 -42H32V30H-26Q-34 30 -34 38Z"], ["sky", "M-34 -34Q-34 -42 -26 -42H-22V30H-26Q-34 30 -34 38Z"],
      ["gold", "M5 -28L9 -11L26 -7L9 -3L5 14L1 -3L-16 -7L1 -11Z"], ["red", "M12 30H22V48L17 42L12 48Z"],
    ],
    lines: ["M-15 -7A20 20 0 1 1 25 -7A20 20 0 1 1 -15 -7"],
  },
  chronicle: {
    shapes: [
      ["paper", "M0 0Q-20 -14 -46 -6V32Q-20 24 0 38Z"], ["white", "M0 0Q20 -14 46 -6V32Q20 24 0 38Z"], ["leather", "M-46 32Q-20 24 0 38Q20 24 46 32V40Q20 34 0 46Q-20 34 -46 40Z"],
      ["sky", "M6 18L10 4Q10 -28 36 -48Q42 -20 16 4Z"], ["blue", "M10 4Q10 -28 36 -48Q30 -24 13 4Z"],
    ],
    lines: ["M-38 6Q-22 2 -8 10M-38 15Q-22 11 -8 19", "M22 14Q32 9 40 11"],
  },
  post: {
    shapes: [
      ["brown", "M-24 -34L-18 -24H18L24 -34Q34 -10 28 8Q20 28 0 30Q-20 28 -28 8Q-34 -10 -24 -34Z"], ["tan", "M-13 2Q0 -6 13 2Q14 20 0 28Q-14 20 -13 2Z"],
      ["leather", "M-29 -8Q-14 4 -18 24Q-34 14 -29 -8Z"], ["leather", "M29 -8Q14 4 18 24Q34 14 29 -8Z"],
      ["gold", "M-21 -15A10 10 0 1 1 -1 -15A10 10 0 1 1 -21 -15"], ["gold", "M1 -15A10 10 0 1 1 21 -15A10 10 0 1 1 1 -15"],
      ["flame", "M0 -12L5 -5L0 3L-5 -5Z"], ["white", "M-24 24H24V46H-24Z"], ["red", "M-6 38A6 6 0 1 1 6 38A6 6 0 1 1 -6 38"],
    ],
    lines: ["M-24 24L0 38L24 24"],
    dots: [[-11, -15, 4], [11, -15, 4]],
  },
  handbook: {
    shapes: [
      ["leather", "M-22 34H22L27 44H-27Z"], ["flame", "M-20 -14H20L24 34H-24Z"], ["gold", "M0 -8Q16 10 10 22Q6 32 0 32Q-6 32 -10 22Q-16 10 0 -8Z"], ["white", "M0 10Q7 18 4 25Q0 30 -4 25Q-7 18 0 10Z"],
      ["steel", "M-26 -14L-12 -30H12L26 -14Z"], ["steel", "M-6 -30H6V-36H-6Z"],
    ],
    lines: ["M-9 -36A9 9 0 1 1 9 -36", "M-20 -14L-24 34M20 -14L24 34"],
  },
  rules: {
    shapes: [
      ["gold", "M-4 -34H4V34H-4Z"], ["gold", "M-20 34H20L26 44H-26Z"], ["gold", "M-7 -40A7 7 0 1 1 7 -40A7 7 0 1 1 -7 -40"], ["tan", "M-40 -30H40V-24H-40Z"],
      ["sky", "M-50 10H-18Q-22 24 -34 24Q-46 24 -50 10Z"], ["red", "M18 10H50Q46 24 34 24Q22 24 18 10Z"],
    ],
    lines: ["M-34 -24L-49 10M-34 -24L-19 10M34 -24L19 10M34 -24L49 10"],
  },
  report: {
    shapes: [
      ["brown", "M-6 -46H6L8 -24H-8Z"], ["gold", "M-10 -24H10Q22 -18 24 4Q26 20 38 28H-38Q-26 20 -24 4Q-22 -18 -10 -24Z"], ["flame", "M-38 28H38V35H-38Z"], ["red", "M-8 35H8Q8 45 0 45Q-8 45 -8 35Z"],
    ],
    lines: ["M-13 -8Q-15 10 -20 20", "M-46 -8Q-52 6 -46 20M46 -8Q52 6 46 20"],
  },
  settings: {
    shapes: [
      ["gold", "M-44 0A44 44 0 1 1 44 0A44 44 0 1 1 -44 0"], ["blue", "M-35 0A35 35 0 1 1 35 0A35 35 0 1 1 -35 0"], ["tan", "M-22 -6A20 20 0 1 1 18 -6A20 20 0 1 1 -22 -6"],
      ["sky", "M-14 -6A12 12 0 1 1 10 -6A12 12 0 1 1 -14 -6"], ["white", "M-4 -32L4 0L-4 32L-12 0Z"],
    ],
    lines: ["M0 -44V-36M0 44V36M-44 0H-36M44 0H36"],
  },
  quit: {
    shapes: [
      ["steel", "M-34 44V-10Q-34 -46 0 -46Q34 -46 34 -10V44H24V-10Q24 -36 0 -36Q-24 -36 -24 -10V44Z"], ["blue", "M-24 44V-10Q-24 -36 0 -36Q24 -36 24 -10V44Z"],
      ["leather", "M-24 44V-10Q-24 -36 0 -36L8 -20V44Z"], ["gold", "M-4 6A4 4 0 1 1 4 6A4 4 0 1 1 -4 6"], ["white", "M16 -22L18 -16L24 -14L18 -12L16 -6L14 -12L10 -14L14 -16Z"],
    ],
    lines: ["M-24 -6H8M-24 26H8"],
  },
  letter: {
    shapes: [["white", "M-42 -26H42V28H-42Z"], ["paper", "M-42 -26H42L0 8Z"], ["red", "M-9 6A9 9 0 1 1 9 6A9 9 0 1 1 -9 6"]],
    lines: ["M-42 28L-12 -1M42 28L12 -1"],
  },
  resume: {
    shapes: [["leather", "M-42 38L-36 44L22 -10L16 -16Z"], ["gold", "M-42 38L-36 44L-24 33L-30 27Z"], ["white", "M26 -48L30 -28L48 -24L30 -20L26 0L22 -20L4 -24L22 -28Z"]],
    lines: ["M44 -44L38 -38M46 0L40 -6"],
  },
};

function svg(tag, attributes = {}, children = []) {
  const el = document.createElementNS(SVG_SPACE, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  el.append(...children);
  return el;
}

function motif(id, className) {
  const { shapes, lines = [], dots = [] } = MOTIFS[id];
  return svg("g", { class: className }, [
    ...shapes.map(([color, d]) => svg("path", { class: "tint", d, style: `fill: var(--rw-paint-${color})` })),
    ...lines.map((d) => svg("path", { class: "stroke", d })),
    ...dots.map(([cx, cy, r]) => svg("circle", { class: "dot", cx, cy, r })),
  ]);
}

function motifOf(id) {
  const name = MOTIF_OF[id] ?? id;
  return Object.hasOwn(MOTIFS, name) ? name : "letter";
}
