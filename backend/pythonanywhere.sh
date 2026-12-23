#!/bin/bash
# Установка и обновление на PythonAnywhere одной командой (см. README).
# Перед запуском на вкладке Web нужно создать приложение: Manual configuration, Python 3.13.
set -e
WWW="${WWW_DIR:-/var/www}"
WSGI=$(ls "$WWW"/*_pythonanywhere_com_wsgi.py 2>/dev/null | head -1)
if [ -z "$WSGI" ]; then
  echo "Сначала создайте приложение: вкладка Web, Add a new web app, Manual configuration, Python 3.13. Потом повторите команду."
  exit 1
fi
HOST=$(basename "$WSGI" _wsgi.py | sed 's/_pythonanywhere_com$/.pythonanywhere.com/; s/_eu\.pythonanywhere/.eu.pythonanywhere/' | tr _ -)
DIR="$HOME/royal"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull -q; else git clone -q --depth 1 "${REPO:-https://github.com/yusuf4ikkk/demo-royal-konditerskaya.git}" "$DIR"; fi
cd "$DIR/backend"
PY=$(command -v python3.13 || command -v python3)
[ -d venv ] || "$PY" -m venv venv
echo "Ставлю программы, это минута-две…"
venv/bin/pip install -q --no-cache-dir -r requirements.txt
[ -f "$HOME/.royal_key" ] || (umask 077; venv/bin/python -c "import secrets; print(secrets.token_urlsafe(50))" > "$HOME/.royal_key")
export ROYAL_SECRET_KEY=$(cat "$HOME/.royal_key") ROYAL_HOSTS="$HOST"
venv/bin/python manage.py migrate -v0
venv/bin/python manage.py seed
venv/bin/python manage.py collectstatic --noinput -v0
cat > "$WSGI" <<PYTHON
import os, site, sys
site.addsitedir("$(venv/bin/python -c 'import site; print(site.getsitepackages()[0])')")
sys.path.insert(0, "$DIR/backend")
os.environ.update(DJANGO_SETTINGS_MODULE="royal.settings", ROYAL_HOSTS="$HOST", ROYAL_SITE_ORIGINS="https://yusuf4ikkk.github.io",
                  ROYAL_SECRET_KEY=open("$HOME/.royal_key").read().strip())
from django.core.wsgi import get_wsgi_application
application = get_wsgi_application()
PYTHON
if ! venv/bin/python manage.py shell -v0 -c "from django.contrib.auth.models import User; raise SystemExit(not User.objects.exists())"; then
  echo; echo "Придумайте логин и пароль для админки. Email можно пропустить (Enter). Пароль при вводе не виден, это нормально."
  venv/bin/python manage.py createsuperuser
fi
echo; echo "Готово. Админка: https://$HOST/admin/"
