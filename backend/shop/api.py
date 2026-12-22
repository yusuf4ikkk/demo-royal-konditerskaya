"""Открытое API витрины: чтение содержимого сайта и приём заказов."""
import datetime as dt
import json

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from .models import BuilderOption, GalleryPhoto, Order, Review, SiteSettings, public_cakes, wa_digits


def client_ip(request):
    # Последний адрес дописывает наш прокси, остальные клиент может подделать
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return fwd.split(",")[-1].strip() if fwd else request.META.get("REMOTE_ADDR", "")


def hit(key, seconds):
    """Счётчик обращений за период, возвращает номер текущего."""
    cache.add(key, 0, seconds)
    try:
        return cache.incr(key)
    except ValueError:
        return 1


def cors(request, response):
    origin = request.headers.get("Origin")
    if origin in settings.SITE_ORIGINS:
        response["Access-Control-Allow-Origin"] = origin
        response["Access-Control-Allow-Headers"] = "Content-Type"
        response["Access-Control-Allow-Methods"] = "GET, POST"
    response["Vary"] = "Origin"
    return response


def site_data(url=lambda u: u):
    s = SiteSettings.load()

    def img(f):
        return url(f.url) if f else ""

    def src(o):
        # стартовые картинки лежат рядом с витриной, загруженные отдаёт Django
        return url(o.src) if o.photo else o.src.lstrip("/")

    cakes = [{
        "id": c.id, "name": c.name, "price": c.price, "weight": c.weight, "filling": c.filling,
        "category": c.category, "status": c.status, "photo": src(c), "builder": c.builder_filling,
    } for c in public_cakes()]
    week = next((c["id"] for c in cakes if s.week_on and c["id"] == s.week_cake_id), None)
    return {
        "cakes": cakes,
        "options": [{"id": o.id, "group": o.group, "key": o.key, "name": o.name,
                     "kg": float(o.kg or 0), "price": o.price} for o in BuilderOption.objects.filter(active=True)],
        "gallery": [{"photo": src(g), "caption": g.caption} for g in GalleryPhoto.objects.all()],
        "reviews": [{"name": r.name, "text": r.text, "client": img(r.client_photo), "cake": img(r.cake_photo)}
                    for r in Review.objects.filter(visible=True)],
        "week": {"cake": week, "text": s.week_text} if week else None,
        "promo": {"title": s.promo_title, "text": s.promo_text} if s.promo_on and s.promo_title else None,
        "contacts": {"phone": s.phone, "whatsapp": wa_digits(s.whatsapp), "address": s.address,
                     "map": s.map_query, "hours": s.hours, "delivery": s.delivery},
        "about": {"text": s.about, "baker": s.baker_name, "bakerPhoto": img(s.baker_photo),
                  "kitchenPhoto": img(s.kitchen_photo)},
        "demo": s.demo_note,
    }


def site(request):
    r = JsonResponse(site_data(request.build_absolute_uri), json_dumps_params={"ensure_ascii": False})
    r["Cache-Control"] = "no-cache"
    return cors(request, r)


def config_js(request):
    """Когда витрину отдаёт сам Django, API находится на том же домене."""
    return HttpResponse('window.ROYAL_API = "";\n', content_type="text/javascript")


def builder_total(ids):
    """Цену конструктора считает сервер: присланной из браузера сумме доверять нельзя."""
    if not isinstance(ids, list) or len(ids) > 8 or not all(type(i) is int for i in ids):
        return None
    opts = {o.group: o for o in BuilderOption.objects.filter(active=True, id__in=ids)}
    if set(opts) != {"size", "filling", "cream", "decor"}:
        return None
    kg = opts["size"].kg or 0
    total = kg * (opts["filling"].price + opts["cream"].price) + opts["decor"].price + opts["size"].price
    return int(total)


@csrf_exempt
def create_order(request):
    if request.method == "OPTIONS":
        return cors(request, HttpResponse(status=204))
    if request.method != "POST":
        return HttpResponse(status=405)

    def fail(text, status=400):
        return cors(request, JsonResponse({"error": text}, status=status))

    origin = request.headers.get("Origin")
    if origin and origin not in settings.SITE_ORIGINS and origin != f"{request.scheme}://{request.get_host()}":
        return fail("Заказ отправлен с чужого сайта", 403)
    if len(request.body) > 10_000:
        return fail("Слишком длинный заказ")
    try:
        data = json.loads(request.body)
        assert isinstance(data, dict)
    except (ValueError, AssertionError):
        return fail("Не удалось прочитать заказ")
    if data.get("website"):  # невидимое поле заполняют только роботы
        return cors(request, JsonResponse({"ok": True}))

    def text(key, limit):
        return str(data.get(key) or "").replace("\x00", "").strip()[:limit]

    name, phone = text("name", 60), text("phone", 30)
    if not name:
        return fail("Укажите имя")
    if not 9 <= sum(c.isdigit() for c in phone) <= 15:
        return fail("Проверьте номер телефона")
    try:
        date = dt.date.fromisoformat(text("date", 10))
    except ValueError:
        return fail("Укажите дату праздника")
    today = timezone.localdate()
    if not today < date <= today + dt.timedelta(days=730):
        return fail("Мы готовим торт за 24 часа: выберите дату начиная с завтрашней")
    if hit(f"order:{client_ip(request)}", 3600) > 10:
        return fail("Слишком много заказов подряд, напишите нам в WhatsApp", 429)

    cake, total = text("cake", 120), None
    if data.get("options"):
        total = builder_total(data["options"])
    elif type(data.get("cake_id")) is int:
        found = public_cakes().filter(id=data["cake_id"]).first()
        if found:
            cake, total = found.name, found.price
    order = Order.objects.create(name=name, phone=phone, date=date, cake=cake, total=total,
                                 details=text("details", 600), occasion=text("occasion", 60),
                                 budget=text("budget", 60))
    return cors(request, JsonResponse({"ok": True, "number": order.id}, status=201))
