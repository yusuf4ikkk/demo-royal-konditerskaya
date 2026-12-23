import { $, $$ } from "./dom.js";

const root = document.documentElement;
export const showHeader = () => root.classList.remove("head-off");

/** Островок прячется, когда листают вниз, и возвращается, как только потянули вверх. */
function hideOnScroll(closeMenu) {
  let last = scrollY, travel = 0;
  addEventListener("scroll", () => {
    // Резиновая прокрутка iPhone выходит за края страницы: такие скачки не считаем
    const y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight)), dy = y - last;
    last = y;
    travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
    if (y < 90 || travel < -10) showHeader();
    else if (travel > 14) { root.classList.add("head-off"); closeMenu(); }
  }, { passive: true });
  $(".site").addEventListener("focusin", showHeader);
}

export function initNav() {
  const nav = $("#nav"), burger = $("#burger"), links = $$("a", nav);
  const toggle = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
  };
  burger.addEventListener("click", () => toggle(!nav.classList.contains("open")));
  nav.addEventListener("click", e => { if (e.target.closest("a")) toggle(false); });
  addEventListener("click", e => { if (nav.classList.contains("open") && !e.target.closest(".site")) toggle(false); });
  hideOnScroll(() => { if (nav.classList.contains("open")) toggle(false); });
  addEventListener("keydown", e => {
    if (e.key === "Escape" && nav.classList.contains("open")) { toggle(false); burger.focus(); }
  });

  // Подчёркиваем в меню раздел, который сейчас на экране
  const spy = new IntersectionObserver(es => es.forEach(e => {
    const a = links.find(l => l.hash === `#${e.target.id}`);
    if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  }), { rootMargin: "-45% 0px -54%" });
  links.forEach(a => spy.observe($(a.hash)));

  // Плавающая кнопка WhatsApp уступает место формам
  const busy = new Set();
  const fab = new IntersectionObserver(es => {
    es.forEach(e => busy[e.isIntersecting ? "add" : "delete"](e.target));
    $(".float").classList.toggle("off", busy.size > 0);
  }, { threshold: .15 });
  ["#oform", ".hero-act", "#finish"].forEach(s => fab.observe($(s)));

  // На телефоне цена и кнопка едут внизу экрана, пока выбирают торт, и уходят, когда дошли до оформления
  const zone = $("#bform"), end = $("#finish");
  let queued = false;
  const dock = () => {
    queued = false;
    root.classList.toggle("docked", zone.getBoundingClientRect().top < innerHeight * .6 && end.getBoundingClientRect().top > innerHeight * .85);
  };
  ["scroll", "resize"].forEach(t => addEventListener(t, () => { if (!queued) { queued = true; requestAnimationFrame(dock); } }, { passive: true }));
}
