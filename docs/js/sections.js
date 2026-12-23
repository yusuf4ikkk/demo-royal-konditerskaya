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
const from = url => ({ instagram: "Открыть в Instagram", "2gis": "Открыть в 2ГИС" })[site(url)] || "Открыть отзыв";
const review = r => `<figure class="rv">${r.cake ? `<div class="dev"><img src="${esc(r.cake)}" alt="" width="720" height="900" loading="lazy"></div>` : ""}<div><blockquote>${esc(r.text)}</blockquote><figcaption>${r.client ? `<img src="${esc(r.client)}" alt="" loading="lazy">` : ""}<span>${esc(r.name)}${r.source ? `<a href="${esc(r.source)}" target="_blank" rel="noopener">${from(r.source)}</a>` : ""}</span></figcaption></div></figure>`;

export function renderReviews() {
  const list = store.data.reviews, ask = `<div class="ask"><p>${list.length ? "Брали у нас торт? Напишите пару слов и пришлите фото, поставим сюда." : "Отзывов пока нет, сайт новый. Если вы уже брали у нас торт, напишите пару слов, и мы поставим их сюда."}</p><a class="btn" data-wa="Здравствуйте! Хочу оставить отзыв о торте." target="_blank" rel="noopener">${icon("chat")}Оставить отзыв</a></div>`;
  $("#rev").innerHTML = (list.length ? `<div class="revs">${list.map(review).join("")}</div>` : "") + ask;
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
