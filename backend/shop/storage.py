"""Фото в базе данных: для хостингов без постоянного диска, например Vercel."""
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible

from .models import StoredFile


@deconstructible
class DatabaseStorage(Storage):
    def _open(self, name, mode="rb"):
        try:
            return ContentFile(bytes(StoredFile.objects.get(name=name).data), name)
        except StoredFile.DoesNotExist as e:
            raise FileNotFoundError(name) from e

    def _save(self, name, content):
        content.seek(0)
        StoredFile.objects.create(name=name, data=content.read())
        return name

    def exists(self, name):
        return StoredFile.objects.filter(name=name).exists()

    def delete(self, name):
        StoredFile.objects.filter(name=name).delete()

    def size(self, name):
        return len(self._open(name).read())

    def url(self, name):
        return f"/media/{name}"
