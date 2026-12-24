# Королевский пир

Сайт кондитерской в Манасе: каталог, галерея, заказ в WhatsApp и мобильная админка на Django.

| Папка | Что внутри | Где работает |
|---|---|---|
| `docs/` | Витрина: HTML, CSS, JS, фото | GitHub Pages |
| `backend/` | Django: база, заказы, админка `/admin/`, API | Хостинг с Python |

GitHub Pages раздаёт только статические файлы и не запускает Python, поэтому админке нужен отдельный сервер.
Пока сервер не подключён, витрина берёт каталог из `docs/data.json`, а заказы уходят в WhatsApp.

## Запуск на компьютере

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
export ROYAL_DEBUG=1                               # Windows: set ROYAL_DEBUG=1
python manage.py migrate
python manage.py seed              # стартовый каталог и цены
python manage.py createsuperuser   # логин и пароль кондитера
python manage.py runserver
```

Сайт: http://localhost:8000, админка: http://localhost:8000/admin/

## Публикация на Vercel

Сайт и админка вместе, данные и фото в базе Postgres. Настройки уже лежат в `vercel.json` (для корня и для `backend`).

1. https://vercel.com/new → импортируйте этот репозиторий. Root Directory подойдёт любой: и корень, и `backend`.
2. В Environment Variables добавьте `ADMIN_LOGIN` и `ADMIN_PASSWORD` (от 10 символов, не только цифры). Нажмите Deploy.
3. Вкладка Storage → Create Database → Neon, регион Frankfurt. Подключите к проекту.
4. Deployments → последняя публикация → Redeploy.

Админка: `https://ПРОЕКТ.vercel.app/admin/`. При каждой публикации команда `manage.py deploy` обновляет таблицы базы.
Логин и пароль из переменных нужны один раз: потом переменную `ADMIN_PASSWORD` удалите, а пароль меняйте в админке.
Если на хостинге меняется адрес базы, все заново входят в админку: ключ сессий получается из него (или задайте `ROYAL_SECRET_KEY`).

## Публикация Django (на примере PythonAnywhere)

Нужен хостинг с постоянным диском: на нём лежат база SQLite и фото. Serverless-площадки и бесплатные
контейнеры, которые стирают диск при перезапуске, не подходят.

1. Зарегистрируйтесь на https://www.pythonanywhere.com (бесплатный Beginner).
2. Вкладка Web → Add a new web app → Manual configuration → Python 3.13.
3. Вкладка Consoles → Bash. Вставьте команду и придумайте логин с паролем:

   ```bash
   curl -sL https://raw.githubusercontent.com/yusuf4ikkk/demo-royal-konditerskaya/main/backend/pythonanywhere.sh -o r.sh && bash r.sh
   ```

   Сценарий скачает проект, создаст базу и секретный ключ, настроит сервер. Та же команда потом обновляет сайт.
   Затем на вкладке Web нажмите Reload. Сайт: `https://ЛОГИН.pythonanywhere.com`, админка: `/admin/`.

4. Чтобы сайт на GitHub Pages получал те же данные, впишите адрес сервера (Vercel или PythonAnywhere) в `docs/config.js`:

   ```js
   window.ROYAL_API = "https://ЛОГИН.pythonanywhere.com";
   ```

   и выполните `python manage.py export_site`: он разрешит странице обращаться к этому серверу.

## Как устроена витрина

Без сборщика и зависимостей: обычные ES-модули в `docs/js/`.

| Модуль | За что отвечает |
|---|---|
| `core.js` | Чистые функции: корзина, даты, проверка заказа. Покрыты тестами |
| `store.js` | Загрузка данных: сначала сохранённая копия, затем свежие с сервера |
| `icons.js` | Набор иконок Hugeicons |
| `motion.js` | Появление при прокрутке, золотая пыль, карета |
| `cart.js` | Корзина: несколько тортов одним заказом |
| `fields.js` | Выпадающие списки и календарь в стиле сайта |
| `carousel.js` | Круговая карусель галереи: свайп, инерция, автовращение |
| `ring.js` | Рисует круг карусели видеочипом (WebGL), на слабых телефонах сам снижает чёткость |
| `vision.js` | Версия для слабовидящих: размер текста, цвета, интервалы, фото |
| `viewer.js` | Просмотр фото на весь экран |
| `catalog.js`, `order.js`, `gallery.js`, `sections.js`, `nav.js` | Разделы сайта |

При изменении модулей увеличьте число версии (`?31`) в `docs/index.html` и запустите `python manage.py export_site`: он обновит отпечатки скриптов для защиты (CSP). Анимации отключаются, если в системе включено «уменьшение движения».

## Проверки

```bash
npm test                                          # витрина
cd backend && ROYAL_DEBUG=1 python manage.py test # сервер
```

GitHub Actions запускает их при каждом пуше.

## Поиск и защита

- Страницы `/torty` и `/galereya` собирает `backend/shop/pages.py` из шапки и подвала `docs/index.html`. Файлы `docs/torty.html` и `docs/galereya.html` руками не правят: их обновляет `export_site`.
- `backend/shop/seo.py` вписывает в страницу каталог, контакты, заголовки и разметку Schema.org. На сервере данные всегда свежие.
- Браузер запускает только свои скрипты (CSP), сайт нельзя показать внутри чужой страницы, админка не кэшируется.
- Вход: 8 попыток за 15 минут, пароль от 10 символов, через две недели без входа нужен пароль снова.
- Фото пересохраняются на сервере: спрятанный в файле код и координаты съёмки пропадают.
- При каждом пуше `pip-audit` ищет известные уязвимости в библиотеках.

## Полезное

- `python manage.py test` проверяет цены, заказы, вход и загрузку фото.
- `python manage.py export_site` обновляет `docs/data.json`, каталог и разметку для поисковиков в `docs/index.html`, `sitemap.xml` и `robots.txt`. Запускайте его, только пока фото стартовые:
  загруженные через админку снимки хранятся на сервере.
- Иконки: библиотека Hugeicons (MIT). Чтобы заменить иконку, поправьте имя в `tools/make_icons.mjs` и запустите его.
- `docs/img/real-*.webp` — кадры из роликов [Instagram кондитерской](https://www.instagram.com/korolevskiy_kg/). Перед запуском нужно согласие владельца, лучше сразу взять исходные фото. Торт на первом экране — 3D-рендер.
- `docs/img/stock-*.webp` — фото с Unsplash, [лицензия](https://unsplash.com/license) разрешает коммерческое использование. Это не работы кондитерской, поэтому на карточках пометка «пример»: она пропадает, когда в админке загружают своё фото. Источники (`https://unsplash.com/photos/…`): berries _B7shfNUXEA, choco _K-yx6wIgt8, flowers QjoXfAdqg8Q, peonies Xb5c2x6wJPc, cherries 7DupffJckx8, caramel H2t7or5XgPs, forest 6jHpcBPw7i8, pearls CWburPtXtHM, roses 9pUZ5UdOMNw, glaze hWQvZaN7jnQ, waves AAAX_mN2-SE, bento rIiGJGOPLIw, week enVg_Vtsw1c.
- Адреса, часы, телефон и описания взяты из Instagram, 2ГИС и Taplink кондитерской. Цены и вес придуманы для примера.
- Отзывы — настоящие комментарии со ссылкой на публикацию. Выдуманные отзывы не добавляем.

### Перед запуском

1. В админке: поставить свои цены, номер WhatsApp кондитерской и выключить пометку «демо-версия».
2. Когда пометка выключена, сайт на сервере сам открывается для поиска. Для копии на GitHub Pages выполните `export_site`.
3. Добавить сайт в Google Search Console и Яндекс Вебмастер, отправить туда `sitemap.xml`.
4. У своего домена задать переменные `ROYAL_HOSTS` и `ROYAL_SITE_URL`.

- Конструктор торта удалён. Последняя версия с ним: коммит `765f18b`.
- Шрифт заголовков собран скриптом `tools/make_font.py` из Alumni Sans, чтобы повторять буквы логотипа. Он и Manrope
  распространяются по лицензии SIL Open Font License.
