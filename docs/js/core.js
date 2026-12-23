// Чистые функции без DOM: их проверяют тесты в tests/core.test.mjs

export const GROUPS = { size: "Размер", filling: "Начинка", cream: "Крем", decor: "Декор" };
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

/** Та же формула, что builder_total() в backend/shop/api.py: итог в заказе считает сервер. */
export const cakePrice = ({ size, filling, cream, decor }) =>
  Math.trunc(size.kg * (filling.price + cream.price) + decor.price + size.price);

/** Из чего сложилась цена: [что, как посчитали, сколько]. Сумма строк равна cakePrice(). */
export function priceLines({ size, filling, cream, decor }) {
  const kg = String(size.kg).replace(".", ","), byKg = o => [o.name, `${som(o.price)} сом × ${kg} кг`, size.kg * o.price];
  const lines = [["Начинка", ...byKg(filling)], ["Крем", ...byKg(cream)], ["Декор", decor.name, decor.price ? "за весь торт" : "", decor.price]];
  if (size.price) lines.unshift(["Размер", size.name, "доплата", size.price]);
  return lines.map(([group, name, how, sum]) => ({ group, name, how, sum }));
}

export const portions = kg => `${Math.round(kg * 6)}–${Math.round(kg * 8)} порций`;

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

/** Фото торта из конструктора для корзины. */
const builtPhoto = (cream, decor) => `img/conf-${["cheese", "ganache", "velvet", "pistachio"].includes(cream.key) ? cream.key : "cheese"}-${["minimal", "berries", "roses", "crown"].includes(decor.key) ? decor.key : "minimal"}.webp?2`;

/** Состав корзины → строки с названиями и ценами. Пропавшие из продажи торты пропускаем. */
export function resolveCart(items, { cakes, options }) {
  return items.flatMap((item, at) => {
    const qty = Math.max(1, Math.min(20, Math.trunc(item?.qty) || 1));
    if (item?.options) {
      const c = Object.fromEntries(Object.keys(GROUPS).map(g => [g, options.find(o => o.group === g && item.options.includes(o.id))]));
      if (!Object.values(c).every(Boolean)) return [];
      const text = String(item.text || "").slice(0, 24);
      return [{ at, qty, price: cakePrice(c), name: `Свой торт, ${c.size.name}`, photo: builtPhoto(c.cream, c.decor),
        about: [c.filling, c.cream, c.decor].map(o => o.name.toLowerCase()).join(", ") + (text ? `, надпись «${text}»` : "") }];
    }
    const cake = cakes.find(c => c.id === item?.id);
    return cake ? [{ at, qty, price: cake.price, name: cake.name, about: cake.weight, photo: cake.photo }] : [];
  });
}
export const cartTotal = rows => rows.reduce((sum, r) => sum + r.price * r.qty, 0);
export const cartLines = rows => rows.map((r, i) => `${i + 1}. ${r.name} (${r.about}), ${r.qty} шт: ${som(r.price * r.qty)} сом`);

/** Самый маленький размер, которого хватит гостям: кусок примерно 140 г. */
export function sizeForGuests(guests, sizes) {
  const need = guests * .14, sorted = [...sizes].sort((a, b) => a.kg - b.kg), big = sorted.at(-1);
  const fit = sorted.find(s => s.kg >= need - 1e-9);
  return fit ? { size: fit, count: 1 } : { size: big, count: Math.ceil(need / big.kg - 1e-9) };
}

/** Торт из конструктора ↔ короткий код для ссылки: 2~honey~ganache~crown */
const code = o => o.group === "size" ? String(o.kg) : o.key || String(o.id);
export const packCake = c => Object.keys(GROUPS).map(g => code(c[g])).join("~");
export function unpackCake(text, options) {
  const parts = String(text || "").split("~");
  const found = Object.keys(GROUPS).map((g, i) => options.find(o => o.group === g && code(o) === parts[i]));
  return parts.length === found.length && found.every(Boolean) ? Object.fromEntries(found.map(o => [o.group, o.id])) : null;
}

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

/** Точка верха торта (y: от -1 спереди до 1 сзади, радиус 1) → место на картинке 800×800 и масштаб. Числа из камеры 3D-сцены. */
export function topPoint(y) {
  const depth = v => .0038447 + .000331 * v, at = v => (1.11496 - .5994 * v) / depth(v);
  return { x: 400, y: at(y), sx: 1 / depth(y), sy: at(y - .5) - at(y + .5) };
}

/**
 * Раскладка надписи по кругу: до трёх строк, размер самый крупный из возможных.
 * measure(строка) → ширина при размере 1; top: верхняя граница свободного места.
 */
export function letteringLayout(text, measure, top) {
  const R = .78, STEP = 1.08, HALF = .4, words = text.trim().split(/\s+/), splits = [];
  const cut = (rest, lines) => {
    if (!rest.length) return splits.push(lines);
    if (lines.length < 3) for (let n = 1; n <= rest.length; n++) cut(rest.slice(n), [...lines, rest.slice(0, n).join(" ")]);
  };
  cut(words, []);
  let best = { size: 0, lines: [] };
  for (const lines of splits) {
    const width = lines.map(measure), middle = (top - R * .9) / 2 - .05;
    const place = size => lines.map((t, i) => ({ text: t, y: middle + ((lines.length - 1) / 2 - i) * STEP * size }));
    const fits = size => place(size).every(({ y }, i) => {
      const far = Math.max(Math.abs(y + HALF * size), Math.abs(y - HALF * size));
      return y + HALF * size <= top && far < R && width[i] * size / 2 <= Math.sqrt(R * R - far * far);
    });
    let lo = 0, hi = .42;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
    if (lo > best.size + .004) best = { size: lo, lines: place(lo) };
  }
  return best;
}
