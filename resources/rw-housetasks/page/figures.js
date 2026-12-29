// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const FIGURE_BOX = "0 0 320 220";
const FIGURE_BRIGHT = 4;
const FIGURES = {
  gryffindor: {
    stars: [[22, 92], [50, 66], [68, 38], [102, 28], [130, 52], [134, 88], [108, 114], [66, 112], [182, 64], [236, 70], [270, 46], [296, 18], [250, 116], [238, 152], [248, 194], [208, 130], [146, 136], [138, 164], [144, 196]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 7], [4, 8], [8, 9], [9, 10], [10, 11], [9, 12], [12, 13], [13, 14], [12, 15], [15, 16], [16, 6], [16, 17], [17, 18]],
  },
  hufflepuff: {
    stars: [[20, 146], [56, 112], [88, 92], [98, 74], [114, 94], [168, 66], [224, 74], [262, 104], [302, 122], [252, 144], [256, 180], [232, 182], [212, 150], [150, 156], [138, 184], [112, 184], [108, 150], [62, 150]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 0], [0, 4]],
  },
  ravenclaw: {
    stars: [[146, 62], [122, 46], [146, 28], [172, 34], [178, 62], [214, 62], [262, 20], [306, 34], [290, 84], [254, 112], [204, 118], [186, 154], [204, 200], [160, 186], [116, 200], [134, 154], [116, 118], [66, 112], [30, 84], [14, 34], [58, 20], [106, 62]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 0]],
  },
  slytherin: {
    stars: [[20, 74], [46, 60], [70, 34], [102, 30], [120, 54], [112, 86], [88, 112], [72, 146], [90, 180], [128, 190], [160, 168], [170, 130], [196, 102], [230, 108], [244, 142], [256, 176], [286, 180], [304, 154]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17]],
  },
};

function buildFigure(house) {
  const { stars, lines } = FIGURES[house];
  const figure = shape("svg", { class: "figure", viewBox: FIGURE_BOX, "aria-hidden": "true" }, [
    ...lines.map(([from, to]) => shape("path", { class: "figure-line", "data-last": Math.max(from, to), d: `M${stars[from].join(" ")}L${stars[to].join(" ")}` })),
    ...stars.map(([x, y], index) => shape("g", { class: "figure-star", "data-last": index }, [
      shape("circle", { cx: x, cy: y, r: index % FIGURE_BRIGHT === 0 ? 3.4 : 2.4 }),
      shape("path", { d: glintPath(x, y, index % FIGURE_BRIGHT === 0 ? 10 : 7) }),
    ])),
  ]);
  figure.dataset.house = house;
  return figure;
}

function lightFigure(figure, share) {
  const count = FIGURES[figure.dataset.house].stars.length;
  const lit = share > 0 ? Math.max(1, Math.min(count, Math.floor(share * count))) : 0;
  for (const part of figure.children) part.classList.toggle("lit", Number(part.dataset.last) < lit);
  figure.classList.toggle("whole", share >= 1);
  return figure;
}
