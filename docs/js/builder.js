import { GROUPS, cakePrice, esc, packCake, portions, priceLines, sizeForGuests, som, unpackCake } from "./core.js";
import { $, $$ } from "./dom.js";
import { icing } from "./icing.js";
import { icon } from "./icons.js";
import { counter, sprinkle, watch } from "./motion.js";
import { store } from "./store.js";

// Варианты, для которых есть картинки. Новый вариант из админки покажется с первой картинкой группы.
const SLICES = { honey: "medovik", chocolate: "choc", napoleon: "napoleon", fruit: "fruit", pistachio: "pist" };
// Цвет образца и цвет крема для надписи: он всегда хорошо виден на этом торте
const CREAMS = { cheese: ["#f3ead9", [138, 30, 46]], ganache: ["#3b2016", [246, 229, 202]], velvet: ["#701a24", [246, 231, 208]], pistachio: ["#c4c594", [92, 48, 28]] };
const FREE = { minimal: .72, berries: .1, roses: .02, crown: .02 }; // докуда декор оставляет место под надпись
const DECORS = { minimal: "cake", berries: "berries", roses: "rose", crown: "crown" };
const FILLINGS = { honey: "honey", chocolate: "chocolate", napoleon: "napoleon", fruit: "fruit", pistachio: "nut" };
const known = (map, key) => Object.hasOwn(map, key) ? key : Object.keys(map)[0];

const picked = {};
let current = "", setPrice;

const option = g => store.data.options.find(o => o.group === g && o.id === picked[g]);
export const choice = () => Object.fromEntries(Object.keys(GROUPS).map(g => [g, option(g)]));

const picture = {
  size: (o, i) => `<span class="grow" style="--k:${Math.min(3, i)}">${icon("cake")}</span>`,
  filling: o => icon(FILLINGS[o.key] || "slice"),
  cream: o => `<span class="swatch" style="--c:${CREAMS[known(CREAMS, o.key)][0]}"></span>`,
  decor: o => icon(DECORS[o.key] || "crown"),
};
const note = {
  size: o => portions(o.kg),
  filling: o => `${som(o.price)} сом/кг`,
  cream: o => `${som(o.price)} сом/кг`,
  decor: o => o.price ? `+${som(o.price)} сом` : "включено",
};

/** Торт из ссылки, которой поделились: ?cake=2~honey~ganache~crown&text=… */
let shared = new URLSearchParams(location.search);
function openShared(options) {
  if (!shared?.has("cake")) return;
  const cake = unpackCake(shared.get("cake"), options);
  if (cake) {
    Object.assign(picked, cake);
    $("#b-text").value = (shared.get("text") || "").slice(0, 24);
    requestAnimationFrame(() => $("#builder").scrollIntoView());
  }
  shared = null;
}

async function share(done) {
  const c = choice(), text = $("#b-text").value.trim(), url = new URL(location.pathname, location.origin);
  url.searchParams.set("cake", packCake(c));
  if (text) url.searchParams.set("text", text);
  const title = `Торт ${c.size.name}: ${c.filling.name.toLowerCase()}, ${c.decor.name.toLowerCase()}`;
  try {
    if (navigator.share) return await navigator.share({ title, url: url.href });
    await navigator.clipboard.writeText(url.href);
    done("Ссылка на ваш торт скопирована");
  } catch (e) {
    if (e.name !== "AbortError") done("Не получилось скопировать ссылку");
  }
}

function guests(delta) {
  const el = $("#guests"), n = Math.max(2, Math.min(200, Number(el.textContent) + delta));
  el.textContent = n;
  const { size, count } = sizeForGuests(n, store.data.options.filter(o => o.group === "size"));
  $("#guestsHint").textContent = count === 1 ? `Хватит торта ${size.name}` : `Понадобится тортов по ${size.name}: ${count}`;
  if (picked.size !== size.id) { picked.size = size.id; $(`#opt-${size.id}`).checked = true; update("size"); }
}

export function renderBuilder() {
  const { options } = store.data;
  openShared(options);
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
  const src = `img/conf-${c}-${d}.webp?2`, cake = $("#cake");
  if (src !== current) swapCake(src, `Торт: крем «${cream.name}», декор «${decor.name}»`);
  cake.style.setProperty("--size", Math.min(1, .76 + .06 * Math.min(size.kg, 4)));
  $("#slice").src = `img/cut-${SLICES[known(SLICES, filling.key)]}.webp`;
  $("#slice").alt = `Начинка в разрезе: ${filling.name}`;
  $("#sliceName").textContent = filling.name;
  $("#sumText").textContent = [size, filling, cream, decor].map((o, i) => i ? o.name.toLowerCase() : o.name).join(", ");
  const c4 = { size, filling, cream, decor }, total = cakePrice(c4);
  setPrice(total);
  bill(c4, total);
  $("#dockPic").src = $("#nearPic").src = src;
  $("#dockText").textContent = `${size.name}, ${filling.name.toLowerCase()}`;
  $("#dockTotal").textContent = som(total);
  lettering();
  if (changed === "decor") sprinkle(cake);
  if (changed === "filling") $(".slice").animate?.([{ rotate: "-14deg", scale: .9 }, { rotate: "none", scale: 1 }], { duration: 900, easing: "cubic-bezier(.2,.9,.3,1.2)" });
}

/** Чек: за что именно берём деньги и сколько выходит за порцию. */
function bill(c, total) {
  const least = Math.round(c.size.kg * 6), most = Math.round(c.size.kg * 8);
  $("#bill").innerHTML = priceLines(c).map(l => `<div><dt>${esc(l.group)}: ${esc(l.name.toLowerCase())}${l.how ? `<small>${esc(l.how)}</small>` : ""}</dt><dd class="num">${l.sum ? `${som(l.sum)} сом` : "включено"}</dd></div>`).join("")
    + `<div><dt>Надпись на торте</dt><dd class="num">бесплатно</dd></div><div class="all"><dt>Итого<small>${som(Math.round(total / most))}–${som(Math.round(total / least))} сом за порцию</small></dt><dd class="num">${som(total)} сом</dd></div>`;
}

function lettering() {
  const { cream, decor } = choice(), text = $("#b-text").value.trim();
  $("#near").classList.toggle("on", Boolean(text));
  icing($$(".lettering"), text, CREAMS[known(CREAMS, cream.key)][1], FREE[known(DECORS, decor.key)]);
}

/** Открывает конструктор с начинкой выбранного торта. */
export function startFrom(filling) {
  const o = store.data.options.find(x => x.group === "filling" && x.key === filling);
  if (o) { picked.filling = o.id; $(`#opt-${o.id}`).checked = true; update("filling"); }
  $("#builder").scrollIntoView();
}

export function initBuilder(notify) {
  $("#share").addEventListener("click", () => share(notify));
  $("#guestsBox").addEventListener("click", e => { const b = e.target.closest("button"); if (b) guests(Number(b.dataset.g)); });
  setPrice = counter($("#total"));
  $("#groups").addEventListener("change", e => { picked[e.target.name] = Number(e.target.value); if (e.target.name === "size") $("#guestsHint").textContent = ""; update(e.target.name); });
  let typing;
  $("#b-text").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(lettering, 90); });
  watch($("#builder"));
}
