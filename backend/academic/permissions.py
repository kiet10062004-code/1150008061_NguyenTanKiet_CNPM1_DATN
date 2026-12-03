from rest_framework.permissions import BasePermission


class LaQuanTriVien(BasePermission):
    """Quản trị viên: chỉ quản lý tài khoản, không đụng vào dữ liệu học vụ."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_staff)


class LaCanBoDaoTao(BasePermission):
    """Cán bộ đào tạo: quản lý học kỳ, học phần, lớp học phần, phòng học, kết quả đăng ký."""
    def has_permission(self, request, view):
        return bool(request.user and hasattr(request.user, "canbodaotao"))
    
class LaQuanTriHoacCanBoDaoTao(BasePermission):
    """Cho phép cả Quản trị viên lẫn Cán bộ đào tạo đọc dữ liệu (không phân biệt quyền ghi)."""
    def has_permission(self, request, view):
        user = request.user
        return bool(user and (user.is_staff or hasattr(user, "canbodaotao")))