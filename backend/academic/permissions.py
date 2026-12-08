from rest_framework.permissions import BasePermission


class LaQuanTriVien(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_staff)


class LaCanBoDaoTao(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and hasattr(request.user, "canbodaotao"))
    
class LaQuanTriHoacCanBoDaoTao(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and (user.is_staff or hasattr(user, "canbodaotao")))