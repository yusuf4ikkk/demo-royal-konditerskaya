from io import BytesIO
from uuid import uuid4

from django import forms
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from PIL import Image, ImageOps

from .models import Cake, GalleryPhoto, Order, Review, SiteSettings

PHOTO_FORMATS = ("JPEG", "PNG", "WEBP", "GIF")  # остальные разборщики Pillow не нужны, а риск от них есть
PHOTO_LIMIT = 15 * 1024 * 1024


def shrink(upload, side=1400):
    """Любое фото с телефона: повернуть правильно, уменьшить, сохранить лёгким WebP."""
    im = ImageOps.exif_transpose(Image.open(upload, formats=PHOTO_FORMATS))
    im = im.convert("RGB")
    im.thumbnail((side, side), Image.LANCZOS)
    buf = BytesIO()
    im.save(buf, "WEBP", quality=82)
    return ContentFile(buf.getvalue(), name=f"{uuid4().hex[:12]}.webp")  # новое имя: в кэше не останется старое фото


class PhotoForm(forms.ModelForm):
    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        for f in self.fields.values():
            if isinstance(f, forms.ImageField):
                f.widget = forms.FileInput(attrs={"accept": "image/*"})
                f.error_messages["invalid_image"] = "Не получилось открыть фото. Выберите JPG или PNG."
            if isinstance(f.widget, forms.Textarea):
                f.widget.attrs["rows"] = 5

    def clean(self):
        data = super().clean()
        for k, v in list(data.items()):
            if isinstance(v, UploadedFile):
                if v.size > PHOTO_LIMIT:
                    self.add_error(k, "Фото больше 15 МБ. Выберите другое.")
                    continue
                try:
                    v.seek(0)
                    data[k] = shrink(v)
                except (OSError, ValueError, Image.DecompressionBombError):
                    self.add_error(k, "Не получилось обработать фото. Попробуйте другое.")
        return data


class CakeForm(PhotoForm):
    class Meta:
        model = Cake
        fields = ["photo", "name", "price", "weight", "filling", "composition", "category", "status"]
        widgets = {"status": forms.RadioSelect, "category": forms.RadioSelect}

    def clean(self):
        data = super().clean()
        if not data.get("photo") and not self.instance.preset and "photo" not in self.errors:
            self.add_error("photo", "Добавьте фото торта")
        return data


class GalleryForm(PhotoForm):
    class Meta:
        model = GalleryPhoto
        fields = ["photo", "caption", "in_about"]

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self.fields["photo"].required = not self.instance.preset


class ReviewForm(PhotoForm):
    class Meta:
        model = Review
        fields = ["name", "about", "text", "original", "rating", "date", "source", "photo", "client_photo", "visible"]
        widgets = {"date": forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d")}
        labels = {"photo": "Фото торта"}


class PromoForm(PhotoForm):
    class Meta:
        model = SiteSettings
        fields = ["week_on", "week_cake", "week_photo", "week_text", "promo_on", "promo_title", "promo_text"]

    def clean(self):
        d = super().clean()
        if d.get("week_on") and not d.get("week_cake"):
            self.add_error("week_cake", "Выберите торт недели")
        if "week_cake" in self.changed_data:
            self.instance.week_preset = ""  # стартовое фото подходит только стартовому торту
        if d.get("promo_on") and not d.get("promo_title"):
            self.add_error("promo_title", "Напишите название акции")
        return d


class ContactsForm(forms.ModelForm):
    class Meta:
        model = SiteSettings
        fields = ["whatsapp", "phone", "address", "map_query", "hours", "address2", "hours2",
                  "delivery", "delivery_info", "payment", "demo_note"]
        widgets = {k: forms.TextInput(attrs={"type": "tel"}) for k in ("whatsapp", "phone")}

    def clean_whatsapp(self):
        v = self.cleaned_data["whatsapp"]
        if v and not 9 <= sum(c.isdigit() for c in v) <= 15:
            raise forms.ValidationError("Номер целиком, например +996 700 123 456")
        return v


class AboutForm(PhotoForm):
    class Meta:
        model = SiteSettings
        fields = ["about", "baker_name", "baker_photo"]


class NoteForm(forms.ModelForm):
    class Meta:
        model = Order
        fields = ["note"]
        widgets = {"note": forms.Textarea(attrs={"rows": 3})}
