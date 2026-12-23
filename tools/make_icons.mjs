// Собирает docs/js/icons.js и иконки админки из готовой библиотеки Hugeicons (лицензия MIT).
//   npm pack @iconify-json/hugeicons && tar xzf iconify-json-hugeicons-*.tgz
//   node tools/make_icons.mjs package/icons.json
import { readFileSync, writeFileSync } from "node:fs";

const lib = JSON.parse(readFileSync(process.argv[2], "utf8")).icons;
const root = new URL("../", import.meta.url);

/** Имя на сайте → имя в библиотеке. Чтобы сменить иконку, поменяйте правую часть и запустите скрипт. */
const SITE = {
  crown: "crown-02", cake: "cake", instagram: "instagram", star: "star", wedding: "wedding", birthday: "birthday-cake", croissant: "croissant", route: "directions-01", card: "credit-card", slice: "cheese-cake-01", cupcake: "cupcake-02",
  honey: "honey-01", chocolate: "chocolate", napoleon: "layers-01", fruit: "orange", nut: "nut",
  berries: "cherry", rose: "rose",
  bag: "shopping-bag-02", share: "share-08", guests: "user-group", user: "user", phone: "call", calendar: "calendar-03",
  gift: "gift", wallet: "wallet-01", pen: "quill-write-01", pin: "location-01", clock: "clock-01", chat: "whatsapp",
  truck: "delivery-truck-01", zoom: "arrow-expand-01",
  left: "arrow-left-01", right: "arrow-right-01", down: "arrow-down-01", close: "cancel-01", play: "play", pause: "pause",
};
const PANEL = {
  orders: "invoice-03", cakes: "cake", add: "add-01", gallery: "image-02", more: "menu-01", back: "arrow-left-01",
  promo: "crown-02", prices: "tag-01", contacts: "location-01", about: "user", reviews: "comment-01", password: "square-lock-password",
  site: "link-square-02", logout: "logout-03",
};

/** Цвет и толщину задаёт CSS, поэтому из разметки библиотеки их убираем. */
const body = name => {
  if (!lib[name]) throw new Error(`В библиотеке нет иконки ${name}`);
  return lib[name].body.replace(/ (fill="none"|stroke="currentColor"|stroke-width="1\.5"|stroke-linecap="round"|stroke-linejoin="round")/g, "")
    .replace(/^<g>(.*)<\/g>$/, "$1");
};

const file = new URL("docs/js/icons.js", root), old = readFileSync(file, "utf8");
const shapes = Object.entries(SITE).map(([k, v]) => `  ${k}: '${body(v)}',`).join("\n");
writeFileSync(file, old.replace(/\/\* набор \*\/[\s\S]*?\/\* конец набора \*\//, `/* набор */\nconst SHAPES = {\n${shapes}\n};\n/* конец набора */`));
for (const [k, v] of Object.entries(PANEL)) {
  writeFileSync(new URL(`backend/shop/templates/panel/icons/${k}.svg`, root), `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${body(v)}</svg>`);
}
console.log(Object.keys(SITE).length, "иконок сайта,", Object.keys(PANEL).length, "админки");
