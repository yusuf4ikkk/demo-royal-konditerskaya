// Просмотр фото на весь экран: свайп, стрелки, Esc. Общий для карусели, каталога и галереи.
import { esc } from "./core.js";
import { $, transition } from "./dom.js";

let source = null; // откуда открыли: где лежат маленькие фото и куда вернуть фокус

const reel = () => $("#reel"), full = i => $("img", reel().children[i]);
const at = () => Math.round(reel().scrollLeft / reel().clientWidth);
const go = (i, behavior = "smooth") => reel().children[Math.max(0, Math.min(reel().children.length - 1, i))]?.scrollIntoView({ behavior, inline: "center", block: "nearest" });

/** Фото вырастает со своего места на странице и возвращается обратно. */
async function morph(from, to, change) {
  const flat = (el, on) => { el.style.viewTransitionName = on ? "photo" : ""; el.closest(".cake-card")?.classList.toggle("flat", on); };
  flat(from, true);
  await transition(async () => { flat(from, false); change(); await to().decode().catch(() => {}); flat(to(), true); }, "photo");
  flat(from, false);
  flat(to(), false);
}

/** list: [{photo, caption}]; thumb(i) и focus(i): маленькое фото и кнопка на странице; show(i): поставить её на вид. */
export function openViewer(list, i, { thumb, focus, show }) {
  source = { thumb, focus, show };
  // Соседние фото грузим сразу: иначе их загрузка меняет вёрстку и сбивает плавное листание
  reel().innerHTML = list.map(p => `<figure><img src="${esc(p.photo)}" alt="${esc(p.caption)}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join("");
  show?.(i);
  return morph(thumb(i), () => full(i), () => { $("#box").showModal(); go(i, "instant"); });
}

function close() {
  const i = at(), { thumb, focus, show } = source;
  show?.(i);
  return morph(full(i), () => thumb(i), () => { $("#box").close(); focus(i).focus({ preventScroll: Boolean(show) }); });
}

export function initViewer() {
  const box = $("#box");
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
