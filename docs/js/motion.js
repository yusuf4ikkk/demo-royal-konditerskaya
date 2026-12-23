import { som } from "./core.js";
import { $, isCalm } from "./dom.js";

/* ---------- Появление при прокрутке ---------- */
const eye = new IntersectionObserver(entries => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    eye.unobserve(target);
    const img = target.matches(".dev") && $("img", target), on = () => target.classList.add("on");
    if (img && !img.complete) ["load", "error"].forEach(e => img.addEventListener(e, on, { once: true }));
    else on();
  }
}, { threshold: .12, rootMargin: "0px 0px -6% 0px" });

// Фото, которые сейчас на экране: только их двигаем вслед за прокруткой
const drifting = new Set();
const driftEye = new IntersectionObserver(es => es.forEach(e => drifting[e.isIntersecting ? "add" : "delete"](e.target)), { rootMargin: "10% 0px" });
function drift(vh) {
  const moves = [...drifting].map(box => [box, box.getBoundingClientRect()]); // сначала все чтения, потом записи
  for (const [box, r] of moves) $("img", box).style.translate = `0 ${(((r.top + r.height / 2) / vh - .5) * -11).toFixed(2)}%`;
}

export function watch(root = document) {
  root.querySelectorAll(".hr,.dev,.ic").forEach(x => x.classList.contains("on") || eye.observe(x));
  root.querySelectorAll(".drift").forEach(x => driftEye.observe(x));
}

/* ---------- Движение, привязанное к прокрутке ---------- */
export function followScroll() {
  const hero = $(".hero"), heroImg = $(".hero img"), road = $(".road");
  let queued = false;
  const frame = () => {
    queued = false;
    const y = scrollY, vh = innerHeight;
    if (isCalm()) return;
    if (y < hero.offsetHeight) heroImg.style.translate = `0 ${(y * .12).toFixed(1)}px`;
    drift(vh);
    const r = road.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) {
      const p = 1 - r.top / vh;
      road.style.setProperty("--x", `${(p * (r.width + 120) - 120).toFixed(1)}px`);
      road.style.setProperty("--turn", `${(p * r.width / 14 * 57.3).toFixed(0)}deg`);
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  frame();
}

/* ---------- Ответ на действие ---------- */
/** Число плавно доезжает до нового значения. */
export function counter(el) {
  let value = 0, raf;
  return to => {
    cancelAnimationFrame(raf);
    const from = value, start = performance.now(), instant = isCalm() || !from;
    value = to;
    const step = now => {
      const k = instant ? 1 : Math.min(1, Math.max(0, (now - start) / 600));
      el.textContent = som(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    step(start);
  };
}

/** Щепотка золотой крошки, когда на торт ставят новый декор. */
export function sprinkle(box) {
  if (isCalm() || !box.animate) return;
  const bits = document.createDocumentFragment();
  for (let i = 0; i < 18; i++) {
    const b = document.createElement("i"), a = Math.PI * (1 + Math.random()), far = 60 + Math.random() * 90;
    b.className = "crumb";
    bits.append(b);
    b.style.left = `${32 + Math.random() * 36}%`;
    const x = Math.cos(a) * far, y = Math.sin(a) * far * .7;
    queueMicrotask(() => b.animate([
      { transform: "none", opacity: 0 },
      { transform: `translate(${x * .7}px,${y}px)`, opacity: 1, offset: .35 },
      { transform: `translate(${x}px,${y + 90}px)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 700, easing: "cubic-bezier(.2,.7,.4,1)" }).finished.finally(() => b.remove()));
  }
  box.append(bits);
}
