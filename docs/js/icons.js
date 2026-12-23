// Единый набор иконок: сетка 48×48, одна толщина линии, без заливок.
// pathLength="1" у каждой фигуры позволяет прорисовывать любую иконку одной CSS-анимацией.

const n = x => Math.round(x * 100) / 100;
const line = pts => "M" + pts.map(p => p.map(n).join(" ")).join("L");
const path = d => `<path d="${d}"/>`;
const dot = (x, y, r) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}"/>`;

/** Ярус торта с волнистым краем крема. */
const tier = (w, y, h) => {
  const x = 24 - w / 2, step = w / 4;
  return path(`M${n(x)} ${n(y + h)}V${n(y + 2)}q0-2 2-2h${n(w - 4)}q2 0 2 2v${n(h - 2)}`)
    + path(`M${n(x)} ${n(y + h * .36)}` + `q${n(step / 2)} ${n(h * .36)} ${n(step)} 0`.repeat(4));
};
const cake = tiers => {
  const h = [17, 14, 11, 8.5][tiers - 1];
  let y = 40, out = path("M5 40h38");
  for (let i = 0; i < tiers; i++) out += tier(31 - i * (tiers > 3 ? 7 : 9), y -= h, h);
  return out;
};
const hex = (cx, cy, r) => path(line([...Array(6)].map((_, i) => [cx + r * Math.sin(i * Math.PI / 3), cy - r * Math.cos(i * Math.PI / 3)])) + "z");
const candle = x => path(`M${x} 24v-8`) + path(`M${x} 13c-2.600-2.200-.5-4.200 0-6 .5 1.800 2.600 3.800 0 6z`);
const spiral = [...Array(90)].map((_, i) => {
  const a = i / 89 * Math.PI * 5.6, r = 1.5 + i / 89 * 13.5 + 1.1 * Math.sin(a * 2.5) * (i / 89);
  return [24 + r * Math.cos(a), 21 + r * Math.sin(a)];
});
const wheel = x => `<g class="wheel">${dot(x, 37, 6)}${path(`M${x - 6} 37h12M${x} 31v12`)}</g>`;

const SHAPES = {
  crown: path("M9 35 6 15l10 9 8-14 8 14 10-9-3 20zM10 40h28"),
  cake1: cake(1), cake2: cake(2), cake3: cake(3), cake4: cake(4),
  rings: dot(17, 31, 10) + dot(31, 31, 10) + path("M12 14l3.500-5h7l3.500 5-7 7zM12 14h14"),
  candles: path("M5 40h38") + tier(31, 24, 16) + candle(15) + candle(24) + candle(33),
  slice: path("M6 25 33 11c6 2 9 7 9 14v14H6zM6 25h36M6 32h36") + dot(35, 7, 3),
  cupcake: path("M13 27h22l-3 14H16zM20 27l1 14M28 27l-1 14") + path("M13 27c-5-4-1-9 3-8-1-6 4-7 8-13 4 6 9 7 8 13 4-1 8 4 3 8z"),
  honey: hex(24, 13, 8.6) + hex(16.500, 26, 8.6) + hex(31.500, 26, 8.6) + path("M31.500 38c-3 4-2.500 6.500 0 6.500s3-2.500 0-6.500z"),
  chocolate: path("M14 6h20q2 0 2 2v32q0 2-2 2H14q-2 0-2-2V8q0-2 2-2zM24 6v36M12 18h24M12 30h24"),
  napoleon: [9, 21, 33].map(y => path(`M9 ${y}h30q2 0 2 2v2q0 2-2 2H9q-2 0-2-2v-2q0-2 2-2z`)).join("") + [18, 30].map(y => path(`M8 ${y}q2 2.500 4 0t4 0 4 0 4 0 4 0 4 0 4 0 4 0`)).join(""),
  strawberry: path("M24 43C13 37 8 28 10 20c2-5 9-6 14-3 5-3 12-2 14 3 2 8-3 17-14 23z") + path("M24 17V8M24 17l-8-6M24 17l8-6") + path("M17 25v1M24 24v1M31 25v1M20 32v1M28 32v1"),
  pistachio: path("M24 43c-11-3-16-13-13-24 2-7 7-11 13-14 6 3 11 7 13 14 3 11-2 21-13 24z") + path("M24 5c-5 7-7 13-7 20 0 8 3 14 7 18 4-4 7-10 7-18 0-7-2-13-7-20z"),
  whisk: path("M24 4v14M20 18h8") + path("M24 18c-13 5-14 23 0 26 14-3 13-21 0-26z") + path("M24 18c-5 6-5 20 0 26 5-6 5-20 0-26z"),
  pearls: [...Array(9)].map((_, i) => { const t = i / 8 * 2 - 1; return dot(24 + 18 * t, 33 - 18 * t * t, i === 4 ? 4 : 2.6); }).join(""),
  berries: dot(15, 34, 8) + dot(33, 36, 7) + path("M15 26C17 16 23 9 32 7M33 29c1-9 0-16-1-22") + path("M32 7c5-3 9-1 11 3-5 3-9 1-11-3z"),
  rose: path(line(spiral)) + path("M24 37v8M24 43c5 0 8-2 9-5-5-1-8 1-9 5z"),
  leaf: path("M24 43V20") + path("M24 30C12 30 8 22 8 12c10 0 16 6 16 18z") + path("M24 24c0-10 5-16 16-17 0 11-5 17-16 17z"),
  clock: dot(24, 24, 18) + path("M24 13v11l8 5"),
  carriage: path("M11 17c0-6 5-9 13-9s13 3 13 9c0 8-3 13-7 14H18c-4-1-7-6-7-14z") + path("M18 13h12v8H18zM24 21v10") + path("M21 8l-1-4 2.500 1.500L24 2l1.500 3.500L28 4l-1 4") + wheel(14) + wheel(34),
  pin: path("M24 44C14 32 10 26 10 19a14 14 0 0 1 28 0c0 7-4 13-14 25z") + dot(24, 19, 5),
  phone: path("M15 6h5l4 10-5 4c2 5 4 7 9 9l4-5 10 4v5c0 5-4 8-8 8C20 40 8 28 7 14c0-4 3-8 8-8z"),
  user: dot(24, 16, 8) + path("M8 42c1-10 7-15 16-15s15 5 16 15"),
  calendar: path("M9 10h30q2 0 2 2v27q0 2-2 2H9q-2 0-2-2V12q0-2 2-2zM7 19h34M16 6v8M32 6v8") + path("M24 36c-4-3-6-5-6-7.500 0-3 4-4 6-1 2-3 6-2 6 1 0 2.500-2 4.500-6 7.500z"),
  gift: path("M9 22v20h30V22M6 14h36v8H6zM24 14v28") + path("M24 14c-4-9-13-10-13-4 0 4 7 4 13 4zM24 14c4-9 13-10 13-4 0 4-7 4-13 4z"),
  wallet: path("M38 15V8H10c-5 0-5 7 0 7h31v26H10c-3 0-4-2-4-4V12") + dot(34, 28, 2.5),
  pen: path("M8 40l3-10L33 8l7 7-22 22zM28 13l7 7M22 42h18"),
  weight: path("M14 18h20l6 23H8z") + dot(24, 12, 6),
  bag: path("M8 17h32l-3 25H11zM16 17c0-12 16-12 16 0") + path("M18 33l-2-7 5 3 3-5 3 5 5-3-2 7z"),
  share: path("M24 30V6M16 13l8-8 8 8M12 21H8v22h32V21h-4"),
  guests: dot(17, 17, 7) + path("M4 41c1-10 6-14 13-14s12 4 13 14") + path("M30 11a7 7 0 0 1 0 13M35 28c5 1 8 5 9 13"),
  zoom: path("M29 7h12v12M41 7 28 20M19 41H7V29M7 41l13-13"),
  chat: path("M7 42l3-9A18 18 0 1 1 16 39.500z") + path("M17 16c-1 6 7 15 14 15 1.600 0 3-2 3-3.600l-4.600-2.400-2.400 2.400c-3-1.200-5.400-3.600-6.600-6.600L22.800 18l-2.200-4c-1.600 0-3.200.600-3.600 2z"),
};

export const icon = (name, cls = "") =>
  `<svg class="ic ${cls}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${(SHAPES[name] || SHAPES.crown).replace(/<(path|circle)/g, '<$1 pathLength="1"')}</svg>`;

/** Подставляет иконки в готовую разметку: <i data-icon="pin"></i> */
export const hydrateIcons = root => root.querySelectorAll("i[data-icon]").forEach(el => { el.outerHTML = icon(el.dataset.icon, el.className); });

export const iconNames = Object.keys(SHAPES);

export const seal = () => `<svg class="wax" viewBox="152 220 96 96" aria-hidden="true"><defs><radialGradient id="wax-done" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#8a2c38"/><stop offset=".55" stop-color="#5c1820"/><stop offset="1" stop-color="#350b10"/></radialGradient></defs>
  <path fill="url(#wax-done)" d="M200 226c11-1 17 5 26 10 9 4 15 11 16 22 2 10 0 18-4 27-5 9-12 16-23 21-9 5-19 4-29 1-11-3-19-9-24-19-6-9-6-19-3-29 3-11 8-20 18-25 8-5 13-8 23-8z"/><circle cx="200" cy="268" r="29"/><path class="mark" d="M185 279l-3-20 9 8 9-13 9 13 9-8-3 20zM186 284h28"/></svg>`;
