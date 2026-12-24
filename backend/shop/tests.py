import datetime as dt
import io
import json
import re
import tempfile
import time
from unittest import mock

from django.conf import settings
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image

from royal.settings import find_database

from . import seo
from .api import hit, hits
from .models import Cake, GalleryPhoto, Order, SiteSettings, StoredFile, wa_digits
from .pages import PAGES
from .seo import policy

ORIGIN = "https://yusuf4ikkk.github.io"


def png(w=3000, h=2000):
    b = io.BytesIO()
    Image.new("RGB", (w, h), "red").save(b, "PNG")
    return SimpleUploadedFile("a.png", b.getvalue(), "image/png")


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
                   MEDIA_ROOT=tempfile.mkdtemp(), SITE_ORIGINS=[ORIGIN], SECURE_SSL_REDIRECT=False)
class ShopTests(TestCase):
    def setUp(self):
        cache.clear()
        call_command("seed", stdout=io.StringIO())
        User.objects.create_user("baker", password="tort-na-zakaz-7")

    def order(self, **kw):
        data = {"name": "Айжан", "phone": "0700 123 456",
                "date": str(timezone.localdate() + dt.timedelta(days=3)), **kw}
        return self.client.post("/api/orders", json.dumps(data), "application/json", headers={"origin": ORIGIN})

    def site(self):
        return self.client.get("/api/site").json()

    def login(self):
        self.assertTrue(self.client.login(username="baker", password="tort-na-zakaz-7"))

    def test_hidden_cake_and_live_price(self):
        c = Cake.objects.get(name="Зебра")
        self.login()
        r = self.client.post(f"/admin/cakes/{c.id}/", {"name": "Зебра", "price": 2100, "weight": "2 кг",
                             "filling": "Мёд", "category": "cake", "status": "stock"})
        self.assertRedirects(r, "/admin/cakes/")
        self.assertTrue(next(x for x in self.site()["cakes"] if x["id"] == 41)["sample"])
        self.assertEqual([x["price"] for x in self.site()["cakes"] if x["id"] == c.id], [2100])
        Cake.objects.filter(pk=c.pk).update(status="hidden")
        self.assertNotIn(c.id, [x["id"] for x in self.site()["cakes"]])

    def test_new_cake_photo_is_shrunk(self):
        self.login()
        base = {"name": "Новый", "price": 1000, "weight": "1 кг", "filling": "x", "category": "dessert", "status": "order"}
        self.assertContains(self.client.post("/admin/cakes/new/", base), "Добавьте фото торта")
        self.client.post("/admin/cakes/new/", {**base, "photo": png()})
        c = Cake.objects.get(name="Новый")
        self.assertEqual((c.photo.width, c.photo.name[-5:]), (1400, ".webp"))
        first = self.site()["cakes"][0]
        self.assertEqual(first["name"], "Новый")
        self.assertTrue(first["photo"].startswith("http://testserver/media/photos/"))
        self.assertTrue(c.photo.storage.exists(c.photo.name))

    def test_bad_photo_is_explained(self):
        self.login()
        r = self.client.post("/admin/gallery/new/", {"photo": SimpleUploadedFile("a.jpg", b"not a photo")})
        self.assertContains(r, "Не получилось открыть фото")
        n = GalleryPhoto.objects.count()
        self.client.post("/admin/gallery/new/", {"photo": png(100, 100), "caption": "Тест"})
        self.assertEqual(GalleryPhoto.objects.count(), n + 1)

    def test_cart_order(self):
        cake = Cake.objects.get(name="Зебра")
        r = self.order(items=[{"id": cake.id, "qty": 2, "price": 1}, {"id": 41, "qty": 1}])
        self.assertEqual(r["Access-Control-Allow-Origin"], ORIGIN)
        self.assertEqual(r.status_code, 201)
        o = Order.objects.get()
        self.assertEqual((o.total, o.cake), (2 * 1500 + 9800, "Зебра ×2, Свадебный «Ранункулюс»"))
        self.assertIn("Зебра (1,5 кг), 2 шт: 3000 сом", o.details)
        for bad in ([], [{}], "x", [{"id": cake.id, "qty": 0}], [{"id": 999, "qty": 1}],
                    [{"options": [1, 5, 10, 14], "qty": 1}], [None]):
            self.assertEqual(self.order(items=bad).status_code, 400, bad)

    def test_order_validation(self):
        today = str(timezone.localdate())
        for bad in ({"name": ""}, {"phone": "12"}, {"date": today}, {"date": "x"}):
            self.assertEqual(self.order(**bad).status_code, 400, bad)
        self.assertEqual(self.client.post("/api/orders", "[1]", "application/json").status_code, 400)
        self.assertEqual(self.client.post("/api/orders", "{}", "application/json",
                                          headers={"origin": "https://evil.example"}).status_code, 403)
        self.order(website="spam")
        self.assertEqual(Order.objects.count(), 0)

    def test_order_flood_is_limited(self):
        codes = [self.order().status_code for _ in range(12)]
        self.assertEqual(codes, [201] * 10 + [429] * 2)

    def test_panel_needs_login_everywhere(self):
        for u in ("", "cakes/", "cakes/new/", "gallery/", "more/", "more/contacts/", "more/reviews/"):
            self.assertRedirects(self.client.get("/admin/" + u), f"/admin/login/?next=/admin/{u}")
        self.assertEqual(self.client.post("/admin/cakes/1/delete/").status_code, 302)
        self.assertEqual(Cake.objects.count(), 25)

    def test_login_is_locked_after_many_tries(self):
        for _ in range(8):
            self.client.post("/admin/login/", {"username": "baker", "password": "no"})
        r = self.client.post("/admin/login/", {"username": "baker", "password": "tort-na-zakaz-7"})
        self.assertEqual(r.status_code, 429)

    def test_all_pages_open_and_status_moves(self):
        self.order(cake="<script>alert(1)</script>")
        self.login()
        o = Order.objects.get()
        pages = ["", "?status=done", f"orders/{o.id}/", "cakes/", f"cakes/{Cake.objects.first().id}/", "gallery/",
                 "gallery/new/", "more/", "more/promo/", "more/contacts/", "more/about/",
                 "more/reviews/", "more/reviews/new/", "password/"]
        for u in pages:
            r = self.client.get("/admin/" + u)
            self.assertEqual(r.status_code, 200, u)
            self.assertNotContains(r, "<script>alert")
        for s in ("accepted", "ready", "done"):
            self.client.post(f"/admin/orders/{o.id}/status/", {"status": s})
            o.refresh_from_db()
            self.assertEqual(o.status, s)

    def test_week_cake_switch_and_contacts(self):
        self.login()
        self.assertTrue(self.site()["week"]["sample"])
        other = {"week_on": "on", "week_cake": Cake.objects.get(name="Зебра").id}
        self.client.post("/admin/more/promo/", other)
        self.assertEqual(self.site()["week"]["photo"], "")
        self.client.post("/admin/more/promo/", {**other, "week_photo": png()})
        self.assertIn("/media/week/", self.site()["week"]["photo"])
        self.client.post("/admin/more/promo/", {"promo_on": "on", "promo_title": "Скидка", "promo_text": "До пятницы"})
        d = self.site()
        self.assertIsNone(d["week"])
        self.assertEqual(d["promo"]["title"], "Скидка")
        self.client.post("/admin/more/contacts/", {"whatsapp": "0700 123 456", "phone": "", "address": "А",
                         "map_query": "Б", "hours": "В", "delivery": "Г"})
        self.assertEqual(self.site()["contacts"]["whatsapp"], "996700123456")
        self.assertFalse(SiteSettings.load().demo_note)
        self.assertEqual(self.site()["contacts"]["points"], [{"address": "А", "hours": "В", "map": "Б"}])

    def test_reviews_photos_and_delivery(self):
        d = self.site()
        self.assertTrue(all(r["source"].startswith("https://www.instagram.com/korolevskiy_kg/") for r in d["reviews"]))
        self.assertEqual((len(d["contacts"]["points"]), len(d["about"]["photos"])), (2, 3))
        self.assertFalse({p["photo"] for p in d["about"]["photos"]} & {p["photo"] for p in d["gallery"]})
        self.login()
        self.client.post("/admin/more/reviews/new/", {"name": "Айжан", "text": "Вкусно", "rating": 5,
                         "date": "2026-12-20", "photo": png(200, 200), "visible": "on"})
        r = self.site()["reviews"][0]
        self.assertIn("/media/photos/", r["cake"])
        self.assertEqual((r["rating"], r["date"]), (5, "2026-12-20"))
        self.order(delivery="Доставка: Ленина, 5")
        self.assertContains(self.client.get(f"/admin/orders/{Order.objects.get().id}/"), "Доставка: Ленина, 5")

    def test_photos_can_live_in_database(self):
        db = {"default": {"BACKEND": "shop.storage.DatabaseStorage"},
              "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
        self.login()
        with override_settings(STORAGES=db):
            self.client.post("/admin/gallery/new/", {"photo": png(300, 200), "caption": "В базе"})
            self.client.post("/admin/gallery/new/", {"photo": png(300, 200), "caption": "Лишнее"})
            names = list(StoredFile.objects.values_list("name", flat=True))
            self.assertEqual(len(set(names)), 2)
            r = self.client.get(f"/media/{GalleryPhoto.objects.get(caption='В базе').photo.name}")
            self.assertEqual((r.status_code, r["Content-Type"], r.content[:4]), (200, "image/webp", b"RIFF"))
            GalleryPhoto.objects.get(caption="Лишнее").delete()
            call_command("deploy", stdout=io.StringIO())
            self.assertEqual(StoredFile.objects.count(), 1)
        for bad in ("/media/нет.webp", "/media/../royal/settings.py"):
            self.assertIn(self.client.get(bad).status_code, (400, 404), bad)

    def test_first_admin_from_environment(self):
        User.objects.all().delete()
        for env in ({}, {"ADMIN_LOGIN": "a", "ADMIN_PASSWORD": "123"}):
            with mock.patch.dict("os.environ", env), self.assertRaises(CommandError):
                call_command("deploy", stdout=io.StringIO())
        with mock.patch.dict("os.environ", {"ADMIN_LOGIN": "konditer", "ADMIN_PASSWORD": "tort-na-zakaz-7"}):
            call_command("deploy", stdout=io.StringIO())
        self.assertTrue(self.client.login(username="konditer", password="tort-na-zakaz-7"))

    @override_settings(SETUP_NEEDED=True)
    def test_site_opens_before_database_is_connected(self):
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertContains(self.client.get("/admin/"), "Storage", status_code=503)

    def test_lock_period_does_not_shrink(self):
        for _ in range(3):
            hit("k", 900)
        n, until = hits("k")
        self.assertEqual(n, 3)
        self.assertGreater(until - time.time(), 890)

    def test_database_is_found_with_prefix(self):
        url = "postgresql://u:p@host/db"
        self.assertEqual(find_database({"ROYAL_DATABASE_URL": url, "ROYAL_DATABASE_URL_UNPOOLED": "postgres://x"}), url)
        self.assertEqual(find_database({"DATABASE_URL": url, "A_DATABASE_URL": "postgres://x"}), url)
        self.assertEqual(find_database({"ROYAL_AWS_REGION": "x", "DATABASE_URL": ""}), "")

    def test_phone_digits(self):
        self.assertEqual([wa_digits(x) for x in ("0700123456", "700 123 456", "+996 700 123-456")], ["996700123456"] * 3)

    def test_search_engines_see_catalog(self):
        s = SiteSettings.load()
        Cake.objects.filter(name="Зебра").update(name="Зебра</script><b>")
        html = self.client.get("/").content.decode()
        self.assertIn('content="noindex"', html)
        self.assertNotIn('"Product"', self.client.get("/torty").content.decode())  # цены пока придуманные
        self.assertIn('href="http://testserver/"', html)
        self.assertIn("Джалал-Абад", html)
        self.assertNotIn("</script><b>", html)
        s.demo_note = False
        s.save()
        html = self.client.get("/").content.decode()
        self.assertIn("index,follow", html)
        graph = json.loads(re.search(r'ld\+json">(.*?)</script>', html)[1])["@graph"]
        self.assertEqual([x["@type"] for x in graph], ["WebSite", "Bakery", "Bakery"])
        html = self.client.get("/torty").content.decode()
        self.assertIn('"Product"', html)
        self.assertIn('rel="canonical" href="http://testserver/torty"', html)
        self.assertEqual(graph[1]["openingHoursSpecification"]["opens"], "08:00")
        self.assertIn("http://testserver/sitemap.xml", self.client.get("/robots.txt").content.decode())
        self.assertContains(self.client.get("/sitemap.xml"), "<loc>http://testserver/</loc>")

    def test_photo_grid_matches_the_script(self):
        script = (settings.BASE_DIR.parent / "docs/js/core.js").read_text(encoding="utf-8")
        table = json.loads(script.split("export const SIZES = ", 1)[1].split(";", 1)[0])
        self.assertEqual({int(n): [tuple(p) for p in places] for n, places in table.items()}, seo.SIZES)

    def test_saved_page_is_up_to_date(self):
        """После правок встроенных скриптов нужен export_site, иначе браузер их не запустит."""
        api = re.search(r'^window\.ROYAL_API = "(https://[^"/]+)"', (settings.SITE_DIR / "config.js").read_text("utf-8"), re.M)
        for name in ("index.html", *PAGES):
            html = (settings.SITE_DIR / name).read_text("utf-8")
            self.assertIn(policy(html, api[1] if api else ""), html, name)

    def test_separate_pages(self):
        cakes, home = self.client.get("/torty").content.decode(), self.client.get("/").content.decode()
        self.assertEqual((cakes.count('class="item"'), home.count('class="item"')), (25, 8))
        self.assertIn('href="torty" aria-current="page"', cakes)
        self.assertNotRegex(cakes, r'href="#(?!catalog)\w+"')  # ссылки на разделы ведут на главную
        photos = self.client.get("/galereya").content.decode()
        self.assertNotIn("stock-", photos.split("<main>")[1].split("</main>")[0])  # чужих фото в галерее нет
        self.assertGreater(photos.count("<li style="), 15)
        self.assertRedirects(self.client.get("/torty/"), "/torty", status_code=301)

    def test_security_headers(self):
        self.login()
        r = self.client.get("/admin/")
        self.assertIn("script-src 'self';", r["Content-Security-Policy"])
        self.assertIn("no-store", r["Cache-Control"])
        self.assertIn("noindex", r["X-Robots-Tag"])
        r = self.client.get("/")
        self.assertIn("frame-ancestors 'none'", r["Content-Security-Policy"])
        self.assertEqual((r["X-Frame-Options"], r["X-Content-Type-Options"]), ("DENY", "nosniff"))
        self.assertIn("camera=()", r["Permissions-Policy"])

    def test_site_files(self):
        for u in ("/", "/js/main.js", "/styles.css", "/config.js", "/icon.png"):
            self.assertEqual(self.client.get(u).status_code, 200, u)
        self.assertIn(self.client.get("/../backend/manage.py").status_code, (404,))
