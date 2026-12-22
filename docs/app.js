"use strict";
const $ = s => document.querySelector(s);
const API = window.ROYAL_API;                       // null: сервер не подключён
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const som = n => Number(n).toLocaleString("ru-RU").replace(/\s/g, "\u00a0");
const CATS = { all: "Все", custom: "Торты на заказ", wedding: "Свадебные", birthday: "На день рождения", classic: "Классика", mini: "Мини-десерты" };
const GROUPS = { size: "Размер", filling: "Начинка", cream: "Крем", decor: "Декор" };
const SLICE = { honey: "medovik", chocolate: "choc", napoleon: "napoleon", fruit: "fruit", pistachio: "pist" };
const INK = { cheese: "#4a1218", ganache: "#d9c08a", velvet: "#e6d2a4", pistachio: "#4a2413" };
let D, raw = "", cat = "all", all = false, pick = {}, shown = 0;

/* ---------- WhatsApp ---------- */
const waLink = text => `https://wa.me/${D?.contacts.whatsapp || ""}?text=${encodeURIComponent(text)}`;
const wireWa = () => document.querySelectorAll("[data-wa]").forEach(a => a.href = waLink(a.dataset.wa));

/* ---------- Витрина ---------- */
const cakeText = c => `Здравствуйте! Хочу заказать торт «${c.name}» (${c.weight}, ${som(c.price)} сом).`;
const toBuilder = c => c.builder ? `<button class="btn thin" data-build="${esc(c.builder)}">В конструктор</button>` : "";

function drawCards() {
  const list = D.cakes.filter(c => cat === "all" || c.category === cat);
  const cut = !all && cat === "all" && list.length > 6;
  $("#cards").innerHTML = (cut ? list.slice(0, 6) : list).map(c => `<article class="item">
    <div class="ph dev"><img src="${esc(c.photo)}" alt="${esc(`${c.name}: ${c.filling}`)}" width="900" height="1125" loading="lazy"></div>
    <h3>${esc(c.name)}</h3><p class="fill">${esc(c.filling)}</p>
    <span class="hr"></span><div class="row"><b class="num">${som(c.price)} сом</b><span>${esc(c.weight)}${c.status === "stock" ? ", в наличии" : ""}</span></div>
    <div class="two"><a class="btn full" href="${esc(waLink(cakeText(c)))}" target="_blank" rel="noopener">Заказать в WhatsApp</a>${toBuilder(c)}</div></article>`).join("")
    || '<p class="none">В этой категории пока пусто. Соберите торт в конструкторе или напишите нам в WhatsApp.</p>';
  $("#more").hidden = !cut;
  if (typeof eye !== "undefined") watch($("#cards"));
}
function drawFilters() {
  $("#filters").innerHTML = Object.entries(CATS).map(([k, v]) => `<button data-cat="${k}" aria-pressed="${k === cat}">${v}</button>`).join("");
}
function drawSpecial() {
  const w = D.week && D.cakes.find(c => c.id === D.week.cake), box = $("#special");
  box.innerHTML = (D.promo ? `<div class="promo"><b>${esc(D.promo.title)}</b>${esc(D.promo.text)}</div>` : "") + (w ? `<div class="week"><div class="dev"><img src="${esc(w.photo)}" alt="${esc(w.name)}" width="900" height="1125" loading="lazy"></div><div>
    <p class="kind">Торт недели</p><h2>${esc(w.name)}</h2><p>${esc(D.week.text || w.filling)}</p><span class="rule"><i></i></span><p class="num">${som(w.price)} сом за ${esc(w.weight)}</p>
    <a class="btn ghost" href="${esc(waLink(cakeText(w)))}" target="_blank" rel="noopener">Заказать в WhatsApp</a></div></div>` : "");
  box.hidden = !box.innerHTML;
}
function drawGallery() {
  $("#gallery").hidden = !D.gallery.length;
  $("#mosaic").innerHTML = D.gallery.map((g, i) => `<button class="dev" data-i="${i}" aria-label="Открыть фото: ${esc(g.caption || i + 1)}"><img src="${esc(g.photo)}" alt="${esc(g.caption)}" width="900" height="900" loading="lazy"></button>`).join("");
  $("#reel").innerHTML = D.gallery.map(g => `<figure><img src="${esc(g.photo)}" alt="${esc(g.caption)}" loading="lazy"><figcaption>${esc(g.caption)}</figcaption></figure>`).join("");
}
function drawAbout() {
  const a = D.about;
  $("#story").innerHTML = a.text.split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
  if (a.kitchenPhoto) $("#kitchen").src = a.kitchenPhoto;
  $("#baker")?.remove();
  if (a.bakerPhoto) $("#people").insertAdjacentHTML("afterbegin", `<figure id="baker" class="dev"><img src="${esc(a.bakerPhoto)}" alt="${esc(a.baker || "Кондитер")}" loading="lazy">${a.baker ? `<figcaption>${esc(a.baker)}</figcaption>` : ""}</figure>`);
}
function drawReviews() {
  $("#rev").innerHTML = D.reviews.length ? `<div class="revs">${D.reviews.map(r => `<figure class="rv">${r.cake ? `<div class="dev"><img src="${esc(r.cake)}" alt="Торт клиента" loading="lazy"></div>` : ""}<blockquote>${esc(r.text)}</blockquote><figcaption>${r.client ? `<img src="${esc(r.client)}" alt="" loading="lazy">` : ""}${esc(r.name)}</figcaption></figure>`).join("")}</div>`
    : `<div class="ask"><p>Мы только открываем эту страницу. Если вы уже пробовали наш торт, расскажите о нём и пришлите фото.</p><a class="btn" data-wa="Здравствуйте! Хочу оставить отзыв о торте." target="_blank" rel="noopener">Оставить отзыв в WhatsApp</a></div>`;
}
function drawContacts() {
  const c = D.contacts;
  $("#delivery").textContent = c.delivery;
  $("#cinfo").innerHTML = [["Адрес", esc(c.address)], ["Телефон", c.phone && `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}">${esc(c.phone)}</a>`], ["Часы работы", esc(c.hours)]]
    .filter(r => r[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div><span class="hr"></span>`).join("");
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(c.map)}&z=14&hl=ru&output=embed`, m = $("#map");
  if (m.dataset.src !== src) { m.dataset.src = src; m.innerHTML = `<iframe title="Карта: ${esc(c.address)}" loading="lazy" src="${esc(src)}"></iframe>`; }
  $("#demo").hidden = !D.demo;
}

/* ---------- Конструктор ---------- */
const chosen = g => D.options.find(o => o.group === g && o.id === pick[g]);
function drawBuilder() {
  $("#groups").innerHTML = Object.entries(GROUPS).map(([g, label]) => {
    const list = D.options.filter(o => o.group === g);
    if (!list.some(o => o.id === pick[g])) pick[g] = (g === "size" ? list[1] : null)?.id ?? list[0]?.id;
    const note = o => g === "size" ? `примерно ${o.kg * 6}–${o.kg * 8} порций` : g === "decor" ? (o.price ? `+${som(o.price)} сом` : "включено") : `${som(o.price)} сом за кг`;
    return `<fieldset><legend>${label}</legend><div class="opt">${list.map(o => `<label><input type="radio" id="opt-${o.id}" name="${g}" value="${o.id}"${o.id === pick[g] ? " checked" : ""}>${esc(o.name)}<small>${note(o)}</small></label>`).join("")}</div></fieldset>`;
  }).join("");
  $("#builder").hidden = Object.keys(GROUPS).some(g => !chosen(g));
  if (!$("#builder").hidden) update();
}
function price() {
  const [s, f, c, d] = Object.keys(GROUPS).map(chosen);
  return Math.trunc(s.kg * (f.price + c.price) + d.price + s.price);
}
let anim;
function countTo(n) {
  cancelAnimationFrame(anim);
  const from = shown, t0 = performance.now(), still = matchMedia("(prefers-reduced-motion:reduce)").matches || !from;
  shown = n;
  const step = t => { const k = still ? 1 : Math.min(1, (t - t0) / 500), e = 1 - (1 - k) ** 3; $("#total").textContent = som(Math.round(from + (n - from) * e)); if (k < 1) anim = requestAnimationFrame(step); };
  step(t0);
}
const KNOWN = { cream: ["cheese", "ganache", "velvet", "pistachio"], decor: ["minimal", "berries", "roses", "crown"] };
let wanted = "";
function update() {
  const s = chosen("size"), f = chosen("filling"), c = chosen("cream"), d = chosen("decor");
  const key = (o, g) => KNOWN[g].includes(o.key) ? o.key : KNOWN[g][0];
  const src = `img/conf-${key(c, "cream")}-${key(d, "decor")}.webp`;
  if (src !== wanted) {
    wanted = src;
    const [on, off] = $("#cakeA").classList.contains("on") ? [$("#cakeA"), $("#cakeB")] : [$("#cakeB"), $("#cakeA")];
    off.src = src;
    off.decode().catch(() => {}).then(() => { if (wanted === src) { off.classList.add("on"); on.classList.remove("on"); off.alt = `Торт: крем «${c.name}», декор «${d.name}»`; on.alt = ""; } });
  }
  $("#cake").style.transform = `scale(${Math.min(1, .76 + .06 * Math.min(s.kg, 4))})`;
  $("#cake").style.setProperty("--ink", INK[key(c, "cream")]);
  $("#slice").src = `img/cut-${SLICE[f.key] || "medovik"}.webp`; $("#slice").alt = `Начинка в разрезе: ${f.name}`;
  $("#sliceName").textContent = f.name;
  $("#sumText").textContent = `${s.name}, ${f.name.toLowerCase()}, ${c.name.toLowerCase()}, ${d.name.toLowerCase()}`;
  countTo(price()); letter();
}
function letter() {
  const t = $("#b-text").value.trim(), el = $("#lettering"), tx = el.parentNode;
  el.textContent = t; tx.style.fontSize = "54px";
  const w = tx.getComputedTextLength(); if (w > 420) tx.style.fontSize = `${Math.max(20, 54 * 420 / w)}px`;
}

/* ---------- Заказ: WhatsApp и админка ---------- */
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ruDate = v => v.split("-").reverse().join(".");
function tomorrow() { const d = new Date(); d.setDate(d.getDate() + 1); return iso(d); }

function mark(input, text) {
  const box = input.closest(".f"); box.querySelector(".er")?.remove();
  input.setAttribute("aria-invalid", !!text);
  if (text) { box.insertAdjacentHTML("beforeend", `<small class="er" id="${input.id}-er">${text}</small>`); input.setAttribute("aria-describedby", `${input.id}-er`); }
  else input.removeAttribute("aria-describedby");
  return !text;
}
function check(form) {
  const { name, phone, date } = form.elements, digits = phone.value.replace(/\D/g, "").length;
  const ok = [
    [date, date.value < tomorrow() ? "Торт готовим за 24 часа: выберите дату начиная с завтрашней" : ""],
    [name, name.value.trim() ? "" : "Напишите, как к вам обращаться"],
    [phone, digits >= 9 && digits <= 15 ? "" : "Проверьте номер, например 0700 123 456"],
  ].map(([el, t]) => mark(el, t) || el).filter(x => x !== true);
  ok.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0]?.focus();
  return !ok.length;
}
function send(form, order, lines) {
  if (!check(form)) return;
  const e = form.elements, st = form.querySelector(".status"), btn = form.querySelector("button:not([type=button])");
  Object.assign(order, { name: e.name.value.trim(), phone: e.phone.value.trim(), date: e.date.value, website: e.website.value });
  const link = waLink(["Здравствуйте! Хочу заказать торт.", ...lines, `Дата праздника: ${ruDate(order.date)}`, `Имя: ${order.name}`, `Телефон: ${order.phone}`].join("\n"));
  // Окно WhatsApp нужно открыть сразу по нажатию, иначе телефон его заблокирует
  const save = API == null ? null : fetch(`${API}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order), keepalive: true });
  window.open(link, "_blank", "noopener");
  const again = `<a href="${esc(link)}" target="_blank" rel="noopener">Открыть WhatsApp</a>`;
  st.innerHTML = `Нажмите «Отправить» в WhatsApp, чтобы мы получили заказ. Не открылся? ${again}`;
  if (!save) return;
  btn.disabled = true;
  save.then(async r => ({ ok: r.ok, ...(await r.json()) })).then(r => {
    st.innerHTML = r.ok ? `Заказ${r.number ? ` №${r.number}` : ""} принят. Отправьте сообщение в WhatsApp, чтобы обсудить детали. ${again}` : `${esc(r.error)}. ${again}`;
  }).catch(() => { st.innerHTML = `Заказ не сохранился на сайте. Отправьте его в WhatsApp, и мы ответим. ${again}`; })
    .finally(() => btn.disabled = false);
}
$("#bform").addEventListener("submit", ev => {
  ev.preventDefault();
  const o = Object.fromEntries(Object.keys(GROUPS).map(g => [g, chosen(g)])), t = $("#b-text").value.trim();
  const lines = [`Размер: ${o.size.name}`, `Начинка: ${o.filling.name}`, `Крем: ${o.cream.name}`, `Декор: ${o.decor.name}`];
  if (t) lines.push(`Надпись: «${t}»`);
  send(ev.target, { cake: `Конструктор: ${o.size.name}, ${o.filling.name.toLowerCase()}`, details: lines.join("\n"), options: Object.values(o).map(x => x.id) }, [...lines, `Цена на сайте: ${som(price())} сом`]);
});
$("#oform").addEventListener("submit", ev => {
  ev.preventDefault();
  const { occasion, budget } = ev.target.elements;
  send(ev.target, { occasion: occasion.value, budget: budget.value }, [`Повод: ${occasion.value}`, `Бюджет: ${budget.value}`]);
});
document.querySelectorAll("form").forEach(f => f.addEventListener("input", e => e.target.getAttribute("aria-invalid") === "true" && mark(e.target, "")));

/* ---------- События ---------- */
$("#groups").addEventListener("change", e => { pick[e.target.name] = Number(e.target.value); update(); });
$("#b-text").addEventListener("input", letter);
$("#filters").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; cat = b.dataset.cat; document.querySelectorAll("#filters button").forEach(x => x.setAttribute("aria-pressed", x === b)); const row = $("#filters"); row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); drawCards(); });
$("#more").addEventListener("click", () => { all = true; drawCards(); });
$("#cards").addEventListener("click", e => {
  const b = e.target.closest("[data-build]"); if (!b) return;
  const o = D.options.find(x => x.group === "filling" && x.key === b.dataset.build);
  if (o) { pick.filling = o.id; $(`#opt-${o.id}`).checked = true; update(); }
  $("#builder").scrollIntoView();
});
const nav = $("#nav"), burger = $("#burger"), menu = open => { nav.classList.toggle("open", open); burger.setAttribute("aria-expanded", open); document.documentElement.style.overflowY = open ? "hidden" : ""; };
burger.addEventListener("click", () => menu(!nav.classList.contains("open")));
nav.addEventListener("click", e => e.target.closest("a") && menu(false));
addEventListener("keydown", e => e.key === "Escape" && menu(false));

const box = $("#box"), reel = $("#reel"), go = (i, how = "smooth") => reel.children[Math.max(0, Math.min(reel.children.length - 1, i))]?.scrollIntoView({ behavior: how, inline: "center", block: "nearest" });
const at = () => Math.round(reel.scrollLeft / reel.clientWidth);
$("#mosaic").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { box.showModal(); go(+b.dataset.i, "instant"); } });
box.addEventListener("click", e => { const b = e.target.closest("button"); if (b?.dataset.go) go(at() + +b.dataset.go); else if (b || !e.target.closest("img")) box.close(); });
box.addEventListener("keydown", e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); go(at() + k); } });

new IntersectionObserver(([e]) => $(".site").classList.toggle("solid", !e.isIntersecting), { rootMargin: "-80px 0px 0px" }).observe($(".hero"));
// Плавающая кнопка не должна закрывать формы
const busy = new Set(), fab = new IntersectionObserver(es => { es.forEach(e => busy[e.isIntersecting ? "add" : "delete"](e.target)); $(".float").classList.toggle("off", busy.size > 0); }, { threshold: .15 });
[$("#oform"), $(".hero-act"), $(".choices .pair")].forEach(x => fab.observe(x));
document.querySelectorAll("input[type=date]").forEach(i => i.min = tomorrow());

/* ---------- Данные ---------- */
// Линии прорисовываются, фото проявляются из темноты, когда до них долистали
const eye = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const el = e.target, im = el.matches(".dev") && el.querySelector("img"), on = () => el.classList.add("on");
  eye.unobserve(el);
  if (im && !im.complete) { im.addEventListener("load", on, { once: true }); im.addEventListener("error", on, { once: true }); } else on();
}), { threshold: .12 });
const watch = root => root.querySelectorAll(".rule,.hr,.dev").forEach(x => x.classList.contains("on") || eye.observe(x));
watch(document);

function draw(text) {
  if (text === raw) return;
  raw = text; D = JSON.parse(text);
  drawFilters(); drawSpecial(); drawCards(); drawBuilder(); drawGallery(); drawAbout(); drawReviews(); drawContacts(); wireWa(); watch(document);
}
const load = url => fetch(url).then(r => { if (!r.ok) throw r.status; return r.text(); });
(async () => {
  const live = API == null ? null : load(`${API}/api/site`);
  live?.catch(() => {});
  if (!API) { try { return draw(await (live || load("data.json"))); } catch { if (live) return draw(await load("data.json")); return; } }
  // Сервер на другом домене: сначала показываем сохранённую копию, затем свежие данные
  try { draw(await load("data.json")); } catch {}
  try { draw(JSON.stringify(JSON.parse(await live))); } catch {}
})();
