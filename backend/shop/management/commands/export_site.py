import json
import re

from django.conf import settings
from django.core.management.base import BaseCommand

from shop import seo
from shop.api import site_data


class Command(BaseCommand):
    help = "Обновляет файлы для GitHub Pages: data.json, разметку для поисковиков и защиту в index.html, sitemap.xml, robots.txt."

    def handle(self, **kw):
        docs, data = settings.SITE_DIR, site_data()
        api = re.search(r'^window\.ROYAL_API = "(https://[^"/]+)"', (docs / "config.js").read_text("utf-8"), re.M)
        files = {
            "data.json": json.dumps(data, ensure_ascii=False, indent=1) + "\n",
            "index.html": seo.render((docs / "index.html").read_text("utf-8"), data, api=api[1] if api else ""),
            "sitemap.xml": seo.sitemap(data),
            "robots.txt": seo.robots(),
        }
        for name, text in files.items():
            (docs / name).write_text(text, encoding="utf-8")
        self.stdout.write(self.style.SUCCESS("Записано: " + ", ".join(files)))
