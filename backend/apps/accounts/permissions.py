from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Role


class IsSeller(BasePermission):
    message = "Only sellers can do this."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.role == Role.SELLER)


class IsBuyer(BasePermission):
    message = "Only buyers can do this."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.role == Role.BUYER)


class IsOwnerOrReadOnly(BasePermission):
    """Object-level: anyone may read, only the owner may write.

    The owner is read from `owner_field` on the view (default: "owner"),
    falling back to "seller" then "user" on the object.
    """

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        field = getattr(view, "owner_field", None)
        candidates = [field] if field else ["owner", "seller", "user"]
        for name in candidates:
            if name and hasattr(obj, name):
                return getattr(obj, name) == request.user
        return False
