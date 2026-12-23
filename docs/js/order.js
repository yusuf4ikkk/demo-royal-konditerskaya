import { cakePrice, esc, priceLines, ruDate, som, validateOrder } from "./core.js";
import { choice } from "./builder.js";
import { $, $$, recall, remember } from "./dom.js";
import { seal } from "./icons.js";
import { API, wa } from "./store.js";

function mark(field, text) {
  // у списка и календаря на экране видна кнопка, а не само поле
  const input = field.face ?? field, box = input.closest(".f"), id = `${input.id}-er`;
  $(".er", box)?.remove();
  input.setAttribute("aria-invalid", Boolean(text));
  input.toggleAttribute("aria-describedby", false);
  if (!text) return;
  box.insertAdjacentHTML("beforeend", `<small class="er" id="${id}">${esc(text)}</small>`);
  input.setAttribute("aria-describedby", id);
}

function isValid(form) {
  const { name, phone, date, way, address } = form.elements, fields = { date, address, name, phone };
  const errors = validateOrder({ name: name.value, phone: phone.value, date: date.value, way: way.value, address: address.value });
  Object.entries(fields).forEach(([k, el]) => mark(el, errors[k]));
  $("[aria-invalid=true]", form)?.focus();
  return !Object.keys(errors).length;
}

async function save(order) {
  const r = await fetch(`${API}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order), keepalive: true });
  return { ok: r.ok, ...(await r.json()) };
}

/** Возвращает true, когда сервер сохранил заказ. */
export async function send(form, extra, lines) {
  if (!isValid(form)) return false;
  const { name, phone, date, way, address, website } = form.elements, button = $("button:not([type=button])", form), status = $(".status", form);
  const order = { ...extra, name: name.value.trim(), phone: phone.value.trim(), date: date.value, website: website.value,
    delivery: way.value === "delivery" ? `Доставка: ${address.value.trim()}` : "Самовывоз" };
  remember("client", { name: order.name, phone: order.phone, address: address.value.trim() });
  const link = wa(["Здравствуйте! Хочу заказать торт.", ...lines, `Дата праздника: ${ruDate(order.date)}`, order.delivery, `Имя: ${order.name}`, `Телефон: ${order.phone}`].join("\n"));
  const say = (text, stamped) => {
    status.innerHTML = `${stamped ? seal() : ""}<span>${esc(text)} <a href="${esc(link)}" target="_blank" rel="noopener">Открыть WhatsApp</a></span>`;
  };
  // Запрос уходит до открытия WhatsApp, а окно открывается сразу по нажатию: иначе телефон его заблокирует
  const saving = API === null ? null : save(order);
  window.open(link, "_blank", "noopener");
  if (!saving) {
    say("Сообщение с заказом готово. Нажмите «Отправить» в WhatsApp, чтобы мы его получили.", true);
    return false;
  }
  button.disabled = true;
  say("Сохраняем заказ…");
  try {
    const r = await saving;
    if (r.ok) say(`Заказ${r.number ? ` №${r.number}` : ""} принят. Отправьте сообщение в WhatsApp, чтобы обсудить детали.`, true);
    else say(`${r.error}.`);
    return r.ok;
  } catch {
    say("Заказ не сохранился на сайте. Отправьте его в WhatsApp, и мы ответим.");
    return false;
  } finally {
    button.disabled = false;
  }
}

export function initOrders() {
  $("#bform").addEventListener("submit", e => {
    e.preventDefault();
    const c = choice(), text = $("#b-text").value.trim();
    const lines = [`Размер: ${c.size.name}`, `Начинка: ${c.filling.name}`, `Крем: ${c.cream.name}`, `Декор: ${c.decor.name}`];
    if (text) lines.push(`Надпись: «${text}»`);
    send(e.target, {
      cake: `Конструктор: ${c.size.name}, ${c.filling.name.toLowerCase()}`, details: lines.join("\n"), options: Object.values(c).map(o => o.id),
    }, [...lines, "", "Расчёт с сайта:", ...priceLines(c).filter(l => l.sum).map(l => `${l.group}: ${l.how.includes("×") ? `${l.how} = ` : ""}${som(l.sum)} сом`),
      `Итого: ${som(cakePrice(c))} сом`, ""]);
  });
  $("#oform").addEventListener("submit", e => {
    e.preventDefault();
    const { occasion, budget } = e.target.elements;
    send(e.target, { occasion: occasion.value, budget: budget.value }, [`Повод: ${occasion.value}`, `Бюджет: ${budget.value}`]);
  });
  // Постоянному клиенту не нужно вводить имя и телефон заново: они хранятся только в его браузере
  const client = recall("client", {});
  $$("input[name=name]").forEach(i => { i.value ||= client.name || ""; });
  $$("input[name=phone]").forEach(i => { i.value ||= client.phone || ""; });
  $$("input[name=address]").forEach(i => { i.value ||= client.address || ""; });
  $$("form").forEach(f => f.addEventListener("input", e => { if ((e.target.face ?? e.target).getAttribute("aria-invalid") === "true") mark(e.target); }));
}
