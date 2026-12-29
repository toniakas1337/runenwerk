// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const VESSELS = {
  hunger: {
    body: "M12 8.2C9.4 5.6 3.4 6.6 3.4 13.6C3.4 19.6 7.6 24.2 12 22.6C16.4 24.2 20.6 19.6 20.6 13.6C20.6 6.6 14.6 5.6 12 8.2Z",
    trim: "M12 8.2C12 5.6 12.9 3.6 14.6 2.2M11.6 5.6C10.4 3.8 8 3.4 6.6 4C7.6 5.8 9.8 6.4 11.6 5.6Z",
    level: { x: 3, y: 6, width: 18, height: 17.2 },
    sparkle: [20.4, 6.6],
  },
  thirst: {
    body: "M5 3H19C19 10.4 16.2 14.4 12 14.4C7.8 14.4 5 10.4 5 3Z",
    trim: "M12 14.4V20.4M7 23.6C7 21.8 9.2 20.4 12 20.4C14.8 20.4 17 21.8 17 23.6Z",
    level: { x: 5, y: 3, width: 14, height: 11.4 },
    sparkle: [20.6, 2.2],
  },
};
const SPARKLE_SIZE = 2.4;
const VESSEL_FULL = 100;

function drawVessel(svg, kind) {
  const { body, trim, level, sparkle } = VESSELS[kind];
  const clip = `clip-${kind}`;
  svg.replaceChildren(
    shape("clipPath", { id: clip }, [shape("path", { d: body })]),
    shape("g", { "clip-path": `url(#${clip})` }, [shape("rect", { class: "liquid", ...level })]),
    shape("path", { class: "outline", d: body }),
    shape("path", { class: "outline", d: trim }),
    shape("path", { class: "sparkle", d: glintPath(...sparkle, SPARKLE_SIZE) }),
  );
}

function fillVessel(svg, value) {
  setVars(svg, { share: round(Math.min(1, Math.max(0, value / VESSEL_FULL))) });
}
