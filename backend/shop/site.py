"""Отдача самой витрины и загруженных фото, когда сайт целиком работает на Django."""
import mimetypes

from django.conf import settings
from django.core.files.storage import default_storage
from django.db import DatabaseError
from django.http import Http404, HttpResponse
from django.utils.cache import add_never_cache_headers
from django.views.static import serve

from . import seo
from .api import site_data
from .pages import PAGES

WAIT = """<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Осталось подключить базу</title><body style="font:17px/1.6 system-ui;max-width:34em;margin:12vh auto;padding:0 20px">
<h1>Осталось подключить базу</h1><p>В проекте на Vercel откройте Storage, создайте базу Neon (Postgres)
и подключите её к этому проекту. Потом добавьте переменные ADMIN_LOGIN и ADMIN_PASSWORD и нажмите Redeploy.</p>"""


# В админке нет ничего чужого: ни скриптов, ни картинок, ни отправки форм наружу
PANEL_POLICY = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                "font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
SITE_POLICY = "frame-ancestors 'none'; base-uri 'none'; object-src 'none'"  # остальное записано в самой странице


class SecurityHeaders:
    """Запреты для браузера: чужие скрипты, показ сайта внутри чужой страницы, доступ к камере, кэш админки."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        r = self.get_response(request)
        panel = request.path.startswith("/admin")
        r.headers.setdefault("Content-Security-Policy", PANEL_POLICY if panel else SITE_POLICY)
        r["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
        if panel:
            add_never_cache_headers(r)  # имена и телефоны клиентов не остаются в кэше
        if panel or request.path.startswith("/api"):
            r["X-Robots-Tag"] = "noindex, nofollow"
        return r


class SetupMiddleware:
    """Пока к Vercel не подключили базу, витрина открыта, а вместо админки подсказка."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if settings.SETUP_NEEDED and request.path.startswith(("/admin", "/api")):
            return HttpResponse(WAIT, status=503)
        return self.get_response(request)


def media(request, path):
    # У каждого загруженного фото своё имя, поэтому его можно хранить в кэше сколько угодно
    try:
        data = default_storage.open(path).read()
    except (OSError, ValueError) as e:
        raise Http404 from e
    return HttpResponse(data, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream",
                        headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
                                 "Content-Security-Policy": "default-src 'none'; sandbox"})


def for_search(request, path):
    """Главная, карта сайта и robots.txt со свежими данными из базы и адресом этого сервера."""
    base = settings.SITE_URL or request.build_absolute_uri("/")
    if path == "robots.txt":
        return HttpResponse(seo.robots(base), content_type="text/plain; charset=utf-8")
    if path == "sitemap.xml":
        return HttpResponse(seo.sitemap(site_data(), base), content_type="application/xml")
    html = (settings.SITE_DIR / "index.html").read_text("utf-8")
    return HttpResponse(seo.render(html, site_data(), base, name=path))


def page(request, path):
    if path in ("index.html", *PAGES, "robots.txt", "sitemap.xml") and not settings.SETUP_NEEDED:
        try:
            r = for_search(request, path)
            r["Cache-Control"] = "no-cache"
            return r
        except DatabaseError:
            pass  # база не ответила: отдаём сохранённую страницу, витрина работает и без неё
    r = serve(request, path, document_root=settings.SITE_DIR)
    # s-maxage читает только CDN хостинга, он сбрасывается при каждой публикации
    r["Cache-Control"] = "no-cache" if path.endswith((".html", ".json")) else "public, max-age=600, s-maxage=86400"
    return r
