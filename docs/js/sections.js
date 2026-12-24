import { esc, openNow } from "./core.js";
import { $, $$ } from "./dom.js";
import { icon } from "./icons.js";
import { store, wa } from "./store.js";

export function renderAbout() {
  const a = store.data.about;
  $("#story").innerHTML = a.text.split(/\n\s*\n/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
  const photos = [...(a.bakerPhoto ? [{ photo: a.bakerPhoto, caption: a.baker || "Кондитер" }] : []), ...a.photos];
  $("#people").innerHTML = photos.map(p => `<figure><div class="shot"><img src="${esc(p.photo)}" alt="${esc(p.caption)}" width="720" height="900" loading="lazy"></div><figcaption>${esc(p.caption)}</figcaption></figure>`).join("");
}

const site = url => { try { return new URL(url).hostname.replace(/^www\./, "").split(".")[0]; } catch { return ""; } };
const from = url => ({ instagram: "Instagram", "2gis": "2ГИС" })[site(url)] || "источник";
const month = iso => new Date(`${iso}T12:00`).toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", "");
const stars = n => n ? `<p class="stars" role="img" aria-label="Оценка: ${n} из 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "yes" : ""}">${icon("star")}</i>`).join("")}</p>` : "";
const picture = r => r.cake || r.client ? `<img src="${esc(r.cake || r.client)}" alt="" width="72" height="90" loading="lazy">` : `<span class="no">${icon("instagram")}</span>`;

const review = r => {
  const where = r.source ? `<a href="${esc(r.source)}" target="_blank" rel="noopener">Смотреть: ${from(r.source)}</a>` : "";
  return `<li class="rv">${picture(r)}<div>${stars(r.rating)}<blockquote>${esc(r.text)}</blockquote></div>
    <p class="by">${[r.about, /^гость/i.test(r.name) ? "" : r.name, r.date && month(r.date)].filter(Boolean).map(esc).join(", ")}<br>${where}</p>
    ${r.original ? `<details class="mix"><summary>Переведено с кыргызского${icon("down", "chev")}</summary><p>${esc(r.original)}</p></details>` : ""}</li>`;
};

export function renderReviews() {
  const list = store.data.reviews;
  $("#rev").innerHTML = `<ul class="revs">${list.map(review).join("")}<li class="yours"><h3>${list.length ? "Брали у нас торт?" : "Будьте первым"}</h3><p>Напишите пару слов и пришлите фото, поставим сюда.</p><a class="btn ghost" data-wa="Здравствуйте! Хочу оставить отзыв о торте." target="_blank" rel="noopener">Написать отзыв</a></li></ul>`;
  $("#revNote").hidden = !list.some(r => r.source);
}

const route = p => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.map)}`;
function point(p) {
  const now = openNow(p.hours);
  const badge = now ? `<small class="hours-now${now.open ? " yes" : ""}">${now.open ? `Сейчас открыто до ${esc(now.to)}` : `Сейчас закрыто, откроемся в ${esc(now.from)}`}</small>` : "";
  return `<div><dt>Магазин</dt><dd>${esc(p.address)}<span>${esc(p.hours)}</span>${badge}<a class="way-link" href="${esc(route(p))}" target="_blank" rel="noopener">Как проехать</a></dd></div>`;
}

export function renderContacts() {
  const c = store.data.contacts, tel = c.phone.replace(/[^\d+]/g, ""), call = `<a href="tel:${esc(tel)}">${esc(c.phone)}</a>`;
  $("#delivery").textContent = c.delivery;
  $("#cinfo").innerHTML = (c.phone ? `<div><dt>Телефон</dt><dd>${call}</dd></div>` : "") + c.points.map(point).join("");
  $("#getting").innerHTML = [
    ["Доставка", c.deliveryInfo],
    ["Самовывоз", c.points.length && `Бесплатно, ${c.points.length > 1 ? "из любого нашего магазина" : "из магазина"}: ${c.points.map(p => p.address).join(" или ")}.`],
    ["Оплата", c.payment],
  ].filter(r => r[1]).map(([name, text]) => `<div><dt>${name}</dt><dd>${esc(text)}</dd></div>`).join("");
  $("#fshops").innerHTML = (c.phone ? `<li>${call}</li>` : "") + c.points.map(p => { const now = openNow(p.hours); return `<li><a href="${esc(route(p))}" target="_blank" rel="noopener">${esc(p.address)}</a><small>${esc(p.hours)}${now ? `, ${now.open ? "сейчас открыто" : "сейчас закрыто"}` : ""}</small></li>`; }).join("");
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(c.points[0]?.map || "Манас, Кыргызстан")}&z=15&hl=ru&output=embed`, map = $("#map");
  if (map.dataset.src !== src) {
    map.dataset.src = src;
    map.innerHTML = `<iframe title="Карта: ${esc(c.points[0]?.address)}" loading="lazy" src="${esc(src)}"></iframe>`;
  }
  $$("[data-demo]").forEach(el => { el.hidden = !store.data.demo; });
}

/** Все кнопки «Написать в WhatsApp» получают актуальный номер из админки. */
export const wireWhatsApp = () => $$("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); });
