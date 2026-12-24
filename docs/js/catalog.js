import { CATEGORIES, esc, som } from "./core.js";
import { $, $$, transition } from "./dom.js";
import { icon } from "./icons.js";
import { watch } from "./motion.js";
import { openViewer } from "./viewer.js";
import { store, wa } from "./store.js";

const FIRST = 8;
let category = "all", cards = new Map(), shown = [];

/** Весь каталог показываем на странице /torty, на главной только первые торты. */
const isFull = () => document.body.dataset.page === "torty";
const fromHash = () => Object.hasOwn(CATEGORIES, location.hash.slice(1)) ? location.hash.slice(1) : "all";

const orderText = c => `Здравствуйте! Хочу заказать: ${c.name} (${c.weight}, ${som(c.price)} сом).`;

function card(c, i) {
  const el = document.createElement("article");
  el.className = "item";
  el.style.setProperty("--n", i % 4);
  el.style.setProperty("--vt", `cake-${c.id}`);
  el.innerHTML = `<div class="ph dev drift"><button type="button" class="look" data-look="${c.id}" aria-label="Рассмотреть фото: ${esc(c.name)}"></button><img src="${esc(c.photo)}" alt="${esc(`${c.name}: ${c.filling}`)}" width="900" height="1125" loading="lazy">${c.sample ? "<small class=\"sample\">пример</small>" : ""}<button type="button" class="put" data-cart="${c.id}" aria-label="В корзину: ${esc(c.name)}">${icon("bag")}</button></div>
    <h3>${esc(c.name)}</h3><p class="fill">${esc(c.filling)}</p>
    ${c.composition ? `<details class="mix"><summary>Состав${icon("down", "chev")}</summary><p>${esc(c.composition)}</p></details>` : ""}
    <span class="hr"></span><div class="row"><b class="num">${som(c.price)} сом</b><span>${esc(c.weight)}${c.status === "stock" ? ", в наличии" : ""}</span></div>
    <a class="btn full" href="${esc(wa(orderText(c)))}" target="_blank" rel="noopener">Заказать</a>`;
  return el;
}

const SORT = { cheap: (a, b) => a.price - b.price, dear: (a, b) => b.price - a.price };

function show() {
  const list = store.data.cakes.filter(c => category === "all" || c.category === category);
  const by = SORT[$("#sort").value];
  if (by) list.sort(by);
  const cut = !isFull() && category === "all" && list.length > FIRST;
  const none = Object.assign(document.createElement("p"), { className: "none", textContent: "В этой категории пока пусто. Напишите нам в WhatsApp, подскажем." });
  // Карточки не пересоздаются: фото не мигают, а при смене фильтра плавно едут на новое место
  shown = cut ? list.slice(0, FIRST) : list;
  $("#cards").replaceChildren(...(list.length ? shown.map(c => cards.get(c.id)) : [none]));
  const more = $("#more");
  if (more) more.hidden = !cut;
  watch($("#cards"));
}

export function renderCatalog() {
  if (!$("#cards")) return;
  cards = new Map(store.data.cakes.map((c, i) => [c.id, card(c, i)]));
  $("#filters").innerHTML = Object.entries(CATEGORIES).map(([k, [name, ic]]) => `<button type="button" data-cat="${k}" aria-pressed="${k === category}">${icon(ic)}${name}</button>`).join("");
  show();
}

export function renderSpecial() {
  const { week, promo, cakes } = store.data, w = week && cakes.find(c => c.id === week.cake), box = $("#special");
  if (!box) return;
  box.innerHTML = (promo ? `<div class="promo">${icon("gift")}<div><b>${esc(promo.title)}</b>${esc(promo.text)}</div></div>` : "")
    + (w ? `<div class="week"><div class="dev drift"><img src="${esc(week.photo || w.photo)}" alt="${esc(w.name)}" width="1200" height="1200" loading="lazy">${week.sample || !week.photo && w.sample ? "<small class=\"sample\">пример</small>" : ""}</div><div>
    <p class="kind">Торт недели</p><h2>${esc(w.name)}</h2><p>${esc(week.text || w.filling)}</p><p class="num">${som(w.price)} сом за ${esc(w.weight)}</p>
    <a class="btn ghost" href="${esc(wa(orderText(w)))}" target="_blank" rel="noopener">${icon("chat")}Заказать в WhatsApp</a></div></div>` : "");
  box.hidden = !box.innerHTML;
}

/** Выбирает категорию: по кнопке, а на странице каталога ещё и по адресу /torty#wedding. */
function pick(name) {
  if (name === category) return;
  category = name;
  const row = $("#filters"), b = $(`[data-cat="${name}"]`, row);
  $$("button", row).forEach(x => x.setAttribute("aria-pressed", x === b));
  row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  transition(show, "filter");
}

export function initCatalog() {
  if (!$("#cards")) return;
  if (isFull()) {
    category = fromHash();
    addEventListener("hashchange", () => pick(fromHash()));
  }
  $("#filters").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (isFull()) history.replaceState(null, "", b.dataset.cat === "all" ? location.pathname : `#${b.dataset.cat}`);
    pick(b.dataset.cat);
  });
  $("#sort").addEventListener("change", () => transition(show, "filter"));
  $("#cards").addEventListener("click", e => {
    const b = e.target.closest("[data-look]");
    if (!b) return;
    const photo = i => $("img", cards.get(shown[i].id));
    openViewer(shown.map(c => ({ photo: c.photo, caption: `${c.name}, ${som(c.price)} сом${c.sample ? " (фото для примера)" : ""}` })),
      shown.findIndex(c => c.id === Number(b.dataset.look)), { thumb: photo, focus: i => $(".look", cards.get(shown[i].id)) });
  });
}
