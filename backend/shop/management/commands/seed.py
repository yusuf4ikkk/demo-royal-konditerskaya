from django.core.management.base import BaseCommand
from django.db import transaction

from shop.models import BuilderOption, Cake, GalleryPhoto, SiteSettings

CAKES = [
    # название, цена, вес, начинка, категория, статус, картинка, начинка в конструкторе
    ("Коронация", 9500, "5 кг", "Шоколадный бисквит, вишня, крем-чиз", "custom", "order", "coronation", "chocolate"),
    ("Рубиновая корона", 3200, "2 кг", "Шоколадный мусс, вишня, зеркальная глазурь", "custom", "order", "mirror", "chocolate"),
    ("Ягодный сад", 2900, "2 кг", "Ванильный бисквит, клубника, малина, голубика", "custom", "order", "fruit", "fruit"),
    ("Белая церемония", 9000, "5 кг", "Ванильный бисквит, малина, крем-чиз", "wedding", "order", "wed2", "fruit"),
    ("Нежность", 10200, "6 кг", "Медовые коржи, сметанный крем", "wedding", "order", "wed1", "honey"),
    ("Золотой вечер", 2800, "2 кг", "Медовые коржи, солёная карамель", "birthday", "order", "bday", "honey"),
    ("Шоколадный трон", 2700, "2 кг", "Шоколадный бисквит, тёмный ганаш", "birthday", "stock", "choc", "chocolate"),
    ("Медовик", 1800, "1,5 кг", "Восемь медовых коржей, сметанный крем", "classic", "stock", "medovik", "honey"),
    ("Наполеон", 1700, "1,5 кг", "Слоёные коржи, заварной крем", "classic", "stock", "napoleon", "napoleon"),
    ("Фисташковый", 2400, "1,5 кг", "Фисташковый бисквит, малина, сливочный крем", "classic", "order", "pist", "pistachio"),
    ("Тарталетки ассорти", 990, "9 шт", "Крем-чиз, шоколад, свежие ягоды", "mini", "stock", "mini", ""),
    ("Эклеры", 650, "5 шт", "Заварной крем, три вида глазури", "mini", "stock", "eclair", ""),
]
OPTIONS = {
    "size": [("1 кг", "", 0, 1), ("2 кг", "", 0, 2), ("3 кг", "", 0, 3), ("5 кг", "", 0, 5)],
    "filling": [("Медовик", "honey", 1000), ("Шоколадный", "chocolate", 1150), ("Наполеон", "napoleon", 950),
                ("Фруктовый", "fruit", 1200), ("Фисташковый", "pistachio", 1450)],
    "cream": [("Крем-чиз", "cheese", 150), ("Шоколадный ганаш", "ganache", 200), ("Бордовый велюр", "velvet", 250),
              ("Фисташковый", "pistachio", 300)],
    "decor": [("Минимализм", "minimal", 0), ("Свежие ягоды", "berries", 500), ("Кремовые розы", "roses", 700),
              ("Золото и корона", "crown", 900)],
}
GALLERY = [("crown", "Корона и кремовые розы"), ("cut-medovik", "Медовик в разрезе"), ("wed2", "Свадебный торт, три яруса"),
           ("cut-pist", "Фисташка с малиной"), ("eclair", "Эклеры в цветной глазури"), ("choc", "Шоколадный с ганашем"),
           ("cut-fruit", "Клубничный бисквит"), ("wed1", "Свадебный торт с розами"), ("cut-choc", "Шоколадный в разрезе")]
ABOUT = ("Royal начинается с простого правила: торт на праздник должен быть главным гостем, а не дополнением к столу. "
         "Поэтому каждый торт мы собираем вручную под конкретную дату, имя и повод.\n\n"
         "Мы печём коржи в день заказа, варим крем сами и украшаем живыми ягодами, кремовыми розами и золотом. "
         "Вы заранее знаете вес, начинку и цену.")


class Command(BaseCommand):
    help = "Заполняет пустую базу стартовым каталогом, ценами и галереей."

    @transaction.atomic
    def handle(self, **kw):
        if Cake.objects.exists() or BuilderOption.objects.exists():
            self.stdout.write("База уже заполнена, ничего не меняю.")
            return
        for i, (name, price, weight, filling, cat, status, img, bf) in enumerate(CAKES):
            Cake.objects.create(name=name, price=price, weight=weight, filling=filling, category=cat, status=status,
                                preset=f"{img}.webp", builder_filling=bf, position=i)
        for group, rows in OPTIONS.items():
            for i, (name, key, price, *kg) in enumerate(rows):
                BuilderOption.objects.create(group=group, name=name, key=key, price=price,
                                             kg=kg[0] if kg else None, position=i)
        for i, (img, caption) in enumerate(GALLERY):
            GalleryPhoto.objects.create(preset=f"{img}.webp", caption=caption, position=i)
        s = SiteSettings.load()
        s.about = ABOUT
        s.week_cake = Cake.objects.get(name="Рубиновая корона")
        s.week_text = "Вишня и тёмный шоколад под зеркальной глазурью."
        s.save()
        self.stdout.write(self.style.SUCCESS("Готово: каталог, конструктор и галерея заполнены."))
