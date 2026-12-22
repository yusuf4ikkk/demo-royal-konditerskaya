import { esc } from "./core.js";
import { $, transition } from "./dom.js";
import { icon } from "./icons.js";
import { store } from "./store.js";

export function renderGallery() {
  const { gallery } = store.data;
  $("#gallery").hidden = !gallery.length;
  $("#mosaic").innerHTML = gallery.map((g, i) => `<button type="button" class="dev" data-i="${i}" aria-label="Открыть фото: ${esc(g.caption || i + 1)}"><img src="${esc(g.photo)}" alt="" width="900" height="900" loading="lazy">${icon("zoom")}</button>`).join("");
  $("#reel").innerHTML = gallery.map(g => `<figure><img src="${esc(g.photo)}" alt="${esc(g.caption)}" loading="lazy"><figcaption>${esc(g.caption)}</figcaption></figure>`).join("");
}

export function initGallery() {
  const box = $("#box"), reel = $("#reel"), mosaic = $("#mosaic");
  const at = () => Math.round(reel.scrollLeft / reel.clientWidth);
  const go = (i, behavior = "smooth") => reel.children[Math.max(0, Math.min(reel.children.length - 1, i))]?.scrollIntoView({ behavior, inline: "center", block: "nearest" });
  const thumb = i => $("img", mosaic.children[i]), full = i => $("img", reel.children[i]);

  /** Миниатюра вырастает в большое фото и возвращается обратно на своё место. */
  async function morph(from, to, change) {
    from.style.viewTransitionName = "photo";
    await transition(async () => { from.style.viewTransitionName = ""; change(); await to().decode().catch(() => {}); to().style.viewTransitionName = "photo"; }, "photo");
    from.style.viewTransitionName = to().style.viewTransitionName = "";
  }
  const open = i => {
    // Ленивая загрузка соседнего фото меняет вёрстку и сбивает плавное листание, поэтому грузим все сразу
    reel.querySelectorAll("img").forEach(im => { im.loading = "eager"; });
    return morph(thumb(i), () => full(i), () => { box.showModal(); go(i, "instant"); });
  };
  const close = () => {
    const i = at();
    morph(full(i), () => thumb(i), () => { box.close(); mosaic.children[i].focus({ preventScroll: true }); });
  };

  mosaic.addEventListener("click", e => { const b = e.target.closest("button"); if (b) open(Number(b.dataset.i)); });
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
