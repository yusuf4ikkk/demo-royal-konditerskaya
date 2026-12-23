// Чистые функции без DOM: их проверяют тесты в tests/core.test.mjs

export const GROUPS = { size: "Размер", filling: "Начинка", cream: "Крем", decor: "Декор" };
export const CATEGORIES = {
  all: ["Все", "crown"], custom: ["Торты на заказ", "cake3"], wedding: ["Свадебные", "rings"],
  birthday: ["На день рождения", "candles"], classic: ["Классика", "slice"], mini: ["Мини-десерты", "cupcake"],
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

export const portions = kg => `${Math.round(kg * 6)}–${Math.round(kg * 8)} порций`;

export function validateOrder({ name, phone, date }, now = new Date()) {
  const digits = phone.replace(/\D/g, "").length, errors = {};
  if (!date || date < tomorrow(now)) errors.date = "Торт готовим за 24 часа: выберите дату начиная с завтрашней";
  if (!name.trim()) errors.name = "Напишите, как к вам обращаться";
  if (digits < 9 || digits > 15) errors.phone = "Проверьте номер, например 0700 123 456";
  return errors;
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
