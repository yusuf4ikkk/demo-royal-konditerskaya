import { GROUPS, cartLines, cartTotal, esc, resolveCart, som } from "./core.js";
import { choice } from "./builder.js";
import { $, $$, isCalm, remember, recall } from "./dom.js";
import { icon } from "./icons.js";
import { showHeader } from "./nav.js";
import { send } from "./order.js";
import { store } from "./store.js";

const MAX = 20;
// Храним только состав: названия и цены каждый раз берём свежие
let items = recall("cart", []);
if (!Array.isArray(items)) items = [];

const rows = () => resolveCart(items, store.data);
const same = (a, b) => JSON.stringify({ ...a, qty: 0 }) === JSON.stringify({ ...b, qty: 0 });

export function toast(text, action) {
  const el = $("#toast");
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  $("button", el)?.addEventListener("click", () => { el.classList.remove("on"); action.run(); });
  el.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("on"), 4200);
}

function add(item, picture) {
  const old = items.find(i => same(i, item));
  if (!old && items.length >= MAX) return toast("В корзине уже 20 разных тортов, напишите нам в WhatsApp");
  if (old) old.qty = Math.min(MAX, old.qty + 1); else items.push(item);
  changed();
  showHeader();
  fly(picture);
  toast("Торт в корзине", { label: "Открыть", run: openCart });
}

/** Торт «улетает» с карточки в корзину. */
function fly(img) {
  const to = $("#cartOpen");
  if (!img || isCalm() || !img.animate) return;
  const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(), bar = $(".site"), ghost = img.cloneNode();
  ghost.removeAttribute("id");
  ghost.className = "flying";
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, translate: "none" });
  document.body.append(ghost);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = bar.offsetTop + bar.offsetHeight / 2 - a.top - a.height / 2;
  ghost.animate([
    { transform: "none", opacity: 1, borderRadius: "0" },
    { transform: `translate(${x * .5}px,${y * .5 - 60}px) scale(.45)`, opacity: 1, borderRadius: "50%", offset: .55 },
    { transform: `translate(${x}px,${y}px) scale(.05)`, opacity: .3, borderRadius: "50%" },
  ], { duration: 850, easing: "cubic-bezier(.5,0,.3,1)" }).finished.finally(() => {
    ghost.remove();
    to.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], { duration: 420, easing: "ease-out" });
  });
}

function changed() {
  remember("cart", items);
  renderCart();
}

export function renderCart() {
  if (!store.data) return;
  const list = rows(), count = list.reduce((n, r) => n + r.qty, 0);
  $("#cartCount").textContent = count || "";
  $("#cartOpen").setAttribute("aria-label", count ? `Корзина, тортов: ${count}` : "Корзина пуста");
  $("#cartBody").hidden = !count;
  $("#cartEmpty").hidden = count > 0;
  $("#cartTotal").textContent = som(cartTotal(list));
  $("#cartList").innerHTML = list.map(r => `<li><img src="${esc(r.photo)}" alt="" width="84" height="105"><div><h3>${esc(r.name)}</h3><p>${esc(r.about)}</p>
    <div class="qty"><button type="button" data-at="${r.at}" data-d="-1" aria-label="Меньше: ${esc(r.name)}">${r.qty > 1 ? "−" : "×"}</button><b class="num" aria-live="polite">${r.qty}</b><button type="button" data-at="${r.at}" data-d="1" aria-label="Больше: ${esc(r.name)}"${r.qty >= MAX ? " disabled" : ""}>+</button><span class="num">${som(r.price * r.qty)} сом</span></div></div></li>`).join("");
  $$("[data-cart]").forEach(b => {
    const n = items.find(i => i.id === Number(b.dataset.cart))?.qty || 0;
    b.classList.toggle("added", n > 0);
    b.setAttribute("aria-pressed", n > 0);
  });
}

export function openCart() {
  $("#cart").showModal();
}

export function initCart() {
  const box = $("#cart");
  $("#cartOpen").addEventListener("click", openCart);
  box.addEventListener("click", e => {
    if (e.target === box || e.target.closest("[data-close]")) return box.close();
    const b = e.target.closest("[data-d]");
    if (!b) return;
    const at = Number(b.dataset.at), d = Number(b.dataset.d);
    items[at].qty += d;
    if (items[at].qty < 1) items.splice(at, 1);
    changed();
    // Список перерисован: возвращаем фокус на ту же кнопку, чтобы не терять место с клавиатуры
    ($(`[data-at="${at}"][data-d="${d}"]`, box) || $("[data-close]", box)).focus();
  });
  $("#cards").addEventListener("click", e => {
    const b = e.target.closest("[data-cart]");
    if (b) add({ id: Number(b.dataset.cart), qty: 1 }, $("img", b.parentNode));
  });
  $("#toCart").addEventListener("click", () => {
    const c = choice();
    add({ options: Object.keys(GROUPS).map(g => c[g].id), text: $("#b-text").value.trim(), qty: 1 }, $("#cake img.on"));
  });
  $("#cform").addEventListener("submit", async e => {
    e.preventDefault();
    const list = rows();
    if (!list.length) return;
    const saved = await send(e.target, {
      cake: list.map(r => `${r.name}${r.qty > 1 ? ` ×${r.qty}` : ""}`).join(", "),
      items: list.map(r => ({ ...items[r.at] })),
    }, [...cartLines(list), `Итого на сайте: ${som(cartTotal(list))} сом`]);
    // Очищаем только то, что точно сохранено в админке; иначе клиент мог и не отправить сообщение
    if (saved) { items = []; remember("cart", items); $("#cartCount").textContent = ""; $("#cartList").innerHTML = ""; $("#cartTotal").textContent = "0"; }
  });
  box.addEventListener("close", () => { $("#cform .status").textContent = ""; renderCart(); });
}
