import { cakePrice, esc, ruDate, som, tomorrow, validateOrder } from "./core.js";
import { choice } from "./builder.js";
import { $, $$ } from "./dom.js";
import { seal } from "./icons.js";
import { API, wa } from "./store.js";

function mark(input, text) {
  const box = input.closest(".f"), id = `${input.id}-er`;
  $(".er", box)?.remove();
  input.setAttribute("aria-invalid", Boolean(text));
  input.toggleAttribute("aria-describedby", false);
  if (!text) return;
  box.insertAdjacentHTML("beforeend", `<small class="er" id="${id}">${esc(text)}</small>`);
  input.setAttribute("aria-describedby", id);
}

function isValid(form) {
  const { name, phone, date } = form.elements, fields = { name, phone, date };
  const errors = validateOrder({ name: name.value, phone: phone.value, date: date.value });
  Object.entries(fields).forEach(([k, el]) => mark(el, errors[k]));
  $("[aria-invalid=true]", form)?.focus();
  return !Object.keys(errors).length;
}

async function save(order) {
  const r = await fetch(`${API}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order), keepalive: true });
  return { ok: r.ok, ...(await r.json()) };
}

async function send(form, extra, lines) {
  if (!isValid(form)) return;
  const { name, phone, date, website } = form.elements, button = $("button", form), status = $(".status", form);
  const order = { ...extra, name: name.value.trim(), phone: phone.value.trim(), date: date.value, website: website.value };
  const link = wa(["Здравствуйте! Хочу заказать торт.", ...lines, `Дата праздника: ${ruDate(order.date)}`, `Имя: ${order.name}`, `Телефон: ${order.phone}`].join("\n"));
  const say = (text, stamped) => {
    status.innerHTML = `${stamped ? seal() : ""}<span>${esc(text)} <a href="${esc(link)}" target="_blank" rel="noopener">Открыть WhatsApp</a></span>`;
  };
  // Запрос уходит до открытия WhatsApp, а окно открывается сразу по нажатию: иначе телефон его заблокирует
  const saving = API === null ? null : save(order);
  window.open(link, "_blank", "noopener");
  if (!saving) return say("Сообщение с заказом готово. Нажмите «Отправить» в WhatsApp, чтобы мы его получили.", true);
  button.disabled = true;
  say("Сохраняем заказ…");
  try {
    const r = await saving;
    if (r.ok) say(`Заказ${r.number ? ` №${r.number}` : ""} принят. Отправьте сообщение в WhatsApp, чтобы обсудить детали.`, true);
    else say(`${r.error}.`);
  } catch {
    say("Заказ не сохранился на сайте. Отправьте его в WhatsApp, и мы ответим.");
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
    }, [...lines, `Цена на сайте: ${som(cakePrice(c))} сом`]);
  });
  $("#oform").addEventListener("submit", e => {
    e.preventDefault();
    const { occasion, budget } = e.target.elements;
    send(e.target, { occasion: occasion.value, budget: budget.value }, [`Повод: ${occasion.value}`, `Бюджет: ${budget.value}`]);
  });
  $$("form").forEach(f => f.addEventListener("input", e => { if (e.target.getAttribute("aria-invalid") === "true") mark(e.target); }));
  $$("input[type=date]").forEach(i => {
    const blank = () => i.classList.toggle("blank", !i.value);
    i.min = tomorrow();
    ["input", "change", "blur"].forEach(e => i.addEventListener(e, blank));
    blank();
  });
}
