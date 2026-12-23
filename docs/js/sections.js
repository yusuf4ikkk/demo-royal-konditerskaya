import { esc, openNow } from "./core.js";
import { $, $$ } from "./dom.js";
import { icon } from "./icons.js";
import { store, wa } from "./store.js";

export function renderAbout() {
  const a = store.data.about;
  $("#story").innerHTML = a.text.split(/\n\s*\n/).filter(Boolean).map(p => `<p class="rise">${esc(p)}</p>`).join("");
  if (a.kitchenPhoto) $("#kitchen").src = a.kitchenPhoto;
  $("#baker")?.remove();
  if (a.bakerPhoto) $("#people").insertAdjacentHTML("afterbegin", `<figure id="baker" class="dev"><img src="${esc(a.bakerPhoto)}" alt="${esc(a.baker || "Кондитер")}" loading="lazy">${a.baker ? `<figcaption>${esc(a.baker)}</figcaption>` : ""}</figure>`);
}

const review = r => `<figure class="rv">${r.cake ? `<div class="dev"><img src="${esc(r.cake)}" alt="Торт клиента" loading="lazy"></div>` : ""}<blockquote>${esc(r.text)}</blockquote><figcaption>${r.client ? `<img src="${esc(r.client)}" alt="" loading="lazy">` : ""}${esc(r.name)}</figcaption></figure>`;

export function renderReviews() {
  const list = store.data.reviews;
  $("#rev").innerHTML = list.length ? `<div class="revs">${list.map(review).join("")}</div>`
    : `<div class="ask"><p class="rise">Мы только открываем эту страницу. Если вы уже пробовали наш торт, расскажите о нём и пришлите фото.</p><a class="btn" data-wa="Здравствуйте! Хочу оставить отзыв о торте." target="_blank" rel="noopener">${icon("chat")}Оставить отзыв в WhatsApp</a></div>`;
}

export function renderContacts() {
  const c = store.data.contacts, now = openNow(c.hours);
  const badge = now ? `<small class="open${now.open ? " yes" : ""}">${now.open ? `Сейчас открыто до ${esc(now.to)}` : `Сейчас закрыто, откроемся в ${esc(now.from)}`}</small>` : "";
  const tel = c.phone.replace(/[^\d+]/g, "");
  $("#delivery").textContent = c.delivery;
  $("#cinfo").innerHTML = [
    ["pin", "Адрес", esc(c.address)],
    ["phone", "Телефон", c.phone && `<a href="tel:${esc(tel)}">${esc(c.phone)}</a>`],
    ["clock", "Часы работы", c.hours && esc(c.hours) + badge],
  ].filter(r => r[2]).map(([ic, k, v]) => `<div>${icon(ic)}<dt>${k}</dt><dd>${v}</dd></div>`).join("");
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(c.map)}&z=14&hl=ru&output=embed`, map = $("#map");
  if (map.dataset.src !== src) {
    map.dataset.src = src;
    map.innerHTML = `<iframe title="Карта: ${esc(c.address)}" loading="lazy" src="${esc(src)}"></iframe>`;
  }
  $("#demo").hidden = !store.data.demo;
}

/** Все кнопки «Написать в WhatsApp» получают актуальный номер из админки. */
export const wireWhatsApp = () => $$("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); });
