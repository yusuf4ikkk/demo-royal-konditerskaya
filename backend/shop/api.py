"""Открытое API витрины: чтение содержимого сайта и приём заказов."""
import datetime as dt
import json
import time

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from .models import GalleryPhoto, Order, Review, SiteSettings, public_cakes, wa_digits


def client_ip(request):
    # Последний адрес дописывает наш прокси, остальные клиент может подделать
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return fwd.split(",")[-1].strip() if fwd else request.META.get("REMOTE_ADDR", "")


def hits(key):
    """Сколько раз уже обращались за текущий период, и когда он закончится."""
    n, until = cache.get(key) or (0, 0)
    return (n, until) if until > time.time() else (0, 0)


def hit(key, seconds):
    n, until = hits(key)
    until = until or time.time() + seconds
    cache.set(key, (n + 1, until), max(1, int(until - time.time())))
    return n + 1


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
        "composition": c.composition, "category": c.category, "status": c.status, "photo": src(c),
        "sample": not c.photo and c.preset.startswith("stock-"),
    } for c in public_cakes()]
    photos = [{"photo": src(g), "caption": g.caption, "about": g.in_about} for g in GalleryPhoto.objects.all()]
    points = [{"address": a, "hours": h, "map": m} for a, h, m in
              ((s.address, s.hours, s.map_query), (s.address2, s.hours2, f"{s.address2}, Манас")) if a]
    week = next((c["id"] for c in cakes if s.week_on and c["id"] == s.week_cake_id), None)
    return {
        "cakes": cakes,
        "gallery": [{"photo": p["photo"], "caption": p["caption"]} for p in photos if not p["about"]],
        "reviews": [{"name": r.name, "about": r.about, "text": r.text, "original": r.original,
                     "rating": r.rating, "date": str(r.date or ""), "client": img(r.client_photo),
                     "cake": src(r) if r.src else "", "source": r.source}
                    for r in Review.objects.filter(visible=True)],
        "week": {"cake": week, "text": s.week_text,
                 "photo": img(s.week_photo) or (f"img/{s.week_preset}" if s.week_preset else ""),
                 "sample": bool(s.week_preset) and not s.week_photo} if week else None,
        "promo": {"title": s.promo_title, "text": s.promo_text} if s.promo_on and s.promo_title else None,
        "contacts": {"phone": s.phone, "whatsapp": wa_digits(s.whatsapp), "points": points,
                     "delivery": s.delivery, "deliveryInfo": s.delivery_info, "payment": s.payment},
        "about": {"text": s.about, "baker": s.baker_name, "bakerPhoto": img(s.baker_photo),
                  "photos": [{"photo": p["photo"], "caption": p["caption"]} for p in photos if p["about"]]},
        "demo": s.demo_note,
    }


def site(request):
    r = JsonResponse(site_data(request.build_absolute_uri), json_dumps_params={"ensure_ascii": False})
    r["Cache-Control"] = "no-cache"
    return cors(request, r)


def config_js(request):
    """Когда витрину отдаёт сам Django, API находится на том же домене."""
    address = "null" if settings.SETUP_NEEDED else '""'  # null: базы ещё нет, заказы идут только в WhatsApp
    return HttpResponse(f"window.ROYAL_API = {address};\n", content_type="text/javascript")


def cart_order(items):
    """Корзина: названия и цены берём из базы. Возвращает (торты, детали, сумма) или None."""
    if not isinstance(items, list) or not 1 <= len(items) <= 20:
        return None
    names, lines, total = [], [], 0
    for item in items:
        qty = item.get("qty") if isinstance(item, dict) else None
        if type(qty) is not int or not 1 <= qty <= 20:
            return None
        cake = public_cakes().filter(id=item["id"]).first() if type(item.get("id")) is int else None
        if not cake:
            return None
        name, about, price = cake.name, cake.weight, cake.price
        names.append(f"{name} ×{qty}" if qty > 1 else name)
        lines.append(f"{len(lines) + 1}. {name} ({about}), {qty} шт: {price * qty} сом")
        total += price * qty
    return ", ".join(names)[:120], "\n".join(lines)[:3000], total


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
    details = text("details", 600)
    if "items" in data:
        cart = cart_order(data["items"])
        if not cart:
            return fail("Один из тортов уже недоступен, обновите страницу")
        cake, details, total = cart
    elif type(data.get("cake_id")) is int:
        found = public_cakes().filter(id=data["cake_id"]).first()
        if found:
            cake, total = found.name, found.price
    order = Order.objects.create(name=name, phone=phone, date=date, cake=cake, total=total,
                                 details=details, occasion=text("occasion", 60),
                                 budget=text("budget", 60), delivery=text("delivery", 160))
    return cors(request, JsonResponse({"ok": True, "number": order.id}, status=201))
