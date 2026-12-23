import { esc, openNow } from "./core.js";
import { $, $$ } from "./dom.js";
import { icon } from "./icons.js";
import { store, wa } from "./store.js";

export function renderAbout() {
  const a = store.data.about;
  $("#story").innerHTML = a.text.split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
  const photos = [...(a.bakerPhoto ? [{ photo: a.bakerPhoto, caption: a.baker || "Кондитер" }] : []), ...a.photos];
  $("#people").innerHTML = photos.map(p => `<figure><div class="dev"><img src="${esc(p.photo)}" alt="${esc(p.caption)}" width="720" height="900" loading="lazy"></div><figcaption>${esc(p.caption)}</figcaption></figure>`).join("");
}

const site = url => { try { return new URL(url).hostname.replace(/^www\./, "").split(".")[0]; } catch { return ""; } };
const from = url => ({ instagram: "Instagram", "2gis": "2ГИС" })[site(url)] || "источник";
const month = iso => new Date(`${iso}T12:00`).toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", "");
const stars = n => n ? `<p class="stars" role="img" aria-label="Оценка: ${n} из 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "yes" : ""}">${icon("star")}</i>`).join("")}</p>` : "";
const face = r => r.client ? `<img src="${esc(r.client)}" alt="" loading="lazy">` : `<b class="ava">${site(r.source) === "instagram" ? icon("instagram") : esc(r.name.trim()[0]?.toUpperCase())}</b>`;

const review = r => `<li class="rv">
  <header>${face(r)}<p><strong>${esc(r.name)}</strong>${r.date ? `<span>${esc(month(r.date))}</span>` : ""}</p></header>
  ${stars(r.rating)}<blockquote>${esc(r.text)}</blockquote>
  ${r.original ? `<details class="mix"><summary>Переведено с кыргызского${icon("down", "chev")}</summary><p>${esc(r.original)}</p></details>` : ""}
  <footer>${r.cake ? `<img src="${esc(r.cake)}" alt="" width="56" height="70" loading="lazy">` : ""}<p>${r.about ? `<span>${esc(r.about)}</span>` : ""}${r.source ? `<a href="${esc(r.source)}" target="_blank" rel="noopener">Проверить: ${from(r.source)}</a>` : ""}</p></footer></li>`;

export function renderReviews() {
  const list = store.data.reviews;
  $("#rev").innerHTML = `<ul class="revs" tabindex="0" aria-label="Отзывы, листаются вбок">${list.map(review).join("")}<li class="rv yours"><h3>${list.length ? "Ваш отзыв" : "Будьте первым"}</h3><p>Брали у нас торт? Напишите пару слов и пришлите фото, поставим сюда.</p><a class="btn ghost" data-wa="Здравствуйте! Хочу оставить отзыв о торте." target="_blank" rel="noopener">${icon("chat")}Написать отзыв</a></li></ul>`;
  $("#revNote").hidden = !list.some(r => r.source);
}

const route = p => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.map)}`;
function point(p) {
  const now = openNow(p.hours);
  const badge = now ? `<small class="hours-now${now.open ? " yes" : ""}">${now.open ? `Сейчас открыто до ${esc(now.to)}` : `Сейчас закрыто, откроемся в ${esc(now.from)}`}</small>` : "";
  return `<div>${icon("pin")}<dt>Магазин</dt><dd>${esc(p.address)}<span>${esc(p.hours)}</span>${badge}<a class="way-link" href="${esc(route(p))}" target="_blank" rel="noopener">${icon("route")}Как проехать</a></dd></div>`;
}

export function renderContacts() {
  const c = store.data.contacts, tel = c.phone.replace(/[^\d+]/g, ""), call = `<a href="tel:${esc(tel)}">${esc(c.phone)}</a>`;
  $("#delivery").textContent = c.delivery;
  $("#cinfo").innerHTML = (c.phone ? `<div>${icon("phone")}<dt>Телефон</dt><dd>${call}</dd></div>` : "") + c.points.map(point).join("");
  $("#getting").innerHTML = [
    ["truck", "Доставка", c.deliveryInfo],
    ["bag", "Самовывоз", c.points.length && `Бесплатно, ${c.points.length > 1 ? "из любого нашего магазина" : "из магазина"}: ${c.points.map(p => p.address).join(" или ")}.`],
    ["card", "Оплата", c.payment],
  ].filter(r => r[2]).map(([ic, h, t]) => `<li>${icon(ic)}<div><h3>${h}</h3><p>${esc(t)}</p></div></li>`).join("");
  $("#fshops").innerHTML = (c.phone ? `<li>${call}</li>` : "") + c.points.map(p => { const now = openNow(p.hours); return `<li><a href="${esc(route(p))}" target="_blank" rel="noopener">${esc(p.address)}</a><small>${esc(p.hours)}${now ? `, ${now.open ? "сейчас открыто" : "сейчас закрыто"}` : ""}</small></li>`; }).join("");
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(c.points[0]?.map || "Манас, Кыргызстан")}&z=15&hl=ru&output=embed`, map = $("#map");
  if (map.dataset.src !== src) {
    map.dataset.src = src;
    map.innerHTML = `<iframe title="Карта: ${esc(c.points[0]?.address)}" loading="lazy" src="${esc(src)}"></iframe>`;
  }
  $$("[data-demo]").forEach(el => {
    el.hidden = !store.data.demo;
    if (el.dataset.demo === "order") el.innerHTML = `Это демо-сайт, заказы пока пробные.${c.phone ? ` Заказать торт по-настоящему: ${call}` : ""}`;
  });
}

/** Все кнопки «Написать в WhatsApp» получают актуальный номер из админки. */
export const wireWhatsApp = () => $$("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); });
