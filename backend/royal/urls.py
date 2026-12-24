from django.urls import include, path, re_path
from django.views.generic import RedirectView

from shop import api, site
from shop.pages import PAGES

urlpatterns = [
    path("api/site", api.site),
    path("api/orders", api.create_order),
    path("admin/", include("shop.panel_urls")),
    path("config.js", api.config_js),
    re_path(r"^media/(?P<path>.+)$", site.media),
    # Витрину может отдавать и сам Django, тогда GitHub Pages не нужен
    path("", site.page, {"path": "index.html"}),
    *(path(address, site.page, {"path": name}, name=address) for name, (address, *_) in PAGES.items()),
    re_path(r"^(?P<address>torty|galereya)(?:/|\.html)$", RedirectView.as_view(url="/%(address)s", permanent=True)),
    re_path(r"^(?P<path>(?:img|fonts|js)/.+|[\w-]+\.(?:css|js|json|txt|xml|svg|png))$", site.page),
]
