from django.urls import path
from .views import (
    CreateBookingView, CustomerBookingListView, CustomerBookingDetailView,
    CancelBookingView, OwnerBookingListView, OwnerApproveBookingView,
    OwnerAssignDriverView, AdminBookingListView,
    CustomerDashboardView, FleetOwnerDashboardView,
)

urlpatterns = [
    # Customer
    path('', CustomerBookingListView.as_view(), name='booking-list'),
    path('create/', CreateBookingView.as_view(), name='booking-create'),
    path('<uuid:pk>/', CustomerBookingDetailView.as_view(), name='booking-detail'),
    path('<uuid:pk>/cancel/', CancelBookingView.as_view(), name='booking-cancel'),

    # Fleet Owner
    path('owner/', OwnerBookingListView.as_view(), name='owner-booking-list'),
    path('owner/<uuid:pk>/approve/', OwnerApproveBookingView.as_view(), name='owner-booking-approve'),
    path('owner/<uuid:pk>/assign-driver/', OwnerAssignDriverView.as_view(), name='owner-assign-driver'),

    # Admin
    path('admin/', AdminBookingListView.as_view(), name='admin-booking-list'),

    # Dashboards
    path('dashboard/customer/', CustomerDashboardView.as_view(), name='customer-dashboard'),
    path('dashboard/fleet-owner/', FleetOwnerDashboardView.as_view(), name='fleet-owner-dashboard'),
]
