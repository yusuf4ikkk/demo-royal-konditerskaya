from django.db import models
from django.db.models import Q


class PhotoMixin(models.Model):
    """Фото, загруженное кондитером, либо стартовая картинка из папки docs/img."""
    photo = models.ImageField("Фото", upload_to="photos/%Y/%m", blank=True)
    preset = models.CharField(max_length=80, blank=True, editable=False)

    class Meta:
        abstract = True

    @property
    def src(self):
        return self.photo.url if self.photo else f"/img/{self.preset}" if self.preset else ""


class Cake(PhotoMixin):
    class Category(models.TextChoices):
        CUSTOM = "custom", "Торты на заказ"
        WEDDING = "wedding", "Свадебные"
        BIRTHDAY = "birthday", "На день рождения"
        CLASSIC = "classic", "Классика"
        MINI = "mini", "Мини-десерты"

    class Status(models.TextChoices):
        STOCK = "stock", "В наличии"
        ORDER = "order", "Под заказ"
        HIDDEN = "hidden", "Скрыт"

    name = models.CharField("Название", max_length=80)
    price = models.PositiveIntegerField("Цена, сом")
    weight = models.CharField("Вес", max_length=40, help_text="Например: 2 кг или 9 шт")
    filling = models.CharField("Начинка", max_length=140)
    category = models.CharField("Категория", max_length=12, choices=Category, default=Category.CUSTOM)
    status = models.CharField("Статус", max_length=8, choices=Status, default=Status.ORDER)
    builder_filling = models.CharField(max_length=20, blank=True, editable=False)
    position = models.IntegerField(default=0, editable=False)

    class Meta:
        ordering = ["position", "-id"]

    def __str__(self):
        return self.name


class BuilderOption(models.Model):
    class Group(models.TextChoices):
        SIZE = "size", "Размер"
        FILLING = "filling", "Начинка"
        CREAM = "cream", "Крем"
        DECOR = "decor", "Декор"

    group = models.CharField(max_length=8, choices=Group)
    key = models.SlugField(max_length=20, blank=True)  # связывает вариант с картинкой
    name = models.CharField("Название", max_length=60)
    kg = models.DecimalField("Килограммы", max_digits=4, decimal_places=1, null=True, blank=True)
    price = models.PositiveIntegerField("Цена, сом", default=0)
    active = models.BooleanField("Показывать", default=True)
    position = models.IntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]


class GalleryPhoto(PhotoMixin):
    caption = models.CharField("Подпись", max_length=100, blank=True)
    position = models.IntegerField(default=0, editable=False)

    class Meta:
        ordering = ["position", "-id"]


class Review(models.Model):
    name = models.CharField("Имя клиента", max_length=60)
    text = models.TextField("Отзыв", max_length=600)
    client_photo = models.ImageField("Фото клиента", upload_to="reviews/%Y/%m", blank=True)
    cake_photo = models.ImageField("Фото торта", upload_to="reviews/%Y/%m", blank=True)
    visible = models.BooleanField("Показывать на сайте", default=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created"]


class SiteSettings(models.Model):
    # Контакты
    phone = models.CharField("Телефон", max_length=30, blank=True, help_text="Например: +996 700 123 456")
    whatsapp = models.CharField("Номер WhatsApp", max_length=30, blank=True, help_text="С кодом страны: +996…")
    address = models.CharField("Адрес", max_length=160, default="г. Манас, Джалал-Абадская область")
    map_query = models.CharField("Точка на карте", max_length=160, default="Манас, Джалал-Абад, Кыргызстан",
                                 help_text="Адрес или координаты, как в поиске Google Карт")
    hours = models.CharField("Часы работы", max_length=100, default="Ежедневно, 9:00–20:00")
    delivery = models.CharField("Плашка о доставке", max_length=60, default="Доставка по Манасу")
    # О нас
    about = models.TextField("История кондитерской", max_length=1500, blank=True)
    baker_name = models.CharField("Имя кондитера", max_length=60, blank=True)
    baker_photo = models.ImageField("Фото кондитера", upload_to="about", blank=True)
    kitchen_photo = models.ImageField("Фото кухни", upload_to="about", blank=True)
    # Торт недели и акция
    week_on = models.BooleanField("Показывать «Торт недели»", default=True)
    week_cake = models.ForeignKey(Cake, models.SET_NULL, null=True, blank=True, verbose_name="Какой торт")
    week_text = models.CharField("Почему его стоит попробовать", max_length=200, blank=True)
    promo_on = models.BooleanField("Показывать акцию", default=False)
    promo_title = models.CharField("Название акции", max_length=80, blank=True)
    promo_text = models.CharField("Условия акции", max_length=200, blank=True)
    demo_note = models.BooleanField("Показывать пометку «демо-версия»", default=True,
                                    help_text="Выключите, когда внесёте свои цены, фото и контакты")

    @classmethod
    def load(cls):
        return cls.objects.select_related("week_cake").get_or_create(pk=1)[0]


class Order(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "Новый"
        ACCEPTED = "accepted", "Принят"
        READY = "ready", "Готов"
        DONE = "done", "Выдан"

    created = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=8, choices=Status, default=Status.NEW)
    name = models.CharField("Имя", max_length=60)
    phone = models.CharField("Телефон", max_length=30)
    date = models.DateField("Дата праздника")
    cake = models.CharField("Торт", max_length=120, blank=True)
    details = models.TextField("Детали", max_length=3000, blank=True)
    occasion = models.CharField("Повод", max_length=60, blank=True)
    budget = models.CharField("Бюджет", max_length=60, blank=True)
    total = models.PositiveIntegerField("Сумма, сом", null=True, blank=True)
    note = models.TextField("Заметка для себя", max_length=600, blank=True)

    class Meta:
        ordering = ["-created"]

    @property
    def wa_phone(self):
        return wa_digits(self.phone)

    @property
    def next_status(self):
        order = list(self.Status)
        i = order.index(self.Status(self.status))
        return order[i + 1] if i + 1 < len(order) else None


def wa_digits(phone):
    """Номер для wa.me: только цифры, местный 0XXXXXXXXX превращаем в 996XXXXXXXXX."""
    d = "".join(c for c in phone if c.isdigit())
    return "996" + d[1:] if len(d) == 10 and d[0] == "0" else "996" + d if len(d) == 9 else d


def public_cakes():
    return Cake.objects.filter(~Q(status=Cake.Status.HIDDEN))
