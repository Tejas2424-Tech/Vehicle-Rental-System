from rest_framework.permissions import BasePermission
from .models import UserRole


class IsCustomer(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == UserRole.CUSTOMER


class IsFleetOwner(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == UserRole.FLEET_OWNER


class IsDriver(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == UserRole.DRIVER


class IsBusiness(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == UserRole.BUSINESS


class IsAdminUser(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role in (UserRole.ADMIN, UserRole.SUPER_ADMIN)
        )


class IsOwnerOrAdmin(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.user.role in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
            return True
        if hasattr(obj, 'user'):
            return obj.user == request.user
        if hasattr(obj, 'owner'):
            return obj.owner == request.user
        if hasattr(obj, 'customer'):
            return obj.customer == request.user
        return False


class IsFleetOwnerOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role in (UserRole.FLEET_OWNER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
        )


class IsVerifiedFleetOwner(BasePermission):
    message = 'Your fleet owner account must be verified to perform this action.'

    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        if request.user.role != UserRole.FLEET_OWNER:
            return False
        try:
            profile = request.user.fleet_owner_profile
            return profile.verification_status == 'approved'
        except Exception:
            return False
