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

PAGES_URL = "https://yusuf4ikkk.github.io/demo-royal-konditerskaya/"  # этот адрес записан в файлах docs/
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


def schema(data, base):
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
    goods = [] if data["demo"] else [x for x in data["cakes"] if not x["sample"]]
    if goods:
        graph.append({"@type": "ItemList", "name": "Каталог тортов", "itemListElement": [{
            "@type": "ListItem", "position": i, "item": {
                "@type": "Product", "name": x["name"], "description": x["filling"] or x["name"],
                "image": urljoin(base, x["photo"]), "url": f"{base}#catalog",
                "offers": {"@type": "Offer", "price": x["price"], "priceCurrency": "KGS", "url": f"{base}#catalog",
                           "availability": "https://schema.org/" + ("InStock" if x["status"] == "stock" else "PreOrder"),
                           "seller": {"@id": shop_id}}}} for i, x in enumerate(goods, 1)]})
    text = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False)
    return text.replace("<", "\\u003c")  # название торта не сможет закрыть тег script


def head(data, base):
    about = escape(description(data))
    # Пока включена пометка «демо-версия», сайт закрыт от поиска и не соперничает со страницами кондитерской
    robots = "noindex" if data["demo"] else "index,follow,max-image-preview:large"
    return f"""
<title>{TITLE}</title>
<meta name="description" content="{about}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{base}">
<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="Королевский пир">
<meta property="og:url" content="{base}">
<meta property="og:title" content="Королевский пир: торты на заказ в Манасе">
<meta property="og:description" content="{about}">
<meta property="og:image" content="{base}img/og.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Королевский торт с золотой короной">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{schema(data, base)}</script>
"""


def cards(data):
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
    return "\n".join(card(c) for c in data["cakes"])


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


def render(html, data, base=PAGES_URL, api=""):
    html = put(html, "seo", head(data, base))
    html = put(html, "cards", "\n" + cards(data) + "\n")
    html = put(html, "contacts", contacts(data))
    html = put(html, "story", "".join(f"<p>{escape(p)}</p>" for p in re.split(r"\n\s*\n", data["about"]["text"]) if p.strip()))
    return put(html, "csp", f'\n<meta http-equiv="Content-Security-Policy" content="{policy(html, api)}">\n')


def sitemap(data, base=PAGES_URL):
    photos = [x["photo"] for x in data["cakes"] if not x["sample"]] + [g["photo"] for g in data["gallery"]]
    images = "".join(f"<image:image><image:loc>{escape(urljoin(base, p))}</image:loc></image:image>"
                     for p in dict.fromkeys(photos))
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            f'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"><url><loc>{base}</loc>{images}</url></urlset>\n')


def robots(base=PAGES_URL):
    return f"User-agent: *\nDisallow: /admin/\nDisallow: /api/orders\n\nSitemap: {base}sitemap.xml\n"
