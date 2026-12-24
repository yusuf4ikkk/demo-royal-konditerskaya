"""То, что видят поисковики: заголовки, разметка Schema.org и каталог прямо в HTML.

Витрину рисует JavaScript, но часть поисковиков и мессенджеров его не запускает. Поэтому в docs/index.html
лежат заготовки между метками <!--имя-->…<!--/имя-->. Их заполняет render(): на сервере при каждом
открытии страницы, а для GitHub Pages командой `manage.py export_site`.
"""
import hashlib
import json
import re
from base64 import b64encode
from urllib.parse import quote, urljoin

from django.utils.html import escape

from .pages import PAGES, build

PAGES_URL = "https://yusuf4ikkk.github.io/demo-royal-konditerskaya/"  # этот адрес записан в файлах docs/
START = 8  # сколько тортов на главной, столько же показывает docs/js/catalog.js
TITLE = "Торты на заказ в Манасе (Джалал-Абад) | Королевский пир"
INSTAGRAM = "https://www.instagram.com/korolevskiy_kg/"
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def money(n):
    return f"{n:,}".replace(",", "\u00a0")


def description(data):
    prices = [c["price"] for c in data["cakes"]]
    start = f" от {money(min(prices))} сом" if prices and not data["demo"] else ""
    return (f"Торты на заказ в Манасе (Джалал-Абад){start}: свадебные, праздничные, бенто, десерты и выпечка. "
            "Два магазина, доставка по городу. Заказ в WhatsApp.")


def opening(hours):
    """«Ежедневно, 9:00–20:00» → часы для поисковика. Другой график не угадываем."""
    m = re.fullmatch(r"ежедневно\D*(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})", hours.strip(), re.I)
    if not m:
        return {}
    h1, m1, h2, m2 = m.groups()
    return {"openingHoursSpecification": {"@type": "OpeningHoursSpecification", "dayOfWeek": DAYS,
                                          "opens": f"{h1:0>2}:{m1}", "closes": f"{h2:0>2}:{m2}"}}


def schema(data, base, page=""):
    c, prices = data["contacts"], [x["price"] for x in data["cakes"]]
    shop_id = f"{base}#bakery"

    def shop(i, p):
        return {
            "@type": "Bakery", "@id": shop_id if i == 0 else f"{shop_id}-{i + 1}", "name": "Королевский пир",
            "url": base, "image": f"{base}img/og.jpg", "logo": f"{base}img/logo.webp",
            **({"telephone": c["phone"].replace(" ", "")} if c["phone"] else {}),
            "address": {"@type": "PostalAddress", "streetAddress": p["address"], "addressLocality": "Манас",
                        "addressRegion": "Джалал-Абадская область", "addressCountry": "KG"},
            "areaServed": {"@type": "City", "name": "Манас", "alternateName": "Джалал-Абад"},
            "hasMap": "https://www.google.com/maps/search/?api=1&query=" + quote(p["map"]),
            "currenciesAccepted": "KGS", "sameAs": [INSTAGRAM], **opening(p["hours"]),
            **({"priceRange": f"{min(prices)}–{max(prices)} KGS"} if prices and not data["demo"] else {}),
        }

    graph = [{"@type": "WebSite", "@id": f"{base}#site", "url": base, "name": "Королевский пир", "inLanguage": "ru",
              "publisher": {"@id": shop_id}}]
    graph += [shop(i, p) for i, p in enumerate(c["points"])]
    # Придуманные цены и чужие фото поисковику не показываем: только настоящий каталог
    goods = [] if data["demo"] or page != "torty" else [x for x in data["cakes"] if not x["sample"]]
    if goods:
        graph.append({"@type": "ItemList", "name": "Каталог тортов", "itemListElement": [{
            "@type": "ListItem", "position": i, "item": {
                "@type": "Product", "name": x["name"], "description": x["filling"] or x["name"],
                "image": urljoin(base, x["photo"]), "url": f"{base}torty",
                "offers": {"@type": "Offer", "price": x["price"], "priceCurrency": "KGS", "url": f"{base}torty",
                           "availability": "https://schema.org/" + ("InStock" if x["status"] == "stock" else "PreOrder"),
                           "seller": {"@id": shop_id}}}} for i, x in enumerate(goods, 1)]})
    if page:
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Главная", "item": base},
            {"@type": "ListItem", "position": 2, "name": TEXTS[page][0].split(" | ")[0], "item": f"{base}{page}"}]})
    text = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)
    return text.replace("<", "\\u003c")  # название торта не сможет закрыть тег script


TEXTS = {  # адрес страницы: заголовок и описание
    "torty": ("Каталог тортов с ценами в Манасе (Джалал-Абад) | Королевский пир",
              "Все торты «Королевского пира» с ценами, весом и составом: свадебные, праздничные, бенто, десерты и выпечка."),
    "galereya": ("Фото тортов и выпечки | Галерея «Королевский пир», Манас",
                 "Настоящие фото тортов, бенто, десертов и магазина кондитерской «Королевский пир» в Манасе (Джалал-Абад)."),
}


def head(data, base, page=""):
    title, about = TEXTS.get(page, (TITLE, description(data)))
    about = escape(about)
    # Пока включена пометка «демо-версия», сайт закрыт от поиска и не соперничает со страницами кондитерской
    robots = "noindex" if data["demo"] else "index,follow,max-image-preview:large"
    return f"""
<title>{title}</title>
<meta name="description" content="{about}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{base}{page}">
<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="Королевский пир">
<meta property="og:url" content="{base}{page}">
<meta property="og:title" content="{escape(title.split(" | ")[0]) if page else "Королевский пир: торты на заказ в Манасе"}">
<meta property="og:description" content="{about}">
<meta property="og:image" content="{base}img/og.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Королевский торт с золотой короной">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{schema(data, base, page)}</script>
"""


def cards(data, limit=None):
    number = data["contacts"]["whatsapp"]

    def card(c):
        order = quote(f"Здравствуйте! Хочу заказать: {c['name']} ({c['weight']}, {money(c['price'])} сом).")
        alt = f"{c['name']}: {c['filling']}" if c["filling"] else c["name"]
        sample = '<small class="sample">пример</small>' if c["sample"] else ""
        return (f'<article class="item"><div class="ph dev drift"><img src="{escape(c["photo"])}" alt="{escape(alt)}" '
                f'width="900" height="1125" loading="lazy">{sample}</div>'
                f'<h3>{escape(c["name"])}</h3><p class="fill">{escape(c["filling"])}</p>'
                f'<span class="hr"></span><div class="row"><b class="num">{money(c["price"])} сом</b>'
                f'<span>{escape(c["weight"])}</span></div>'
                f'<a class="btn full" href="https://wa.me/{number}?text={order}" target="_blank" rel="noopener">'
                f'Заказать</a></article>')
    return "\n".join(card(c) for c in data["cakes"][:limit])


def all_photos(data):
    """Те же фото и тот же порядок, что в allPhotos() из docs/js/core.js."""
    found = {}
    cakes = [{"photo": c["photo"], "caption": c["name"]} for c in data["cakes"] if not c["sample"]]
    for p in data["gallery"] + data["about"]["photos"] + cakes:
        found.setdefault(p["photo"], p)
    return list(found.values())


# сетка галереи: копия SIZES из docs/js/core.js
SIZES = {
    1: [(1, 12, 6, 1, 12, 12)],
    2: [(1, 7, 6, 1, 7, 10), (8, 5, 6, 8, 5, 10)],
    3: [(1, 5, 6, 1, 12, 11), (6, 4, 6, 1, 7, 8), (10, 3, 6, 8, 5, 8)],
    4: [(1, 5, 6, 1, 12, 11), (6, 7, 3, 1, 6, 11), (6, 4, 3, 7, 6, 5), (10, 3, 3, 7, 6, 6)],
    5: [(1, 5, 7, 1, 12, 11), (6, 4, 3, 1, 7, 8), (10, 3, 4, 8, 5, 6), (6, 4, 4, 8, 5, 8),
        (10, 3, 3, 1, 7, 6)],
    6: [(10, 3, 4, 1, 7, 7), (6, 4, 3, 8, 5, 7), (10, 3, 5, 1, 6, 11), (6, 4, 6, 7, 6, 5),
        (1, 5, 6, 7, 6, 6), (1, 5, 3, 1, 12, 11)],
    7: [(1, 5, 7, 1, 12, 12), (6, 4, 4, 1, 7, 8), (10, 3, 6, 8, 5, 6), (6, 4, 6, 8, 5, 8),
        (10, 3, 4, 1, 7, 6), (1, 3, 3, 1, 5, 7), (4, 2, 3, 6, 7, 7)],
}


def photo_grid(n):
    """Места для n фото: то же, что photoGrid() в docs/js/core.js."""
    groups, places = -(-n // 7), []
    for g in range(groups):
        for x, w, h, mx, mw, mh in SIZES[n // groups + (g < n % groups)]:
            if g % 2:
                x, mx = 14 - x - w, 14 - mx - mw
            places.append((x, w, h, mx, mw, mh))
    return places


def photos(data):
    found = all_photos(data)
    return "".join(
        f'<li style="--d:span {h}/{x}/auto/span {w};--m:span {mh}/{mx}/auto/span {mw}">'
        f'<button type="button"><img src="{escape(p["photo"])}" alt="{escape(p["caption"])}" '
        f'width="720" height="900" loading="lazy"></button><p>{escape(p["caption"])}</p></li>'
        for p, (x, w, h, mx, mw, mh) in zip(found, photo_grid(len(found)), strict=True))


def contacts(data):
    c = data["contacts"]
    tel = "".join(x for x in c["phone"] if x.isdigit() or x == "+")
    rows = [f'<div><dt>Телефон</dt><dd><a href="tel:{tel}">{escape(c["phone"])}</a></dd></div>'] if tel else []
    rows += [f'<div><dt>Магазин</dt><dd>{escape(p["address"])}<span>{escape(p["hours"])}</span></dd></div>' for p in c["points"]]
    return "".join(rows)


def policy(html, api=""):
    """Content-Security-Policy: чужой скрипт на странице не запустится, свои встроенные узнаём по отпечатку."""
    inline = re.findall(r"<script(?: type=\"importmap\")?>(.*?)</script>", html, re.S)
    prints = " ".join(f"'sha256-{b64encode(hashlib.sha256(s.encode()).digest()).decode()}'" for s in inline)
    server = f" {api}" if api else ""
    return "; ".join([
        "default-src 'none'", f"script-src 'self' {prints}", "style-src 'self' 'unsafe-inline'",
        f"img-src 'self' data:{server}", "font-src 'self'", f"connect-src 'self'{server}",
        "frame-src https://maps.google.com https://www.google.com", "form-action 'self'", "base-uri 'none'"])


def put(html, name, content):
    a, b = f"<!--{name}-->", f"<!--/{name}-->"
    start, end = html.index(a) + len(a), html.index(b)
    return html[:start] + content + html[end:]


def render(index, data, base=PAGES_URL, api="", name="index.html"):
    """index: текст docs/index.html, name: какую страницу из него собрать."""
    page = PAGES[name][0] if name in PAGES else ""
    html = build(index, name) if page else index
    parts = {
        "seo": head(data, base, page),
        "cards": "\n" + cards(data, None if page else START) + "\n",
        "photos": photos(data),
        "contacts": contacts(data),
        "story": "".join(f"<p>{escape(p)}</p>" for p in re.split(r"\n\s*\n", data["about"]["text"]) if p.strip()),
        "csp": f'\n<meta http-equiv="Content-Security-Policy" content="{policy(html, api)}">\n',
    }
    for key, content in parts.items():
        if f"<!--{key}-->" in html:
            html = put(html, key, content)
    return html


def sitemap(data, base=PAGES_URL):
    def images(paths):
        return "".join(f"<image:image><image:loc>{escape(urljoin(base, p))}</image:loc></image:image>" for p in paths)

    urls = [("", ""), ("torty", images(c["photo"] for c in data["cakes"] if not c["sample"])),
            ("galereya", images(p["photo"] for p in all_photos(data)))]
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'
            + "".join(f"<url><loc>{base}{path}</loc>{pics}</url>" for path, pics in urls) + "</urlset>\n")


def robots(base=PAGES_URL):
    return f"User-agent: *\nDisallow: /admin/\nDisallow: /api/orders\n\nSitemap: {base}sitemap.xml\n"
