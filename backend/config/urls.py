from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

urlpatterns = [
    path("admin/", admin.site.urls),

    # Đăng nhập lấy JWT token
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    # Các API nghiệp vụ nằm trong app academic
    path("api/academic/", include("academic.urls")),

    # API chạy thuật toán tối ưu thời khóa biểu
    path("api/scheduler/", include("scheduler.urls")),
]
