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
  root.querySelectorAll(".hr,.dev").forEach(x => x.classList.contains("on") || eye.observe(x));
  root.querySelectorAll(".drift").forEach(x => driftEye.observe(x));
}

/* ---------- Движение, привязанное к прокрутке ---------- */
export function followScroll() {
  const road = $(".road");
  let queued = false;
  const frame = () => {
    queued = false;
    const vh = innerHeight;
    if (isCalm()) return;
    drift(vh);
    if (!road) return;
    const r = road.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) {
      const p = 1 - r.top / vh;
      road.style.setProperty("--x", `${(p * (r.width + 120) - 120).toFixed(1)}px`);
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  frame();
}
