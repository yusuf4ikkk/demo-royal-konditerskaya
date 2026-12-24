// Версия для слабовидящих: размер текста, цвета, интервалы, фото.
// Выбор лежит в data-атрибутах <html>, всё остальное делает CSS. До первой отрисовки его ставит скрипт в index.html.
import { $, $$, recall, remember } from "./dom.js";
import { icon } from "./icons.js";
import { showHeader } from "./nav.js";

/** Первый вариант в каждой строке обычный: для него атрибут не нужен. */
const OPTIONS = {
  size: ["Размер текста", ["", "Обычный"], ["1", "Крупный"], ["2", "Очень крупный"]],
  scheme: ["Цвета", ["", "Обычные"], ["white", "Чёрным по белому"], ["black", "Белым по чёрному"], ["blue", "Синим по голубому"]],
  space: ["Интервалы между буквами и строками", ["", "Обычные"], ["wide", "Широкие"]],
  photo: ["Фотографии", ["", "Показывать"], ["off", "Скрыть"]],
};

const root = document.documentElement;

export function clean(saved) {
  const state = {};
  for (const [key, [, ...list]] of Object.entries(OPTIONS)) if (list.some(([v]) => v && v === saved?.[key])) state[key] = saved[key];
  if (Object.keys(state).length) state.vision = "on";
  return state;
}

function apply(state) {
  [...Object.keys(OPTIONS), "vision"].forEach(k => { if (state[k]) root.dataset[k] = state[k]; else delete root.dataset[k]; });
  // Карусель сама не крутится
  const play = $("[data-play]");
  if (state.vision && play && play.getAttribute("aria-pressed") !== "true") play.click();
  dispatchEvent(new Event("resize")); // карусель заново измеряет картины
}

export function initVision() {
  const box = $("#vision"), eye = $("#visionOpen");
  let state = clean(recall("vision", {})), from = eye;

  box.innerHTML = `<div class="cap"><span id="visionTitle">Версия для слабовидящих</span><button type="button" data-shut aria-label="Закрыть настройки">${icon("close")}</button></div>
    ${Object.entries(OPTIONS).map(([key, [name, ...list]]) => `<fieldset><legend>${name}</legend><div class="opts opts-${key}">${list.map(([v, text]) =>
      `<label${key === "size" ? ` data-letter="${v || 0}"><input type="radio" name="v-${key}" value="${v}" aria-label="${text}">А` : ` class="o-${v || "usual"}"><input type="radio" name="v-${key}" value="${v}">${text}`}</label>`).join("")}</div></fieldset>`).join("")}
    <button type="button" class="reset">Вернуть обычный вид</button>`;

  const sync = () => {
    $$("input", box).forEach(i => { i.checked = i.value === (state[i.name.slice(2)] || ""); });
    $(".reset", box).hidden = !state.vision;
  };
  const save = next => { state = clean(next); remember("vision", state); apply(state); sync(); };
  const toggle = open => {
    box.hidden = !open;
    eye.setAttribute("aria-expanded", open);
  };
  const shut = () => { toggle(false); from.focus({ preventScroll: true }); };
  const open = button => { from = button; showHeader(); toggle(true); $("input:checked", box).focus({ preventScroll: true }); };

  apply(state);
  sync();
  eye.addEventListener("click", () => box.hidden ? open(eye) : shut());
  $("#visionFoot").addEventListener("click", e => { e.stopPropagation(); open(e.currentTarget); });
  box.addEventListener("change", e => save({ ...state, [e.target.name.slice(2)]: e.target.value }));
  box.addEventListener("click", e => {
    if (e.target.closest("[data-shut]")) shut();
    if (e.target.closest(".reset")) { save({}); $("input:checked", box).focus({ preventScroll: true }); }
  });
  addEventListener("click", e => { if (e.isTrusted && !box.hidden && !e.target.closest("#vision,#visionOpen")) toggle(false); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !box.hidden) shut(); });
}
