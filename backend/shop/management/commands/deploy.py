import os
import shutil

from django.apps import apps
from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import models

from shop.models import StoredFile


class Command(BaseCommand):
    help = "Готовит базу при публикации на Vercel: таблицы, стартовый каталог, первый вход в админку."

    def handle(self, **kw):
        if settings.VERCEL:
            shutil.rmtree(settings.SITE_COPY, ignore_errors=True)
            shutil.copytree(settings.BASE_DIR.parent / "docs", settings.SITE_COPY)
        if settings.SETUP_NEEDED:
            self.stdout.write("База ещё не подключена: публикую витрину без админки.")
            return
        if os.environ.get("VERCEL_ENV", "production") != "production":
            self.stdout.write("Пробная публикация: рабочую базу не трогаю.")
            return
        call_command("migrate", verbosity=0)
        call_command("createcachetable", verbosity=0)
        call_command("seed", stdout=self.stdout)
        self.first_user()
        self.forget_old_photos()

    def first_user(self):
        if User.objects.exists():
            return
        login, password = os.environ.get("ADMIN_LOGIN", "").strip(), os.environ.get("ADMIN_PASSWORD", "")
        if not login or not password:
            raise CommandError("Добавьте в Settings, Environment Variables переменные ADMIN_LOGIN и ADMIN_PASSWORD и повторите.")
        try:
            validate_password(password)
        except ValidationError as e:
            raise CommandError("ADMIN_PASSWORD не подходит: " + " ".join(e.messages)) from e
        User.objects.create_superuser(login, password=password)
        self.stdout.write("Вход в админку создан.")

    def forget_old_photos(self):
        """Замененные и удалённые фото занимают место в базе: оставляем только те, что где-то показаны."""
        used = set()
        for model in apps.get_app_config("shop").get_models():
            for f in model._meta.get_fields():
                if isinstance(f, models.ImageField):
                    used |= set(model.objects.values_list(f.name, flat=True))
        StoredFile.objects.exclude(name__in=used).delete()
