"""Панель кондитера: /admin. Все страницы закрыты логином и рассчитаны на телефон."""
from django.contrib import messages
from django.contrib.auth import views as auth
from django.contrib.auth.decorators import login_required
from django.core.cache import cache
from django.db.models import Count, F
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from . import forms
from .api import client_ip, hit
from .models import BuilderOption, Cake, GalleryPhoto, Order, Review, SiteSettings

LOGIN_TRIES, LOGIN_WINDOW = 8, 15 * 60


def badge(request):
    if request.path.startswith("/admin") and getattr(request, "user", None) and request.user.is_authenticated:
        return {"new_orders": Order.objects.filter(status=Order.Status.NEW).count()}
    return {}


class Login(auth.LoginView):
    template_name = "panel/login.html"
    redirect_authenticated_user = True

    @property
    def key(self):
        return f"login:{client_ip(self.request)}"

    def post(self, request, *a, **kw):
        if (cache.get(self.key) or 0) >= LOGIN_TRIES:
            return render(request, self.template_name, {"form": self.get_form_class()(), "locked": True}, status=429)
        return super().post(request, *a, **kw)

    def form_invalid(self, form):
        hit(self.key, LOGIN_WINDOW)
        return super().form_invalid(form)

    def form_valid(self, form):
        cache.delete(self.key)
        return super().form_valid(form)


@login_required
def orders(request):
    tab = request.GET.get("status", "")
    qs = Order.objects.all()
    if tab in Order.Status.values:
        qs = qs.filter(status=tab)
    else:
        tab = ""
        qs = qs.exclude(status=Order.Status.DONE)
    counts = dict(Order.objects.order_by().values_list("status").annotate(Count("id")))
    tabs = [("", "Активные", sum(v for k, v in counts.items() if k != "done"))]
    tabs += [(s.value, s.label, counts.get(s.value, 0)) for s in Order.Status]
    # ближайшие праздники сверху, выданные наоборот от последних
    qs = qs.order_by("-date", "-id") if tab == "done" else qs.order_by("date", "id")
    return render(request, "panel/orders.html", {"orders": qs[:200], "tabs": tabs, "tab": tab})


@login_required
def order(request, pk):
    o = get_object_or_404(Order, pk=pk)
    form = forms.NoteForm(request.POST or None, instance=o)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Заметка сохранена")
        return redirect("panel:order", pk)
    return render(request, "panel/order.html", {"o": o, "form": form, "statuses": Order.Status})


@login_required
@require_POST
def order_status(request, pk):
    o = get_object_or_404(Order, pk=pk)
    if request.POST.get("status") in Order.Status.values:
        o.status = request.POST["status"]
        o.save(update_fields=["status"])
        messages.success(request, f"Заказ №{o.pk}: {o.get_status_display().lower()}")
    return redirect("panel:order", pk) if request.POST.get("stay") else redirect("panel:orders")


@login_required
@require_POST
def order_delete(request, pk):
    get_object_or_404(Order, pk=pk).delete()
    messages.success(request, "Заказ удалён")
    return redirect("panel:orders")


@login_required
def cakes(request):
    return render(request, "panel/cakes.html", {"cakes": Cake.objects.all()})


def edit(request, form_class, back, title, obj=None, delete_url=None, **ctx):
    form = form_class(request.POST or None, request.FILES or None, instance=obj)
    if request.method == "POST":
        if form.is_valid():
            new = form.save(commit=False)
            if new.pk is None and hasattr(new, "position"):
                # новое показываем первым
                first = type(new).objects.order_by("position").values_list("position", flat=True).first()
                new.position = (first or 0) - 1
            new.save()
            messages.success(request, "Сохранено. Изменения уже на сайте")
            return redirect(back)
        messages.error(request, "Не сохранено: проверьте поля, отмеченные красным")
    return render(request, "panel/form.html", {
        "form": form, "title": title, "back": back, "obj": obj, "delete_url": delete_url, **ctx})


@login_required
def cake(request, pk=None):
    obj = get_object_or_404(Cake, pk=pk) if pk else None
    return edit(request, forms.CakeForm, "panel:cakes", obj.name if obj else "Новый торт", obj,
                "panel:cake_delete" if obj else None)


@login_required
@require_POST
def cake_delete(request, pk):
    get_object_or_404(Cake, pk=pk).delete()
    messages.success(request, "Торт удалён")
    return redirect("panel:cakes")


@login_required
@require_POST
def cake_move(request, pk):
    """Поднять торт на первое место каталога."""
    get_object_or_404(Cake, pk=pk)
    Cake.objects.exclude(pk=pk).update(position=F("position") + 1)
    Cake.objects.filter(pk=pk).update(position=0)
    messages.success(request, "Торт теперь первый в каталоге")
    return redirect("panel:cakes")


@login_required
def gallery(request):
    return render(request, "panel/gallery.html", {"photos": GalleryPhoto.objects.all()})


@login_required
def photo_add(request):
    return edit(request, forms.GalleryForm, "panel:gallery", "Новое фото")


@login_required
def photo_edit(request, pk):
    return edit(request, forms.GalleryForm, "panel:gallery", "Фото в галерее",
                get_object_or_404(GalleryPhoto, pk=pk), "panel:photo_delete")


@login_required
@require_POST
def photo_delete(request, pk):
    get_object_or_404(GalleryPhoto, pk=pk).delete()
    messages.success(request, "Фото удалено")
    return redirect("panel:gallery")


@login_required
def more(request):
    return render(request, "panel/more.html", {"s": SiteSettings.load()})


@login_required
def promo(request):
    return edit(request, forms.PromoForm, "panel:more", "Торт недели и акции", SiteSettings.load())


@login_required
def contacts(request):
    return edit(request, forms.ContactsForm, "panel:more", "Контакты", SiteSettings.load())


@login_required
def about(request):
    return edit(request, forms.AboutForm, "panel:more", "О нас", SiteSettings.load())


@login_required
def prices(request):
    fs = forms.OptionFormSet(request.POST or None, queryset=BuilderOption.objects.all())
    if request.method == "POST":
        if fs.is_valid():
            fs.save()
            messages.success(request, "Сохранено. Цены уже на сайте")
            return redirect("panel:more")
        messages.error(request, "Не сохранено: проверьте цены")
    hints = {"size": "доплата к размеру", "filling": "сом за 1 кг", "cream": "сом за 1 кг", "decor": "сом за весь торт"}
    groups = [(g.label, hints[g.value], [f for f in fs if f.instance.group == g]) for g in BuilderOption.Group]
    return render(request, "panel/prices.html", {"fs": fs, "groups": groups})


@login_required
def reviews(request):
    return render(request, "panel/reviews.html", {"reviews": Review.objects.all()})


@login_required
def review(request, pk=None):
    obj = get_object_or_404(Review, pk=pk) if pk else None
    return edit(request, forms.ReviewForm, "panel:reviews", "Отзыв" if obj else "Новый отзыв", obj,
                "panel:review_delete" if obj else None)


@login_required
@require_POST
def review_delete(request, pk):
    get_object_or_404(Review, pk=pk).delete()
    messages.success(request, "Отзыв удалён")
    return redirect("panel:reviews")
