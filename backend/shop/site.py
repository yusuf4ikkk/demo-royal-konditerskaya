"""Отдача самой витрины и загруженных фото, когда сайт целиком работает на Django."""
import mimetypes

from django.conf import settings
from django.core.files.storage import default_storage
from django.http import Http404, HttpResponse
from django.views.static import serve

WAIT = """<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Осталось подключить базу</title><body style="font:17px/1.6 system-ui;max-width:34em;margin:12vh auto;padding:0 20px">
<h1>Осталось подключить базу</h1><p>В проекте на Vercel откройте Storage, создайте базу Neon (Postgres)
и подключите её к этому проекту. Потом добавьте переменные ADMIN_LOGIN и ADMIN_PASSWORD и нажмите Redeploy.</p>"""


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
                        headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})


def page(request, path):
    r = serve(request, path, document_root=settings.SITE_DIR)
    # s-maxage читает только CDN хостинга, он сбрасывается при каждой публикации
    r["Cache-Control"] = "no-cache" if path.endswith((".html", ".json")) else "public, max-age=600, s-maxage=86400"
    return r
