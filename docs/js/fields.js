// Выпадающий список и календарь в стиле сайта вместо системных.
// Настоящие <select> и <input> остаются в форме и хранят значение: остальной код о подмене не знает.
import { esc, formatPhone, isoDate, monthGrid, quickDates, tomorrow } from "./core.js";
import { $, $$ } from "./dom.js";
import { icon } from "./icons.js";

const arrow = icon("down", "chev");
let opened = null; // одновременно открыта только одна панель

/** Общая механика: кнопка, панель под ней, закрытие по Esc и клику мимо. */
function dropdown(control, kind) {
  const label = $(`label[for="${control.id}"]`), wrap = document.createElement("div");
  wrap.className = `pick pick-${kind}`;
  wrap.innerHTML = `<button type="button" class="face-btn" id="${control.id}-face" aria-expanded="false" aria-controls="${control.id}-panel"><span></span>${arrow}</button><div class="pick-panel" id="${control.id}-panel"></div>`;
  control.after(wrap);
  const button = $("button", wrap), panel = $(".pick-panel", wrap);
  label.id ||= `${control.id}-label`;
  label.htmlFor = button.id;
  button.setAttribute("aria-labelledby", `${label.id} ${button.id}`);
  control.face = button; // сюда формы показывают ошибку и ставят фокус

  const api = {
    wrap, button, panel,
    text: t => { $("span", button).textContent = t; },
    isOpen: () => opened === api,
    open() {
      opened?.close();
      opened = api;
      // Не помещается снизу, а сверху места больше: раскрываем вверх
      const r = button.getBoundingClientRect(), below = innerHeight - r.bottom;
      wrap.classList.toggle("up", below < panel.offsetHeight + 16 && r.top > below);
      wrap.classList.add("shown");
      button.setAttribute("aria-expanded", "true");
    },
    close(refocus) {
      if (opened === api) opened = null;
      wrap.classList.remove("shown");
      button.setAttribute("aria-expanded", "false");
      if (refocus) button.focus({ preventScroll: true });
    },
  };
  return api;
}
addEventListener("pointerdown", e => { if (opened && !opened.wrap.contains(e.target)) opened.close(); });
addEventListener("focusin", e => { if (opened && !opened.wrap.contains(e.target)) opened.close(); });

export function niceSelect(select) {
  const d = dropdown(select, "list"), { button, panel } = d;
  let active = 0;
  select.hidden = true;
  button.setAttribute("role", "combobox");
  button.setAttribute("aria-haspopup", "listbox");
  panel.setAttribute("role", "listbox");
  panel.setAttribute("aria-labelledby", button.getAttribute("aria-labelledby").split(" ")[0]);
  panel.innerHTML = [...select.options].map((o, i) => `<div role="option" id="${select.id}-o${i}">${esc(o.text)}</div>`).join("");
  const items = $$("[role=option]", panel);

  const point = i => {
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((el, k) => el.classList.toggle("at", k === active));
    if (d.isOpen()) button.setAttribute("aria-activedescendant", items[active].id);
  };
  const sync = () => {
    d.text(select.selectedOptions[0].text);
    items.forEach((el, k) => el.setAttribute("aria-selected", k === select.selectedIndex));
  };
  const open = () => { d.open(); point(select.selectedIndex); };
  const choose = i => {
    const changed = i !== select.selectedIndex;
    select.selectedIndex = i;
    sync();
    d.close(true);
    button.removeAttribute("aria-activedescendant");
    if (changed) ["input", "change"].forEach(t => select.dispatchEvent(new Event(t, { bubbles: true })));
  };

  button.addEventListener("click", () => d.isOpen() ? d.close() : open());
  panel.addEventListener("click", e => { const i = items.indexOf(e.target.closest("[role=option]")); if (i >= 0) choose(i); });
  panel.addEventListener("pointermove", e => { const i = items.indexOf(e.target.closest("[role=option]")); if (i >= 0 && i !== active) point(i); });
  button.addEventListener("keydown", e => {
    const move = { ArrowDown: 1, ArrowUp: -1, Home: -99, End: 99 }[e.key];
    if (move) { e.preventDefault(); if (d.isOpen()) point(active + move); else open(); }
    else if (d.isOpen() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); choose(active); }
    else if (d.isOpen() && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); d.close(); }
    else if (e.key.length === 1 && e.key !== " ") {
      const i = items.findIndex(el => el.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) { if (!d.isOpen()) open(); point(i); }
    }
  });
  sync();
}

const format = (iso, options) => new Date(`${iso}T12:00`).toLocaleDateString("ru-RU", options);

export function niceDate(input) {
  const first = tomorrow(), last = isoDate(new Date(new Date().getFullYear() + 1, 11, 31));
  let month, cursor;
  input.type = "hidden";
  const d = dropdown(input, "date"), { button, panel } = d;
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Выбор даты");

  const show = () => {
    d.text(input.value ? format(input.value, { day: "numeric", month: "long", weekday: "short" }) : "Выберите дату");
    button.classList.toggle("empty", !input.value);
  };
  function set(iso) {
    input.value = iso;
    show();
    $$("button", quick).forEach(b => b.setAttribute("aria-pressed", b.dataset.iso === iso));
    ["input", "change"].forEach(t => input.dispatchEvent(new Event(t, { bubbles: true })));
  }
  function draw() {
    const [y, m] = month.split("-").map(Number), title = format(`${month}-01`, { month: "long" });
    panel.innerHTML = `<div class="cal-head"><button type="button" data-m="-1" aria-label="Предыдущий месяц"${month <= first.slice(0, 7) ? " disabled" : ""}>${arrow}</button><b aria-live="polite">${title[0].toUpperCase()}${title.slice(1)} ${y}</b><button type="button" data-m="1" aria-label="Следующий месяц"${month >= last.slice(0, 7) ? " disabled" : ""}>${arrow}</button></div>
      <div class="cal">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(w => `<span aria-hidden="true">${w}</span>`).join("")}${monthGrid(y, m).map(iso => iso
        ? `<button type="button" data-day="${iso}" tabindex="${iso === cursor ? 0 : -1}" aria-label="${format(iso, { day: "numeric", month: "long", weekday: "long" })}"${iso === input.value ? ' aria-current="date"' : ""}${iso < first || iso > last ? " disabled" : ""}>${Number(iso.slice(8))}</button>` : "<span></span>").join("")}</div>`;
  }
  const move = iso => {
    cursor = iso < first ? first : iso > last ? last : iso;
    month = cursor.slice(0, 7);
    draw();
    $(`[data-day="${cursor}"]`, panel).focus({ preventScroll: true });
  };
  const shift = (days, months = 0) => {
    const [y, m, day] = cursor.split("-").map(Number);
    // 31 января + месяц = последний день февраля, а не 3 марта
    const top = new Date(y, m + months, 0).getDate();
    move(isoDate(new Date(y, m - 1 + months, (months ? Math.min(day, top) : day) + days)));
  };

  button.addEventListener("click", () => {
    if (d.isOpen()) return d.close();
    cursor = input.value || first;
    month = cursor.slice(0, 7);
    draw();
    d.open();
  });
  panel.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.m) {
      const [y, m] = month.split("-").map(Number);
      month = isoDate(new Date(y, m - 1 + Number(b.dataset.m), 1)).slice(0, 7);
      cursor = `${month}-01` < first ? first : `${month}-01`;
      draw();
      const again = $(`[data-m="${b.dataset.m}"]`, panel);
      return (again.disabled ? $(`[data-day="${cursor}"]`, panel) : again).focus({ preventScroll: true });
    }
    set(b.dataset.day);
    d.close(true);
  });
  const quick = document.createElement("div");
  quick.className = "quick";
  quick.innerHTML = quickDates().map(([name, iso]) => `<button type="button" data-iso="${iso}" aria-pressed="false">${name}</button>`).join("");
  d.wrap.after(quick);
  quick.addEventListener("click", e => { const b = e.target.closest("button"); if (b) set(b.dataset.iso); });
  button.addEventListener("keydown", e => { if (e.key === "ArrowDown") { e.preventDefault(); if (!d.isOpen()) button.click(); move(cursor); } });
  panel.addEventListener("keydown", e => {
    const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], months = { PageUp: -1, PageDown: 1 }[e.key];
    if (days && e.target.dataset.day) { e.preventDefault(); shift(days); }
    if (months) { e.preventDefault(); shift(0, months); }
  });
  d.wrap.addEventListener("keydown", e => { if (e.key === "Escape" && d.isOpen()) { e.preventDefault(); e.stopPropagation(); d.close(true); } });
  show();
}

/** Самовывоз или доставка: адрес спрашиваем, только когда он нужен. */
function wayField(box) {
  const id = box.dataset.way;
  box.innerHTML = `<fieldset class="way"><legend>Как получите заказ</legend><label><input type="radio" name="way" value="pickup" checked>${icon("bag")}Заберу сам</label><label><input type="radio" name="way" value="delivery">${icon("truck")}Доставка</label></fieldset>
    <div class="f" hidden>${icon("pin")}<label for="${id}-address">Адрес доставки</label><input id="${id}-address" name="address" autocomplete="street-address" enterkeyhint="done" maxlength="120" placeholder="Улица, дом, квартира"></div>`;
  box.addEventListener("change", e => {
    if (e.target.name !== "way") return;
    const on = e.target.value === "delivery";
    $(".f", box).hidden = !on;
    if (on) $("[name=address]", box).focus({ preventScroll: true });
  });
}

/** Пробелы в номере ставим сами, но не мешаем править середину и стирать. */
function phoneField(input) {
  input.addEventListener("input", e => {
    if (e.inputType?.startsWith("delete") || input.selectionStart !== input.value.length) return;
    input.value = formatPhone(input.value);
  });
}

export function initFields() {
  $$("[data-way]").forEach(wayField);
  $$("input[type=tel]").forEach(phoneField);
  $$("select").forEach(niceSelect);
  $$("input[type=date]").forEach(niceDate);
}
