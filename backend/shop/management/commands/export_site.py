import json

from django.conf import settings
from django.core.management.base import BaseCommand

from shop.api import site_data


class Command(BaseCommand):
    help = "Сохраняет содержимое сайта в docs/data.json: запасная копия для GitHub Pages."

    def handle(self, **kw):
        path = settings.SITE_DIR / "data.json"
        path.write_text(json.dumps(site_data(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        self.stdout.write(self.style.SUCCESS(f"Записано: {path}"))
