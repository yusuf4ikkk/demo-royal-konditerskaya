from django.urls import include, path, re_path

from shop import api, site

urlpatterns = [
    path("api/site", api.site),
    path("api/orders", api.create_order),
    path("admin/", include("shop.panel_urls")),
    path("config.js", api.config_js),
    re_path(r"^media/(?P<path>.+)$", site.media),
    # Витрину может отдавать и сам Django, тогда GitHub Pages не нужен
    path("", site.page, {"path": "index.html"}),
    re_path(r"^(?P<path>(?:img|fonts|js)/.+|[\w-]+\.(?:css|js|json|txt|xml|svg|png))$", site.page),
]
