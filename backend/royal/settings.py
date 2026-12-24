"""Настройки проекта. Всё, что меняется между серверами, берётся из переменных окружения:

ROYAL_DEBUG=1            локальная разработка
ROYAL_SECRET_KEY=...     обязателен на сервере
ROYAL_HOSTS=a.com,b.com  домены, на которых отвечает Django
ROYAL_SITE_ORIGINS=https://user.github.io   откуда витрине можно слать заказы
DATABASE_URL=postgres://...  база Postgres; тогда и фото хранятся в ней, диск не нужен (Vercel)
"""
import hashlib
import os
import secrets
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
SITE_DIR = BASE_DIR.parent / "docs"  # витрина: её же публикует GitHub Pages
SITE_COPY = BASE_DIR / "site_files"  # копия для Vercel: на сервер попадает только папка backend
if SITE_COPY.exists():
    SITE_DIR = SITE_COPY


def env_list(name, default=""):
    return [x.strip() for x in os.environ.get(name, default).split(",") if x.strip()]


DEBUG = os.environ.get("ROYAL_DEBUG") == "1"
VERCEL = bool(os.environ.get("VERCEL"))


def find_database(env):
    """Адрес Postgres. Vercel может добавить к имени переменной префикс: ROYAL_DATABASE_URL."""
    for name in ("DATABASE_URL", "POSTGRES_URL"):
        for key in (name, *sorted(k for k in env if k.endswith(f"_{name}"))):
            if env.get(key, "").startswith(("postgres://", "postgresql://")):
                return env[key]
    return ""


DATABASE_URL = find_database(os.environ)
SETUP_NEEDED = VERCEL and not DATABASE_URL  # сайт уже открыт, а базу к нему ещё не подключили
SECRET_KEY = os.environ.get("ROYAL_SECRET_KEY", "")
if not SECRET_KEY and DATABASE_URL:
    # Адрес базы с паролем и так секретный: из него получаем постоянный ключ, и вводить его не нужно
    SECRET_KEY = hashlib.sha256(f"royal:{DATABASE_URL}".encode()).hexdigest()
if not SECRET_KEY and SETUP_NEEDED:
    SECRET_KEY = secrets.token_urlsafe(50)
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("Задайте ROYAL_SECRET_KEY (или ROYAL_DEBUG=1 для локального запуска).")
    SECRET_KEY = "only-for-local-development"

ALLOWED_HOSTS = env_list("ROYAL_HOSTS", "localhost,127.0.0.1,[::1]")
if VERCEL:
    ALLOWED_HOSTS.append(".vercel.app")
CSRF_TRUSTED_ORIGINS = [f"https://{h}" for h in ALLOWED_HOSTS if h[0] not in ".[*"]
SITE_ORIGINS = env_list("ROYAL_SITE_ORIGINS", "https://yusuf4ikkk.github.io")

# Главный адрес сайта для поисковиков. Vercel сообщает его сам, у своего домена задайте ROYAL_SITE_URL
SITE_URL = os.environ.get("ROYAL_SITE_URL") or os.environ.get("VERCEL_PROJECT_PRODUCTION_URL") or ""
if SITE_URL:
    SITE_URL = f"https://{SITE_URL.removeprefix('https://').strip('/')}/"

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "shop",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "shop.site.SecurityHeaders",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "shop.site.SetupMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "royal.urls"
WSGI_APPLICATION = "royal.wsgi.application"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
        "shop.panel.badge",
    ]},
}]
DATABASES = {"default": {
    "ENGINE": "django.db.backends.sqlite3",
    "NAME": os.environ.get("ROYAL_DB", ":memory:" if SETUP_NEEDED else BASE_DIR / "db.sqlite3"),
}}
if DATABASE_URL:
    u = urlsplit(DATABASE_URL)
    DATABASES["default"] = {
        "ENGINE": "django.db.backends.postgresql", "NAME": u.path.lstrip("/"),
        "USER": unquote(u.username or ""), "PASSWORD": unquote(u.password or ""),
        "HOST": u.hostname or "", "PORT": u.port or "",
        "OPTIONS": {k: v for k, v in parse_qsl(u.query) if k in ("sslmode", "channel_binding", "host")},
        "DISABLE_SERVER_SIDE_CURSORS": True,  # соединения идут через пул (PgBouncer)
    }
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
# Счётчики попыток входа должны быть общими для всех процессов сервера
CACHES = {"default": {
    "BACKEND": "django.core.cache.backends.filebased.FileBasedCache",
    "LOCATION": BASE_DIR / ".cache",
}}

if DATABASE_URL:
    CACHES["default"] = {"BACKEND": "django.core.cache.backends.db.DatabaseCache", "LOCATION": "royal_cache"}

LANGUAGE_CODE = "ru"
TIME_ZONE = "Asia/Bishkek"
USE_I18N = True
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.environ.get("ROYAL_MEDIA", BASE_DIR / "media"))
WHITENOISE_USE_FINDERS = True
STORAGES = {
    "default": {"BACKEND": "shop.storage.DatabaseStorage" if DATABASE_URL else "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

LOGIN_URL = "panel:login"
LOGIN_REDIRECT_URL = "panel:orders"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 14  # две недели без захода в админку, и нужен пароль
SESSION_SAVE_EVERY_REQUEST = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
if not DEBUG:
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = os.environ.get("ROYAL_NO_SSL_REDIRECT") != "1"
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
