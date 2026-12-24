// Рисует круг картин видеочипом (WebGL). Раньше каждая картина была собрана из 3D-слоёв,
// всего около ста, и телефон не успевал. Геометрия прежняя: круг, наклон 11°, перспектива из CSS.
import { ringPlace, ringSlots, wrap } from "./core.js";

const COLUMNS = 24;  // из скольких узких полос складывается изогнутая картина
const SLOW = 24;     // кадр дольше 24 мс: телефон не успевает
const RAD = Math.PI / 180, TILT_C = Math.cos(11 * RAD), TILT_S = Math.sin(11 * RAD);

const VERTEX = `
attribute vec2 at;                       // картина: 0..1 по ширине и высоте; тень: те же углы
uniform vec4 ring;                       // радиус, ширина картины, перспектива, высота глаз
uniform vec2 size, turn;                 // размер холста; угол и дуга картины
uniform mediump float floor_;
varying vec2 uv;
void main() {
  uv = at;
  float r = ring.x, w = ring.y, x, y, depth;
  if (floor_ > .5) {
    vec2 q = (at * 2. - 1.) * vec2(.58, .38) * w;
    y = .6 * w;
    x = (r + q.y) * sin(turn.x) + q.x * cos(turn.x);
    depth = (r + q.y) * cos(turn.x) - q.x * sin(turn.x);
  } else {
    float a = turn.x + (at.x - .5) * turn.y;
    y = mix(-.69, .56, at.y) * w;
    x = r * sin(a);
    depth = r * cos(a);
  }
  float c = ${TILT_C.toFixed(6)}, s = ${TILT_S.toFixed(6)}, far = (ring.z + r - depth * c + y * s) / ring.z;
  float down = .87 * w + y * c + depth * s - ring.w;
  gl_Position = vec4(2. * x / size.x, far * (1. - 2. * ring.w / size.y) - 2. * down / size.y, 0., far);
}`;
const FRAGMENT = `
precision mediump float;
uniform sampler2D photo;
uniform vec4 look;                       // видимость, затемнение, золото рамки, есть ли фото
uniform mediump float floor_;
uniform float wide;
varying vec2 uv;
void main() {
  if (floor_ > .5) {
    float d = length(uv * 2. - 1.), a = d < .45 ? mix(.95, .6, d / .45) : .6 * max(0., 1. - (d - .45) / .55);
    gl_FragColor = vec4(vec3(.0235, .0078, .0039) * a, a) * look.x;
    return;
  }
  vec3 dark = vec3(.102, .059, .039), color = mix(dark, texture2D(photo, uv).rgb, look.w * (1. - look.y));
  vec2 side = min(uv, 1. - uv) * vec2(1., 1.25) * wide;
  float line = 1. - smoothstep(.7, 1.5, min(side.x, side.y));
  vec3 rim = look.z < 0. ? vec3(.97, .945, .9) : vec3(.776, .651, .392);
  color = mix(color, rim, line * (look.z < 0. ? 1. : .42 + .58 * look.z));
  gl_FragColor = vec4(color, 1.) * look.x;
}`;

export function createRing(root, ring) {
  const canvas = document.createElement("canvas"), probe = document.createElement("canvas").getContext("2d");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, depth: false, powerPreference: "low-power" });
  canvas.setAttribute("aria-hidden", "true");
  root.classList.toggle("plain", !gl); // без WebGL показываем одно переднее фото
  let w = 0, width = 0, height = 0, dpr = 1, sharp = 2, frames = 0, spent = 0, before = 0, bad = 0, tuned = false, radius = 1, persp = 1, eyeY = 0, slots = 6, span = 0;
  let cards = [], photos = [], shown = [], ready = 0, last = "", at = {};

  function start() {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      console.error("Карусель:", gl.getProgramInfoLog(program));
      root.classList.add("plain");
      return;
    }
    gl.useProgram(program);
    at = Object.fromEntries(["ring", "size", "turn", "floor_", "look", "wide"].map(n => [n, gl.getUniformLocation(program, n)]));
    const points = [];
    for (let k = 0; k <= COLUMNS; k++) points.push(k / COLUMNS, 0, k / COLUMNS, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const slot = gl.getAttribLocation(program, "at");
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Один раз отдаёт фото видеочипу, уменьшив до нужного размера. */
  function load(i) {
    const img = cards[i].querySelector("img");
    if (!gl || gl.isContextLost() || !w || !img.naturalWidth || photos[i]) return;
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = w * Math.min(2, devicePixelRatio) > 400 ? 1024 : 512; // степень двойки нужна для сглаживания
    // вырезаем середину 4:5 и растягиваем на квадрат, на картине пропорции вернутся
    const iw = Math.min(img.naturalWidth, img.naturalHeight * .8), ih = iw * 1.25;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (img.naturalWidth - iw) / 2, (img.naturalHeight - ih) / 2, iw, ih, 0, 0, c.width, c.height);
    photos[i] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, photos[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready++;
  }

  if (gl) {
    start();
    // Телефон может отобрать видеопамять у свёрнутой вкладки: собираем всё заново
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); photos = []; });
    canvas.addEventListener("webglcontextrestored", () => { start(); last = ""; cards.forEach((_, i) => load(i)); });
  }

  /** Та же формула, что в VERTEX: точка на круге → место на экране. */
  function project(angle, y) {
    const depth = radius * Math.cos(angle), k = persp / (persp + radius - depth * TILT_C + y * TILT_S);
    return [width / 2 + radius * Math.sin(angle) * k, eyeY + (.87 * w + y * TILT_C + depth * TILT_S - eyeY) * k];
  }

  const view = {
    get radius() { return radius; },
    get slots() { return slots; },
    /** Новый набор карточек. Фото, которые уже у видеочипа, не грузим второй раз. */
    use(list) {
      const known = new Map(cards.map((c, i) => [c.querySelector("img").src, photos[i]]));
      cards = list;
      photos = cards.map(c => { const src = c.querySelector("img").src, found = known.get(src); known.delete(src); return found; });
      if (gl) known.forEach(t => t && gl.deleteTexture(t));
      ring.prepend(canvas);
      cards.forEach((card, i) => {
        const img = card.querySelector("img"), done = () => cards[i] === card && load(i);
        // сначала раскодировать фото в стороне, иначе первый показ подвесит кадр
        const decode = () => img.decode().then(done, done);
        if (img.complete && img.naturalWidth) decode(); else img.addEventListener("load", decode, { once: true });
      });
    },
    measure() {
      w = cards[0]?.offsetWidth || 0;
      if (!w) return;
      slots = ringSlots(cards.length);
      span = 360 / slots * .94 * RAD;
      radius = w / span;
      height = Math.round(w * 2);
      const css = getComputedStyle(root);
      persp = parseFloat(css.perspective); eyeY = parseFloat(css.perspectiveOrigin.split(" ")[1]);
      // холст не шире самого круга с тенями: лишние точки тоже стоят времени
      let half = 0;
      for (let a = 1; a < 3; a += .1) half = Math.max(half, (radius + .4 * w) * Math.sin(a) * persp / (persp + radius - radius * Math.cos(a) * TILT_C));
      width = Math.min(root.clientWidth, 2 * Math.ceil(half + .2 * w));
      dpr = Math.min(sharp, devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      canvas.style.left = `${(root.clientWidth - width) / 2}px`; canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      cards.forEach((_, i) => load(i));
      last = "";
    },
    /** Слабый телефон: если кадры идут медленно, рисуем с меньшей чёткостью. Не помогло (например,
        телефон сам держит 30 кадров ради батареи) — возвращаем чёткость и больше не трогаем. */
    adapt(ms) {
      if (tuned || ms > 200 || ready < cards.length) return;
      spent += ms;
      if (++frames < 45) return;
      const average = spent / frames;
      frames = spent = 0;
      if (before && average > before * .9) { sharp = dpr / .75; tuned = true; return view.measure(); }
      before = 0;
      bad = average > SLOW ? bad + 1 : 0;
      if (bad < 2) return;
      if (dpr <= 1) { tuned = true; return; }
      before = average; bad = 1;
      sharp = dpr * .75;
      view.measure();
    },
    draw(pos, front) {
      if (!w || !cards.length) return;
      const card = cards[front], flat = card.classList.contains("flat"), focus = card.matches(":focus-visible");
      const contrast = Boolean(document.documentElement.dataset.scheme), key = `${pos.toFixed(4)}|${ready}|${flat}|${focus}|${contrast}`;
      if (key === last) return; // ничего не изменилось, кадр не тратим
      last = key;
      const n = cards.length, step = 360 / slots * RAD;
      shown = cards.map((_, i) => {
        const offset = wrap(i - pos, n), { far, show } = ringPlace(offset, n);
        return { i, show, angle: offset * step, shade: far ** 1.2 * .74, gold: i === front && focus ? -1 : Math.max(0, 1 - Math.abs(offset) * 1.6) };
      }).filter(c => c.show > .01).sort((a, b) => Math.cos(a.angle) - Math.cos(b.angle));
      // настоящая кнопка передней картины едет вместе с ней
      const [x, y] = project(wrap(front - pos, n) * step, -.065 * w);
      card.style.transform = `translate(${(x - width / 2).toFixed(1)}px,${(y - .805 * w).toFixed(1)}px)`;
      if (!gl || gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(at.ring, radius, w, persp, eyeY);
      gl.uniform2f(at.size, width, height);
      gl.uniform1f(at.wide, w);
      const strip = (c, look) => { gl.uniform2f(at.turn, c.angle, span); gl.uniform4f(at.look, ...look); gl.drawArrays(gl.TRIANGLE_STRIP, 0, COLUMNS * 2 + 2); };
      gl.uniform1f(at.floor_, 1);
      if (!contrast) for (const c of shown) strip(c, [c.show, 0, 0, 0]);
      gl.uniform1f(at.floor_, 0);
      for (const c of shown) {
        if (flat && c.i === front) continue;
        gl.bindTexture(gl.TEXTURE_2D, photos[c.i] || null);
        strip(c, [c.show, c.shade, c.gold, photos[c.i] ? 1 : 0]);
      }
    },
    /** Какая картина под пальцем; -1, если мимо. */
    hit(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      for (const c of [...shown].reverse()) {
        const path = new Path2D(), edge = [-.5, -.25, 0, .25, .5].map(k => c.angle + k * span);
        for (const a of edge) path.lineTo(...project(a, -.69 * w));
        for (const a of edge.reverse()) path.lineTo(...project(a, .56 * w));
        if (probe.isPointInPath(path, clientX - box.left, clientY - box.top)) return c.i;
      }
      return -1;
    },
  };
  return view;
}
