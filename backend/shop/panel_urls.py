from django.contrib.auth.views import LogoutView, PasswordChangeView
from django.urls import path, reverse_lazy

from . import panel as p

app_name = "panel"
urlpatterns = [
    path("", p.orders, name="orders"),
    path("login/", p.Login.as_view(), name="login"),
    path("logout/", LogoutView.as_view(next_page="panel:login"), name="logout"),
    path("password/", PasswordChangeView.as_view(
        template_name="panel/form.html", success_url=reverse_lazy("panel:more"),
        extra_context={"title": "Сменить пароль", "back": "panel:more"}), name="password"),
    path("orders/<int:pk>/", p.order, name="order"),
    path("orders/<int:pk>/status/", p.order_status, name="order_status"),
    path("orders/<int:pk>/delete/", p.order_delete, name="order_delete"),
    path("cakes/", p.cakes, name="cakes"),
    path("cakes/new/", p.cake, name="cake_new"),
    path("cakes/<int:pk>/", p.cake, name="cake"),
    path("cakes/<int:pk>/delete/", p.cake_delete, name="cake_delete"),
    path("cakes/<int:pk>/first/", p.cake_move, name="cake_move"),
    path("gallery/", p.gallery, name="gallery"),
    path("gallery/new/", p.photo_add, name="photo_new"),
    path("gallery/<int:pk>/", p.photo_edit, name="photo"),
    path("gallery/<int:pk>/delete/", p.photo_delete, name="photo_delete"),
    path("more/", p.more, name="more"),
    path("more/promo/", p.promo, name="promo"),
    path("more/contacts/", p.contacts, name="contacts"),
    path("more/about/", p.about, name="about"),
    path("more/prices/", p.prices, name="prices"),
    path("more/reviews/", p.reviews, name="reviews"),
    path("more/reviews/new/", p.review, name="review_new"),
    path("more/reviews/<int:pk>/", p.review, name="review"),
    path("more/reviews/<int:pk>/delete/", p.review_delete, name="review_delete"),
]
