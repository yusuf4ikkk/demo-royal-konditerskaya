import { wrap } from "./core.js";
import { $, isCalm } from "./dom.js";
import { createRing } from "./ring.js";

const SPIN = .16;      // карточек в секунду, пока карусель никто не трогает
const REST = 2600;     // пауза после касания, мс

/**
 * Круговая карусель: изогнутые картины стоят по кругу и смотрят наружу, как на карусели в парке.
 * Крутится сама, от свайпа, от прокрутки страницы, стрелками и кнопками.
 */
export function createCarousel(root, { onOpen, onFront }) {
  const ring = $(".ring", root), view = createRing(root, ring), playButton = $("[data-play]", root);
  let cards = [], pos = 0, speed = 0, target = null, front = -1;
  let visible = false, paused = isCalm(), hold = 0, drag = null, moved = false, raf = 0, last = 0, nudge = 0, scrollAt = scrollY;

  const measure = () => { view.measure(); place(); };

  function place() {
    const now = cards.length ? wrapIndex(Math.round(pos)) : -1;
    if (now !== front) {
      front = now;
      // С клавиатуры доступна только передняя карточка, остальные — фон
      cards.forEach((c, i) => { c.tabIndex = i === front ? 0 : -1; c.setAttribute("aria-hidden", i !== front); c.classList.toggle("front", i === front); });
      onFront(front);
    }
    view.draw(pos, front);
  }
  const wrapIndex = i => ((i % cards.length) + cards.length) % cards.length;

  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    if (now > last) view.adapt(now - last);
    last = now;
    if (target !== null) {
      // плавно докручиваем до выбранной карточки
      const left = target - pos;
      pos += left * (1 - Math.exp(-dt * 5.5));
      if (Math.abs(left) < .002) { pos = target; target = null; }
    } else if (!drag) {
      if (Math.abs(speed) > .02) {
        pos += speed * dt;
        speed *= Math.exp(-dt * 2.4);
        if (Math.abs(speed) < .35) { target = Math.round(pos + speed * .3); speed = 0; }
      } else if (!paused && now > hold) pos += SPIN * dt;
    }
    if (Math.abs(nudge) > .0005) {
      const part = nudge * (1 - Math.exp(-dt * 9));
      nudge -= part;
      if (!drag && target === null) pos += part;
    }
    place();
    raf = requestAnimationFrame(tick);
  }
  const run = () => {
    cancelAnimationFrame(raf);
    if (visible && !document.hidden) raf = requestAnimationFrame(t => { last = t; tick(t); });
  };
  const rest = () => { hold = performance.now() + REST; };

  function turnTo(value) {
    rest();
    speed = 0;
    if (isCalm()) { pos = value; target = null; place(); } else target = value;
  }
  const step = d => turnTo(Math.round(target ?? pos) + d);

  /* свайп и перетаскивание */
  root.addEventListener("pointerdown", e => {
    if (e.button || e.target.closest(".ring-nav")) return;
    drag = { id: e.pointerId, x: e.clientX, from: pos, t: e.timeStamp, v: 0 };
    moved = false; target = null; speed = 0;
  });
  addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, before = pos;
    if (!moved && Math.abs(dx) < 7) return;
    if (!moved) { moved = true; root.classList.add("dragging"); }
    pos = drag.from - dx / view.radius * view.slots / (2 * Math.PI);
    drag.v = .7 * drag.v + .3 * (pos - before) / Math.max(.008, (e.timeStamp - drag.t) / 1000);
    drag.t = e.timeStamp;
  });
  const drop = e => {
    if (drag?.id !== e.pointerId) return;
    if (moved) {
      speed = e.timeStamp - drag.t < 90 ? Math.max(-7, Math.min(7, drag.v)) : 0;
      if (Math.abs(speed) < .35) { speed = 0; target = Math.round(pos); }
    }
    // палец просто листал страницу мимо карусели: вращение не останавливаем
    if (moved) rest();
    drag = null;
    root.classList.remove("dragging");
  };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  root.addEventListener("dragstart", e => e.preventDefault());

  root.addEventListener("click", e => {
    const nav = e.target.closest("[data-step]"), inside = e.target.closest(".ring");
    if (nav) return step(Number(nav.dataset.step));
    if (!inside || moved) return;
    const i = e.detail ? view.hit(e.clientX, e.clientY) : front; // без координат: Enter или пробел
    if (i < 0) return;
    const away = wrap(i - pos, cards.length);
    if (i === front) onOpen(i); else turnTo(Math.round(pos + away));
  });
  root.addEventListener("keydown", e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); step(d); }
  });
  const showPlay = () => { playButton.setAttribute("aria-pressed", paused); playButton.setAttribute("aria-label", paused ? "Запустить вращение" : "Остановить вращение"); };
  playButton.addEventListener("click", () => { paused = !paused; hold = 0; showPlay(); });
  showPlay();

  // Прокрутка страницы слегка подкручивает карусель, поворот сглажен в tick()
  addEventListener("scroll", () => {
    const dy = scrollY - scrollAt;
    scrollAt = scrollY;
    if (visible && !drag && target === null && !paused && Math.abs(dy) < 200) nudge += dy * .0022;
  }, { passive: true });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(root);
  // Фото загружаются, только когда до галереи почти долистали
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ring.querySelectorAll("img").forEach(x => { x.loading = "eager"; }); near.disconnect(); } }, { rootMargin: "900px 0px" });
  near.observe(root);
  document.addEventListener("visibilitychange", run);
  new ResizeObserver(measure).observe(root);

  return {
    /** Новый набор карточек после загрузки данных. */
    refresh() { cards = [...ring.querySelectorAll(".cake-card")]; view.use(cards); front = -1; pos = cards.length ? wrapIndex(Math.round(pos)) : 0; target = null; measure(); },
    /** Мгновенно ставит карточку вперёд. */
    show(i) { pos = i; target = null; speed = 0; rest(); place(); },
    card: i => cards[i],
  };
}
