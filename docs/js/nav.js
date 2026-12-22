import { $, $$ } from "./dom.js";

export function initNav() {
  const nav = $("#nav"), burger = $("#burger"), links = $$("a", nav);
  links.forEach((a, i) => a.style.setProperty("--i", i));
  const toggle = open => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    document.documentElement.style.overflowY = open ? "hidden" : "";
  };
  burger.addEventListener("click", () => toggle(!nav.classList.contains("open")));
  nav.addEventListener("click", e => { if (e.target.closest("a")) toggle(false); });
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
  ["#oform", ".hero-act", ".choices .pair"].forEach(s => fab.observe($(s)));
}
