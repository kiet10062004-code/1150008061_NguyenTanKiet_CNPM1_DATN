from django.urls import path
from .views import goi_y_thoi_khoa_bieu

urlpatterns = [
    path("goi-y/", goi_y_thoi_khoa_bieu, name="goi-y-thoi-khoa-bieu"),
]
