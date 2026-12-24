# ruff: noqa: E501
"""Отдельные страницы сайта: /torty и /galereya.

Шапка, подвал, корзина и скрипты у всех страниц общие и лежат в docs/index.html.
Здесь только середина страницы, поэтому правка шапки сразу попадает везде.
"""
import re

MARK = "<!--{0}--><!--/{0}-->"

TORTY = f"""<main>
<header class="page-head"><div class="in"><a href="./">На главную</a><h1>Все торты и десерты</h1>
<p>Нажмите на фото, чтобы рассмотреть. Заказывайте хотя бы за день, а торты «в наличии» можно забрать сегодня.</p></div></header>
<section class="catalog" id="catalog" aria-label="Каталог">
  <div class="in">
    <p class="demo-note" data-demo="prices" hidden>Цены и вес пока для примера. Фото с пометкой «пример» показывают идею, не нашу работу.</p>
    <div class="filters" id="filters" role="group" aria-label="Категории тортов"></div>
    <div class="sort"><label for="sort">Показать сначала</label><select id="sort"><option value="">Популярные</option>\
<option value="cheap">Подешевле</option><option value="dear">Подороже</option></select></div>
    <div class="cards" id="cards" aria-live="polite">{MARK.format("cards")}</div>
  </div>
</section>
<section class="page-end"><div class="in"><h2>Нужен свой торт?</h2><p>Расскажите про праздник, а вес, начинку и цену подберём вместе.</p>
<div class="btns"><a class="btn full" href="./#oform">Заказать торт</a><a class="btn ghost" href="galereya">Смотреть галерею</a></div></div></section>
</main>"""

GALEREYA = f"""<main>
<header class="page-head"><div class="in"><a href="./">На главную</a><h1>Галерея</h1>
<p>Здесь только настоящие фото: наши торты, выпечка и магазин. Нажмите на любое, чтобы открыть крупно.</p></div></header>
<section class="photos-page" id="gallery" aria-label="Фото"><div class="in"><ul class="photos" id="photos">{MARK.format("photos")}</ul></div></section>
<section class="page-end"><div class="in"><h2>Понравился торт?</h2><p>Выберите такой же в каталоге или напишите, какой хотите.</p>
<div class="btns"><a class="btn full" href="torty">Открыть каталог</a><a class="btn ghost" href="./#oform">Заказать свой</a></div></div></section>
</main>"""

# файл: (адрес, середина страницы, какой раздел меню отметить)
PAGES = {"torty.html": ("torty", TORTY, "catalog"), "galereya.html": ("galereya", GALEREYA, "gallery")}
SECTIONS = {"top": "./", "catalog": "torty", "gallery": "galereya"}


def build(index, name):
    """Собирает страницу из общей шапки и подвала главной и своей середины."""
    address, main, current = PAGES[name]
    before, rest = index.split("<main>", 1)
    after = rest.split("</main>", 1)[1]
    before = re.sub(r'<link rel="preload" as="image"[^>]*hero\.webp[^>]*>\n', "", before)
    before = before.replace("<body>", f'<body data-page="{address}">').replace(
        '<a class="skip" href="#catalog">К каталогу</a>', f'<a class="skip" href="#{current}">К содержанию</a>')

    def link(m):
        here = ' aria-current="page"' if m[1] == current else ""
        return f'href="{SECTIONS.get(m[1], f"./#{m[1]}")}"{here}'

    head, menu = before.split('<header class="site"', 1)
    menu, after = (re.sub(r'href="#(\w+)"', link, part) for part in (menu, after))
    return f'{head}<header class="site"{menu}{main}{after}'
