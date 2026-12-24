import { createCarousel } from "./carousel.js";
import { allPhotos, esc, photoGrid, placeStyle } from "./core.js";
import { $, $$ } from "./dom.js";
import { icon } from "./icons.js";
import { store } from "./store.js";
import { openViewer } from "./viewer.js";

const STRIPS = 9; // из скольких полос собрана изогнутая картина
let carousel;

/** Карусель на главной. */
export function renderGallery() {
  if (!carousel) return;
  const { gallery } = store.data;
  $("#gallery").hidden = !gallery.length;
  const strips = '<i class="strip"><b></b></i>'.repeat(STRIPS);
  $("#ring").innerHTML = gallery.map((g, i) => `<button type="button" class="cake-card" aria-label="Открыть фото: ${esc(g.caption || i + 1)}">${strips}<span class="face"><img src="${esc(g.photo)}" alt="" loading="lazy" draggable="false">${icon("zoom")}</span></button><i class="cast"></i>`).join("");
  $$(".cake-card").forEach((card, i) => card.style.setProperty("--photo", `url(${JSON.stringify(new URL(gallery[i].photo, document.baseURI).href)})`));
  carousel.refresh();
}

function caption(i) {
  const el = $("#ringCaption"), text = store.data.gallery[i]?.caption || "";
  el.textContent = text;
  el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
}

/** Страница /galereya: все настоящие фото сеткой. */
export function renderPhotos() {
  const box = $("#photos");
  if (!box) return;
  const list = allPhotos(store.data), grid = photoGrid(list.length);
  box.innerHTML = list.map((p, i) => `<li style="${placeStyle(grid[i])}"><button type="button" data-at="${i}" aria-label="Открыть фото: ${esc(p.caption || i + 1)}"><img src="${esc(p.photo)}" alt="" width="720" height="900"${i < 4 ? "" : " loading=\"lazy\""}></button><p>${esc(p.caption)}</p></li>`).join("");
}

export function initGallery() {
  if ($("#carousel")) {
    const open = i => openViewer(store.data.gallery, i, { thumb: k => $("img", carousel.card(k)), focus: k => carousel.card(k), show: k => carousel.show(k) });
    carousel = createCarousel($("#carousel"), { onOpen: open, onFront: caption });
  }
  $("#photos")?.addEventListener("click", e => {
    const b = e.target.closest("[data-at]"), buttons = $$("#photos button");
    if (b) openViewer(allPhotos(store.data), Number(b.dataset.at), { thumb: i => $("img", buttons[i]), focus: i => buttons[i] });
  });
}
