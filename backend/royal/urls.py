from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve

from shop import api

urlpatterns = [
    path("api/site", api.site),
    path("api/orders", api.create_order),
    path("admin/", include("shop.panel_urls")),
    path("config.js", api.config_js),
    re_path(r"^media/(?P<path>.+)$", serve, {"document_root": settings.MEDIA_ROOT}),
    # Витрину может отдавать и сам Django, тогда GitHub Pages не нужен
    path("", serve, {"document_root": settings.SITE_DIR, "path": "index.html"}),
    re_path(r"^(?P<path>(?:img|fonts|js)/.+|[\w-]+\.(?:css|js|json|txt|xml|svg|png))$",
            serve, {"document_root": settings.SITE_DIR}),
]
