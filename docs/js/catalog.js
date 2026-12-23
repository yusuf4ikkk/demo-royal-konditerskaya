import { CATEGORIES, esc, som } from "./core.js";
import { $, $$, transition } from "./dom.js";
import { icon } from "./icons.js";
import { watch } from "./motion.js";
import { store, wa } from "./store.js";

const FIRST = 8;
let category = "all", expanded = false, cards = new Map();

const orderText = c => `Здравствуйте! Хочу заказать: ${c.name} (${c.weight}, ${som(c.price)} сом).`;

function card(c, i) {
  const el = document.createElement("article");
  el.className = "item";
  el.style.setProperty("--n", i % 4);
  el.style.setProperty("--vt", `cake-${c.id}`);
  el.innerHTML = `<div class="ph dev drift"><img src="${esc(c.photo)}" alt="${esc(`${c.name}: ${c.filling}`)}" width="900" height="1125" loading="lazy">${c.sample ? "<small class=\"sample\">пример</small>" : ""}<button type="button" class="put" data-cart="${c.id}" aria-label="В корзину: ${esc(c.name)}">${icon("bag")}</button></div>
    <h3>${esc(c.name)}</h3><p class="fill">${esc(c.filling)}</p>
    ${c.composition ? `<details class="mix"><summary>Состав${icon("down", "chev")}</summary><p>${esc(c.composition)}</p></details>` : ""}
    <span class="hr"></span><div class="row"><b class="num">${som(c.price)} сом</b><span>${esc(c.weight)}${c.status === "stock" ? ", в наличии" : ""}</span></div>
    <div class="two"><a class="btn full" href="${esc(wa(orderText(c)))}" target="_blank" rel="noopener">Заказать</a>${c.builder ? `<button class="btn thin" data-build="${esc(c.builder)}">В конструктор</button>` : ""}</div>`;
  return el;
}

const SORT = { cheap: (a, b) => a.price - b.price, dear: (a, b) => b.price - a.price };

function show() {
  const list = store.data.cakes.filter(c => category === "all" || c.category === category);
  const by = SORT[$("#sort").value];
  if (by) list.sort(by);
  const cut = category === "all" && !expanded && list.length > FIRST;
  const none = Object.assign(document.createElement("p"), { className: "none", textContent: "В этой категории пока пусто. Соберите торт в конструкторе или напишите нам в WhatsApp." });
  // Карточки не пересоздаются: фото не мигают, а при смене фильтра плавно едут на новое место
  $("#cards").replaceChildren(...(list.length ? (cut ? list.slice(0, FIRST) : list).map(c => cards.get(c.id)) : [none]));
  $("#more").hidden = !cut;
  watch($("#cards"));
}

export function renderCatalog() {
  cards = new Map(store.data.cakes.map((c, i) => [c.id, card(c, i)]));
  $("#filters").innerHTML = Object.entries(CATEGORIES).map(([k, [name, ic]]) => `<button type="button" data-cat="${k}" aria-pressed="${k === category}">${icon(ic)}${name}</button>`).join("");
  show();
}

export function renderSpecial() {
  const { week, promo, cakes } = store.data, w = week && cakes.find(c => c.id === week.cake), box = $("#special");
  box.innerHTML = (promo ? `<div class="promo">${icon("gift")}<div><b>${esc(promo.title)}</b>${esc(promo.text)}</div></div>` : "")
    + (w ? `<div class="week"><div class="dev drift"><img src="${esc(week.photo || w.photo)}" alt="${esc(w.name)}" width="1200" height="1200" loading="lazy">${week.sample || !week.photo && w.sample ? "<small class=\"sample\">пример</small>" : ""}</div><div>
    <p class="kind">Торт недели</p><h2>${esc(w.name)}</h2><p>${esc(week.text || w.filling)}</p><p class="num">${som(w.price)} сом за ${esc(w.weight)}</p>
    <a class="btn ghost" href="${esc(wa(orderText(w)))}" target="_blank" rel="noopener">${icon("chat")}Заказать в WhatsApp</a></div></div>` : "");
  box.hidden = !box.innerHTML;
}

export function initCatalog(onBuild) {
  $("#filters").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.dataset.cat === category) return;
    category = b.dataset.cat;
    $$("#filters button").forEach(x => x.setAttribute("aria-pressed", x === b));
    const row = $("#filters");
    row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    transition(show, "filter");
  });
  // Ссылки из подвала открывают каталог сразу на нужной категории
  $$("[data-pick]").forEach(a => a.addEventListener("click", () => $(`#filters [data-cat="${a.dataset.pick}"]`)?.click()));
  $("#sort").addEventListener("change", () => transition(show, "filter"));
  $("#more").addEventListener("click", () => {
    expanded = true;
    show();
    $("#cards").children[FIRST]?.querySelector("a")?.focus({ preventScroll: true });
  });
  $("#cards").addEventListener("click", e => {
    const b = e.target.closest("[data-build]");
    if (b) onBuild(b.dataset.build);
  });
}
