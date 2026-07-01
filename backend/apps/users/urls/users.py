from django.urls import path
from apps.users.views.user_views import (
    MeView, CustomerProfileView, FleetOwnerProfileView,
    AdminUserListView, AdminUserDetailView,
    AdminToggleUserActiveView, AdminApproveFleetOwnerView,
)

urlpatterns = [
    path('me/', MeView.as_view(), name='user-me'),
    path('me/customer-profile/', CustomerProfileView.as_view(), name='user-customer-profile'),
    path('me/fleet-owner-profile/', FleetOwnerProfileView.as_view(), name='user-fleet-owner-profile'),

    # Admin
    path('admin/', AdminUserListView.as_view(), name='admin-user-list'),
    path('admin/<uuid:pk>/', AdminUserDetailView.as_view(), name='admin-user-detail'),
    path('admin/<uuid:pk>/toggle-active/', AdminToggleUserActiveView.as_view(), name='admin-user-toggle'),
    path('admin/fleet-owner/<int:pk>/approve/', AdminApproveFleetOwnerView.as_view(), name='admin-approve-fleet-owner'),
]
