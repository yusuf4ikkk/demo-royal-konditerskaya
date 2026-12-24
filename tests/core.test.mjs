import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { photoGrid, allPhotos, cartLines, cartTotal, esc, formatPhone, monthGrid, openNow, quickDates, resolveCart, ringPlace, ruDate, som, tomorrow, validateOrder, waLink, wrap } from "../docs/js/core.js";
import { icon, iconNames } from "../docs/js/icons.js";

const now = new Date(2026, 11, 31, 23, 30);

test("завтра считается по местному времени и через границу года", () => {
  assert.equal(tomorrow(now), "2027-01-01");
  assert.equal(ruDate("2027-01-01"), "01.01.2027");
});

test("заказ проверяется до отправки", () => {
  const good = { name: "Айжан", phone: "0700 123 456", date: "2027-01-01" };
  assert.deepEqual(validateOrder(good, now), {});
  assert.deepEqual(Object.keys(validateOrder({ name: " ", phone: "12", date: "2026-12-31" }, now)), ["date", "name", "phone"]);
  assert.ok(validateOrder({ ...good, date: "" }, now).date);
});

test("числа, порции и ссылки", () => {
  assert.equal(som(1234567), "1\u00a0234\u00a0567");
  assert.equal(som(650), "650");
  assert.equal(waLink("996700123456", "а&б"), "https://wa.me/996700123456?text=%D0%B0%26%D0%B1");
});

test("текст из базы не становится разметкой", () => {
  assert.equal(/[<>"']/.test(esc(`<img src=x onerror="a('b')">`)), false);
});

test("все иконки из разметки и модулей существуют", async () => {
  const html = await readFile(new URL("../docs/index.html", import.meta.url), "utf8");
  for (const [, name] of html.matchAll(/data-icon="([^"]+)"/g)) assert.ok(iconNames.includes(name), name);
  for (const name of iconNames) assert.doesNotMatch(icon(name), /NaN|undefined/, name);
});

test("карусель замкнута в круг", () => {
  assert.equal(wrap(8, 9), -1); // последняя карточка стоит слева от первой
  assert.equal(wrap(-13, 9), -4);
  assert.deepEqual(ringPlace(0, 9), { angle: 0, far: 0, show: 1 });
  assert.equal(ringPlace(2.25, 9).angle, 90); // четверть круга: картина смотрит точно вбок
  assert.equal(ringPlace(4.5, 9).angle - ringPlace(-4.5, 9).angle, 360); // стык сзади без скачка
  assert.equal(ringPlace(12, 30).show, 0);
  assert.equal(ringPlace(1.5, 3).show, 0);
});

test("у всех модулей в index.html одна версия", async () => {
  const html = await readFile(new URL("../docs/index.html", import.meta.url), "utf8");
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  const files = (await readdir(new URL("../docs/js/", import.meta.url))).filter(f => f !== "main.js").sort();
  assert.deepEqual(Object.keys(imports).sort(), files.map(f => `./js/${f}`));
  assert.equal(new Set([...html.matchAll(/js\/\w+\.js\?(\d+)/g)].map(m => m[1])).size, 1);
});

const site = JSON.parse(await readFile(new URL("../docs/data.json", import.meta.url), "utf8"));
test("корзина считает свежие цены и пропускает исчезнувшие торты", () => {
  const [cake, other] = site.cakes;
  const rows = resolveCart([{ id: cake.id, qty: 2 }, { id: 9999, qty: 1 }, { options: [1, 5, 10, 14], qty: 1 }, { id: other.id, qty: 1 }, null], site);
  assert.deepEqual(rows.map(r => r.at), [0, 3]); // торты из прежнего конструктора тоже пропускаем
  assert.equal(cartTotal(rows), cake.price * 2 + other.price);
  assert.equal(cartLines(rows)[1], `2. ${other.name} (${other.weight}), 1 шт: ${som(other.price)} сом`);
});

test("часы работы считаются по времени Манаса", () => {
  assert.equal(openNow("Ежедневно, 9:00–20:00", new Date("2026-12-23T03:00:00Z")).open, true); // 9:00 в Манасе
  assert.equal(openNow("Ежедневно, 9:00–20:00", new Date("2026-12-23T14:00:00Z")).open, false); // 20:00
  assert.equal(openNow("Пн–Сб, 9:00–20:00"), null);
});

test("календарь начинается с понедельника", () => {
  const dec = monthGrid(2026, 12); // 1 декабря 2026 — вторник
  assert.deepEqual(dec.slice(0, 3), [null, "2026-12-01", "2026-12-02"]);
  assert.equal(dec.at(-1), "2026-12-31");
  assert.equal(monthGrid(2027, 2).filter(Boolean).length, 28);
  assert.equal(monthGrid(2027, 2)[0], "2027-02-01"); // понедельник
});

test("все картинки из разметки и каталога лежат на месте", async () => {
  const html = await readFile(new URL("../docs/index.html", import.meta.url), "utf8");
  const used = [...html.matchAll(/(?:src|href)="(img\/[^"]+)"/g)].map(m => m[1]).concat([...site.cakes, ...site.gallery, ...site.about.photos].map(x => x.photo), site.week?.photo || [], site.reviews.map(r => r.cake).filter(Boolean));
  for (const f of new Set(used)) assert.ok((await readFile(new URL(`../docs/${f}`, import.meta.url))).length > 500, f);
  assert.ok(!site.gallery.some(g => html.includes(`src="${g.photo}"`) && /logo/.test(g.photo)));
});

test("телефон, быстрые даты и адрес доставки", () => {
  assert.equal(formatPhone("0700123456"), "0700 123 456");
  assert.equal(formatPhone("+996700123456"), "+996 700 123 456");
  assert.equal(formatPhone("+79161234567"), "+79161234567");
  assert.equal(formatPhone("070"), "070");
  assert.deepEqual(quickDates(new Date(2026, 11, 23)).map(d => d[1]), ["2026-12-24", "2026-12-25", "2026-12-26"]);
  assert.equal(quickDates(new Date(2026, 11, 25)).length, 2); // суббота уже завтра
  const order = { name: "А", phone: "0700 123 456", date: "2027-01-01", way: "delivery", address: "" };
  assert.ok(validateOrder(order, now).address);
  assert.deepEqual(validateOrder({ ...order, address: "Ленина, 5" }, now), {});
});

test("в галерее только настоящие фото и без повторов", () => {
  const photos = allPhotos(site).map(p => p.photo);
  assert.ok(photos.length > 15);
  assert.equal(new Set(photos).size, photos.length);
  assert.ok(!photos.some(p => p.includes("stock-")));
  assert.equal(photos[0], site.gallery[0].photo);
});

test("галерея: сетка из разных размеров без дыр при любом числе фото", () => {
  for (let n = 1; n < 80; n++) {
    const places = photoGrid(n);
    assert.equal(places.length, n);
    for (const from of [0, 3]) {
      const ends = Array(12).fill(0);
      for (const p of places) {
        const [x, w, h] = p.slice(from, from + 3), under = ends.slice(x - 1, x - 1 + w);
        assert.ok(under.length === w && new Set(under).size === 1, `${n}: фото не встаёт ровно`);
        ends.fill(under[0] + h, x - 1, x - 1 + w);
      }
      assert.equal(new Set(ends).size, 1, `${n}: неровный низ`);
    }
  }
});
