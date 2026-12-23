// Надпись кремом на верху торта: буквы ложатся на плоскость торта и получают объём, блик и тень.
import { letteringLayout, topPoint } from "./core.js";

const FONT = "Pacifico", S = 1.5; // точек холста на точку картинки 800×800
const AREA = { x: 130, y: 120, w: 540, h: 400 }; // верх торта на картинке
const W = AREA.w * S, H = AREA.h * S;

const sheet = () => Object.assign(document.createElement("canvas"), { width: W, height: H });
let pen;

/** Размытие квадратом по строкам и столбцам, дважды: почти гауссово и работает во всех браузерах. */
function blur(src, r) {
  let a = src, b = new Float32Array(src.length);
  const pass = (from, to, lines, step, length, jump) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const at = i => from[l * step + Math.max(0, Math.min(length - 1, i)) * jump];
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < length; i++) { to[l * step + i * jump] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
  };
  for (let n = 0; n < 2; n++) { const t = new Float32Array(a.length); pass(a, b, H, W, W, 1); pass(b, t, W, 1, H, W); a = t; }
  return a;
}

function draw(canvas, text, color, top) {
  canvas.width = W; canvas.height = H; // заодно очищает холст
  if (!text) return;
  pen ??= sheet().getContext("2d", { willReadFrequently: true });
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, W, H);
  pen.font = `100px ${FONT}`;
  const { size, lines } = letteringLayout(text, s => pen.measureText(s).width / 100, top);
  Object.assign(pen, { textAlign: "center", lineJoin: "round", lineCap: "round", lineWidth: 5 });
  let thick = 0;
  for (const line of lines) {
    const p = topPoint(line.y), k = size / 100;
    pen.setTransform(p.sx * k * S, 0, 0, p.sy * k * S, (p.x - AREA.x) * S, (p.y - AREA.y) * S);
    pen.strokeText(line.text, 0, 33);
    pen.fillText(line.text, 0, 33);
    thick = p.sx * size * S;
  }
  const src = pen.getImageData(0, 0, W, H).data, A = new Float32Array(W * H);
  for (let i = 0; i < A.length; i++) A[i] = src[i * 4 + 3] / 255;

  // Высота жгутика крема: у края ноль, посередине круглая спинка
  const half = Math.max(2, Math.round(thick * .05)), wide = blur(A, half), dome = new Float32Array(A.length);
  for (let i = 0; i < A.length; i++) dome[i] = A[i] * Math.sqrt(Math.max(0, Math.min(1, wide[i] * 2 - .85)));
  const h = blur(dome, 1), face = new ImageData(W, H), side = new ImageData(W, H), dark = color.map(c => c * .42);
  const slope = half * 1.5, L = [-.55, -.5, .67], N = [-.33, -.3, .895]; // свет слева сверху, как в сцене
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (!A[i]) continue;
    let nx = (h[i - 1] - h[i + 1]) * slope, ny = (h[i - W] - h[i + W]) * slope;
    const d = 1 / Math.hypot(nx, ny, 1);
    nx *= d; ny *= d;
    const light = .5 + .62 * Math.max(0, nx * L[0] + ny * L[1] + d * L[2]);
    const shine = 70 * Math.max(0, nx * N[0] + ny * N[1] + d * N[2]) ** 26;
    for (let c = 0; c < 3; c++) { face.data[i * 4 + c] = color[c] * light + shine; side.data[i * 4 + c] = dark[c]; }
    face.data[i * 4 + 3] = side.data[i * 4 + 3] = A[i] * 255;
  }
  const shade = new ImageData(W, H), soft = blur(A, Math.max(3, half));
  for (let i = 0; i < A.length; i++) { shade.data[i * 4] = 30; shade.data[i * 4 + 1] = 12; shade.data[i * 4 + 2] = 8; shade.data[i * 4 + 3] = soft[i] * 120; }

  const out = canvas.getContext("2d"), lift = Math.max(2, Math.round(half * .9));
  const put = (data, dx, dy) => { const c = sheet(); c.getContext("2d").putImageData(data, 0, 0); out.drawImage(c, dx, dy); return c; };
  put(shade, half * .9, half * .7);
  const wall = put(side, 0, 0);
  for (let i = 1; i < lift; i++) out.drawImage(wall, 0, -i);
  put(face, 0, -lift);
}

let last = 0;
/** canvases: где показать надпись; color: цвет крема [r, g, b]; top: докуда свободен верх торта (его занимает декор). */
export async function icing(canvases, text, color, top) {
  const turn = ++last;
  if (text) await document.fonts?.load(`40px ${FONT}`, text).catch(() => {});
  if (turn !== last) return;
  requestAnimationFrame(() => {
    if (turn !== last) return;
    const [first, ...copies] = canvases;
    draw(first, text, color, top);
    copies.forEach(c => { c.width = W; c.height = H; c.getContext("2d").drawImage(first, 0, 0); });
  });
}
