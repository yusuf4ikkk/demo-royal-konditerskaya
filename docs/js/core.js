// Чистые функции без DOM: их проверяют тесты в tests/core.test.mjs

export const CATEGORIES = {
  all: ["Все", "crown"], cake: ["Торты", "cake"], wedding: ["Свадебные", "wedding"], party: ["Праздничные", "birthday"],
  bento: ["Бенто", "gift"], dessert: ["Десерты", "cupcake"], bakery: ["Выпечка", "croissant"],
};

/** Текст из базы всегда экранируем перед вставкой в разметку. */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** 12500 → «12 500» с неразрывным пробелом. */
export const som = n => String(Math.trunc(n)).replace(/\B(?=(\d{3})+$)/g, "\u00a0");

const pad = n => String(n).padStart(2, "0");
export const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ruDate = iso => iso.split("-").reverse().join(".");
export function tomorrow(now = new Date()) {
  return isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

export function validateOrder({ name, phone, date, way, address }, now = new Date()) {
  const digits = phone.replace(/\D/g, "").length, errors = {};
  if (!date || date < tomorrow(now)) errors.date = "Торт готовим за 24 часа: выберите дату начиная с завтрашней";
  if (!name.trim()) errors.name = "Напишите, как к вам обращаться";
  if (digits < 9 || digits > 15) errors.phone = "Проверьте номер, например 0700 123 456";
  if (way === "delivery" && (address || "").trim().length < 4) errors.address = "Напишите улицу и дом, куда привезти";
  return errors;
}

/** Номер на лету: 0700123456 → 0700 123 456, 996700123456 → +996 700 123 456. Другие страны не трогаем. */
export function formatPhone(value) {
  const d = value.replace(/\D/g, ""), cut = (...at) => at.map((a, i) => d.slice(a, at[i + 1])).filter(Boolean).join(" ");
  if (d.startsWith("996")) return `+${cut(0, 3, 6, 9)}`;
  return d.startsWith("0") && !value.trim().startsWith("+") ? cut(0, 4, 7) : value;
}

/** Быстрый выбор даты: завтра, послезавтра, ближайшая суббота. */
export function quickDates(now = new Date()) {
  const day = n => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n)), sat = (6 - now.getDay() + 7) % 7 || 7;
  return [["Завтра", 1], ["Послезавтра", 2], ["В субботу", sat]].filter(([, n], i) => i < 2 || n > 2).map(([name, n]) => [name, day(n)]);
}

export const waLink = (number, text) => `https://wa.me/${number || ""}?text=${encodeURIComponent(text)}`;

/** Кратчайшее расстояние по кругу из n карточек: от -n/2 до n/2. */
export const wrap = (d, n) => n ? d - n * Math.round(d / n) : 0;

/**
 * Место картины на круге. offset: сколько картин до передней.
 * angle: угол в градусах, картина всегда смотрит наружу; far: 0 спереди и 1 сзади; show: видимость.
 * Когда фото больше десяти, на круге стоят ближайшие, остальные ждут за ним.
 */
export const ringSlots = n => Math.min(10, Math.max(6, n));
export function ringPlace(offset, n) {
  const slots = ringSlots(n), angle = offset * 360 / slots, edge = Math.min(n, slots) / 2;
  return {
    angle, far: (1 - Math.cos(angle * Math.PI / 180)) / 2,
    show: n === slots ? 1 : Math.max(0, Math.min(1, (edge - Math.abs(offset)) * 2)),
  };
}

/** Вся галерея: работы, фото кондитерской и торты с настоящими фото. Одинаковые снимки не повторяем. */
export function allPhotos({ gallery, about, cakes }) {
  const list = [...gallery, ...about.photos, ...cakes.filter(c => !c.sample).map(c => ({ photo: c.photo, caption: c.name }))];
  return list.filter((p, i) => list.findIndex(x => x.photo === p.photo) === i);
}

/** Сетка галереи, 12 колонок. Для группы из 1–7 фото: [колонка, ширина, высота] на компьютере и те же три числа на телефоне.
    Каждая группа складывается в ровный прямоугольник. Копия таблицы есть в backend/shop/seo.py, её сверяет тест. */
export const SIZES = {
  "1": [[1, 12, 6, 1, 12, 12]],
  "2": [[1, 7, 6, 1, 7, 10], [8, 5, 6, 8, 5, 10]],
  "3": [[1, 5, 6, 1, 12, 11], [6, 4, 6, 1, 7, 8], [10, 3, 6, 8, 5, 8]],
  "4": [[1, 5, 6, 1, 12, 11], [6, 7, 3, 1, 6, 11], [6, 4, 3, 7, 6, 5], [10, 3, 3, 7, 6, 6]],
  "5": [[1, 5, 7, 1, 12, 11], [6, 4, 3, 1, 7, 8], [10, 3, 4, 8, 5, 6], [6, 4, 4, 8, 5, 8], [10, 3, 3, 1, 7, 6]],
  "6": [[10, 3, 4, 1, 7, 7], [6, 4, 3, 8, 5, 7], [10, 3, 5, 1, 6, 11], [6, 4, 6, 7, 6, 5], [1, 5, 6, 7, 6, 6], [1, 5, 3, 1, 12, 11]],
  "7": [[1, 5, 7, 1, 12, 12], [6, 4, 4, 1, 7, 8], [10, 3, 6, 8, 5, 6], [6, 4, 6, 8, 5, 8], [10, 3, 4, 1, 7, 6], [1, 3, 3, 1, 5, 7], [4, 2, 3, 6, 7, 7]]
};

/** Места для n фото: делим на группы до 7, каждую вторую отражаем слева направо. Без дыр при любом n. */
export function photoGrid(n) {
  const groups = Math.ceil(n / 7), places = [];
  for (let g = 0; g < groups; g++) {
    const size = Math.floor(n / groups) + (g < n % groups ? 1 : 0), flip = (x, w) => g % 2 ? 14 - x - w : x;
    for (const [x, w, h, mx, mw, mh] of SIZES[size]) places.push([flip(x, w), w, h, flip(mx, mw), mw, mh]);
  }
  return places;
}
export const placeStyle = ([x, w, h, mx, mw, mh]) => `--d:span ${h}/${x}/auto/span ${w};--m:span ${mh}/${mx}/auto/span ${mw}`;

/** Состав корзины → строки с названиями и ценами. Пропавшие из продажи торты пропускаем. */
export function resolveCart(items, { cakes }) {
  return items.flatMap((item, at) => {
    const qty = Math.max(1, Math.min(20, Math.trunc(item?.qty) || 1));
    const cake = cakes.find(c => c.id === item?.id);
    return cake ? [{ at, qty, price: cake.price, name: cake.name, about: cake.weight, photo: cake.photo }] : [];
  });
}
export const cartTotal = rows => rows.reduce((sum, r) => sum + r.price * r.qty, 0);
export const cartLines = rows => rows.map((r, i) => `${i + 1}. ${r.name} (${r.about}), ${r.qty} шт: ${som(r.price * r.qty)} сом`);

/** «Ежедневно, 9:00–20:00» → открыто ли сейчас в Манасе. Другой график не угадываем: null. */
export function openNow(hours, now = new Date()) {
  const m = /^ежедневно\D*(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})$/i.exec(hours.trim());
  if (!m) return null;
  const [h, min] = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Bishkek" }).format(now).split(":").map(Number);
  const t = h * 60 + min, from = m[1] * 60 + +m[2], to = m[3] * 60 + +m[4];
  return { open: t >= from && t < to, from: `${m[1]}:${m[2]}`, to: `${m[3]}:${m[4]}` };
}

/** Дни месяца сеткой с понедельника: пустые клетки в начале — null. m: 1…12 */
export function monthGrid(y, m) {
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
  return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoDate(new Date(y, m - 1, i + 1)))];
}
