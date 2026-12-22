import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { cakePrice, esc, portions, ruDate, som, tomorrow, validateOrder, waLink } from "../docs/js/core.js";
import { icon, iconNames } from "../docs/js/icons.js";

const now = new Date(2026, 11, 31, 23, 30);

test("цена конструктора совпадает с формулой сервера", () => {
  const o = { size: { kg: 2, price: 0 }, filling: { price: 1000 }, cream: { price: 200 }, decor: { price: 900 } };
  assert.equal(cakePrice(o), 3300); // то же число проверяет backend/shop/tests.py
  assert.equal(cakePrice({ ...o, size: { kg: 1.5, price: 100 } }), 2800);
});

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
  assert.equal(portions(2), "12–16 порций");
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
