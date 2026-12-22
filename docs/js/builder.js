import { GROUPS, cakePrice, esc, portions, som } from "./core.js";
import { $ } from "./dom.js";
import { icon } from "./icons.js";
import { counter, sprinkle, watch } from "./motion.js";
import { store } from "./store.js";

// Варианты, для которых есть картинки. Новый вариант из админки покажется с первой картинкой группы.
const SLICES = { honey: "medovik", chocolate: "choc", napoleon: "napoleon", fruit: "fruit", pistachio: "pist" };
const CREAMS = { cheese: ["#f3ead9", "#4a1218"], ganache: ["#3b2016", "#d9c08a"], velvet: ["#701a24", "#e6d2a4"], pistachio: ["#c4c594", "#4a2413"] };
const DECORS = { minimal: "pearls", berries: "berries", roses: "rose", crown: "crown" };
const FILLINGS = { honey: "honey", chocolate: "chocolate", napoleon: "napoleon", fruit: "strawberry", pistachio: "pistachio" };
const known = (map, key) => Object.hasOwn(map, key) ? key : Object.keys(map)[0];

const picked = {};
let current = "", setPrice;

const option = g => store.data.options.find(o => o.group === g && o.id === picked[g]);
export const choice = () => Object.fromEntries(Object.keys(GROUPS).map(g => [g, option(g)]));

const picture = {
  size: (o, i) => icon(`cake${Math.min(4, i + 1)}`),
  filling: o => icon(FILLINGS[o.key] || "slice"),
  cream: o => `<span class="swatch" style="--c:${CREAMS[known(CREAMS, o.key)][0]}"></span>`,
  decor: o => icon(DECORS[o.key] || "crown"),
};
const note = {
  size: o => portions(o.kg),
  filling: o => `${som(o.price)} сом за кг`,
  cream: o => `${som(o.price)} сом за кг`,
  decor: o => o.price ? `+${som(o.price)} сом` : "включено",
};

export function renderBuilder() {
  const { options } = store.data;
  $("#groups").innerHTML = Object.entries(GROUPS).map(([g, label]) => {
    const list = options.filter(o => o.group === g);
    if (!list.some(o => o.id === picked[g])) picked[g] = (g === "size" && list[1] || list[0])?.id;
    return `<fieldset><legend>${label}</legend><div class="opt">${list.map((o, i) => `<label><input type="radio" id="opt-${o.id}" name="${g}" value="${o.id}"${o.id === picked[g] ? " checked" : ""}>${picture[g](o, i)}<span>${esc(o.name)}<small>${note[g](o)}</small></span></label>`).join("")}</div></fieldset>`;
  }).join("");
  const ready = Object.values(choice()).every(Boolean);
  $("#builder").hidden = !ready;
  if (ready) update();
}

function swapCake(src, alt) {
  current = src;
  const [on, off] = $("#cakeA").classList.contains("on") ? [$("#cakeA"), $("#cakeB")] : [$("#cakeB"), $("#cakeA")];
  off.src = src;
  off.decode().catch(() => {}).then(() => {
    if (current !== src) return; // уже выбрали другой вариант
    off.classList.add("on"); on.classList.remove("on");
    off.alt = alt; on.alt = "";
  });
}

function update(changed) {
  const { size, filling, cream, decor } = choice(), c = known(CREAMS, cream.key), d = known(DECORS, decor.key);
  const src = `img/conf-${c}-${d}.webp`, cake = $("#cake");
  if (src !== current) swapCake(src, `Торт: крем «${cream.name}», декор «${decor.name}»`);
  cake.style.setProperty("--size", Math.min(1, .76 + .06 * Math.min(size.kg, 4)));
  cake.style.setProperty("--ink", CREAMS[c][1]);
  $("#slice").src = `img/cut-${SLICES[known(SLICES, filling.key)]}.webp`;
  $("#slice").alt = `Начинка в разрезе: ${filling.name}`;
  $("#sliceName").textContent = filling.name;
  $("#sumText").textContent = [size, filling, cream, decor].map((o, i) => i ? o.name.toLowerCase() : o.name).join(", ");
  setPrice(cakePrice({ size, filling, cream, decor }));
  lettering();
  if (changed === "decor") sprinkle(cake);
  if (changed === "filling") $(".slice").animate?.([{ rotate: "-14deg", scale: .9 }, { rotate: "none", scale: 1 }], { duration: 900, easing: "cubic-bezier(.2,.9,.3,1.2)" });
}

/** Надпись ложится по дуге торта и сжимается, если не помещается. */
function lettering() {
  const FULL = 54, ROOM = 420, el = $("#lettering"), text = el.parentNode;
  el.textContent = $("#b-text").value.trim();
  text.style.fontSize = `${FULL}px`;
  const width = text.getComputedTextLength();
  if (width > ROOM) text.style.fontSize = `${Math.max(20, FULL * ROOM / width)}px`;
}

/** Открывает конструктор с начинкой выбранного торта. */
export function startFrom(filling) {
  const o = store.data.options.find(x => x.group === "filling" && x.key === filling);
  if (o) { picked.filling = o.id; $(`#opt-${o.id}`).checked = true; update("filling"); }
  $("#builder").scrollIntoView();
}

export function initBuilder() {
  setPrice = counter($("#total"));
  $("#groups").addEventListener("change", e => { picked[e.target.name] = Number(e.target.value); update(e.target.name); });
  $("#b-text").addEventListener("input", lettering);
  document.fonts?.ready.then(() => store.data && !$("#builder").hidden && lettering());
  watch($("#builder"));
}
