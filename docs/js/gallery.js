import { createCarousel } from "./carousel.js";
import { esc } from "./core.js";
import { $, $$, transition } from "./dom.js";
import { icon } from "./icons.js";
import { store } from "./store.js";

const STRIPS = 9; // из скольких полос собрана изогнутая картина
let carousel;

export function renderGallery() {
  const { gallery } = store.data;
  $("#gallery").hidden = !gallery.length;
  const strips = '<i class="strip"><b></b></i>'.repeat(STRIPS);
  $("#ring").innerHTML = gallery.map((g, i) => `<button type="button" class="cake-card" aria-label="Открыть фото: ${esc(g.caption || i + 1)}">${strips}<span class="face"><img src="${esc(g.photo)}" alt="" loading="lazy" draggable="false"><i class="glint"></i>${icon("zoom", "on")}</span></button><i class="cast"></i>`).join("");
  $$(".cake-card").forEach((card, i) => card.style.setProperty("--photo", `url(${JSON.stringify(new URL(gallery[i].photo, document.baseURI).href)})`));
  $("#reel").innerHTML = gallery.map(g => `<figure><img src="${esc(g.photo)}" alt="${esc(g.caption)}" loading="lazy"><figcaption>${esc(g.caption)}</figcaption></figure>`).join("");
  carousel.refresh();
}

function caption(i) {
  const el = $("#ringCaption"), text = store.data.gallery[i]?.caption || "";
  el.textContent = text;
  el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
}

export function initGallery() {
  const box = $("#box"), reel = $("#reel");
  const at = () => Math.round(reel.scrollLeft / reel.clientWidth);
  const go = (i, behavior = "smooth") => reel.children[Math.max(0, Math.min(reel.children.length - 1, i))]?.scrollIntoView({ behavior, inline: "center", block: "nearest" });
  const thumb = i => $("img", carousel.card(i)), full = i => $("img", reel.children[i]);

  /** Картина распрямляется, вырастает в большое фото и возвращается обратно на своё место. */
  async function morph(from, to, change) {
    const flat = (el, on) => { el.style.viewTransitionName = on ? "photo" : ""; el.closest(".cake-card")?.classList.toggle("flat", on); };
    flat(from, true);
    await transition(async () => { flat(from, false); change(); await to().decode().catch(() => {}); flat(to(), true); }, "photo");
    flat(from, false);
    flat(to(), false);
  }
  const open = i => {
    // Ленивая загрузка соседнего фото меняет вёрстку и сбивает плавное листание, поэтому грузим все сразу
    reel.querySelectorAll("img").forEach(im => { im.loading = "eager"; });
    carousel.show(i);
    return morph(thumb(i), () => full(i), () => { box.showModal(); go(i, "instant"); });
  };
  const close = () => {
    const i = at();
    carousel.show(i);
    morph(full(i), () => thumb(i), () => { box.close(); carousel.card(i).focus({ preventScroll: true }); });
  };
  carousel = createCarousel($("#carousel"), { onOpen: open, onFront: caption });

  box.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b?.dataset.go) go(at() + Number(b.dataset.go));
    else if (b || !e.target.closest("img")) close();
  });
  box.addEventListener("cancel", e => { e.preventDefault(); close(); });
  box.addEventListener("keydown", e => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); go(at() + step); }
  });
}
