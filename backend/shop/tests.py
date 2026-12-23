import datetime as dt
import io
import json
import tempfile

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image

from .models import BuilderOption, Cake, GalleryPhoto, Order, SiteSettings, wa_digits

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

    def test_order_price_is_counted_by_server(self):
        ids = [BuilderOption.objects.get(group=g, key=k, **x).id for g, k, x in
               [("size", "", {"kg": 2}), ("filling", "honey", {}), ("cream", "ganache", {}), ("decor", "crown", {})]]
        r = self.order(options=ids, total=1, cake="Конструктор")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r["Access-Control-Allow-Origin"], ORIGIN)
        self.assertEqual(Order.objects.get().total, 2 * (1000 + 200) + 900)

    def test_cart_order(self):
        ids = [BuilderOption.objects.get(group=g, **x).id for g, x in
               [("size", {"kg": 1}), ("filling", {"key": "honey"}), ("cream", {"key": "cheese"}), ("decor", {"key": "minimal"})]]
        cake = Cake.objects.get(name="Зебра")
        r = self.order(items=[{"id": cake.id, "qty": 2, "price": 1}, {"options": ids, "text": "Ура", "qty": 1}])
        self.assertEqual(r.status_code, 201)
        o = Order.objects.get()
        self.assertEqual((o.total, o.cake), (2 * 1500 + 1150, "Зебра ×2, Свой торт, 1 кг"))
        self.assertIn("надпись «Ура»", o.details)
        for bad in ([], [{}], "x", [{"id": cake.id, "qty": 0}], [{"id": 999, "qty": 1}], [{"options": [1], "qty": 1}], [None]):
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
        for u in ("", "cakes/", "cakes/new/", "gallery/", "more/", "more/contacts/", "more/prices/", "more/reviews/"):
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
                 "gallery/new/", "more/", "more/promo/", "more/contacts/", "more/about/", "more/prices/",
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

    def test_prices_form(self):
        self.login()
        opts = list(BuilderOption.objects.all())
        data = {"form-TOTAL_FORMS": len(opts), "form-INITIAL_FORMS": len(opts)}
        for i, o in enumerate(opts):
            data |= {f"form-{i}-id": o.id, f"form-{i}-name": o.name, f"form-{i}-price": o.price + 10, f"form-{i}-active": "on"}
        self.assertRedirects(self.client.post("/admin/more/prices/", data), "/admin/more/")
        self.assertEqual(BuilderOption.objects.get(pk=opts[0].pk).price, opts[0].price + 10)

    def test_phone_digits(self):
        self.assertEqual([wa_digits(x) for x in ("0700123456", "700 123 456", "+996 700 123-456")], ["996700123456"] * 3)

    def test_site_files(self):
        for u in ("/", "/js/main.js", "/styles.css", "/config.js", "/icon.png"):
            self.assertEqual(self.client.get(u).status_code, 200, u)
        self.assertIn(self.client.get("/../backend/manage.py").status_code, (404,))
