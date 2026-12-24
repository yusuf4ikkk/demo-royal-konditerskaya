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
    else if (travel > 14 && $("#vision").hidden) { root.classList.add("head-off"); closeMenu(); }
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
  // На отдельных страницах этих разделов нет: там пункт меню уже отмечен в разметке
  const parts = links.map(a => a.getAttribute("href").startsWith("#") && $(a.hash)).filter(Boolean);
  parts.forEach(el => spy.observe(el));

  // Плавающая кнопка WhatsApp уступает место формам
  const busy = new Set();
  const fab = new IntersectionObserver(es => {
    es.forEach(e => busy[e.isIntersecting ? "add" : "delete"](e.target));
    $(".float").classList.toggle("off", busy.size > 0);
  }, { threshold: .15 });
  ["#oform", ".hero-act"].map(s => $(s)).filter(Boolean).forEach(el => fab.observe(el));
}
