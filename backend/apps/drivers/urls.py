from django.urls import path
from .views import (
    DriverProfileView, DriverTripListView, DriverUpdateTripStatusView,
    DriverDashboardView, DriverDocumentUploadView, DriverSubmitVerificationView,
    OwnerDriverListView,
    AdminDriverListView, AdminDriverDetailView, AdminDriverApproveView,
)
from .marketplace_views import (
    MarketplaceDriverListView, HireDriverView, FleetOwnerMyDriversView,
    FleetOwnerReleaseDriverView, FleetOwnerAssignVehicleView,
    PrivateDriverView, PrivateDriverDetailView,
    DriverAvailabilityUpdateView, DriverEmploymentView,
    AdminDriverSuspendView, AdminDriverReactivateView,
)

urlpatterns = [
    path('profile/', DriverProfileView.as_view(), name='driver-profile'),
    path('dashboard/', DriverDashboardView.as_view(), name='driver-dashboard'),
    path('documents/', DriverDocumentUploadView.as_view(), name='driver-document-upload'),
    path('documents/<int:pk>/', DriverDocumentUploadView.as_view(), name='driver-document-delete'),
    path('submit-verification/', DriverSubmitVerificationView.as_view(), name='driver-submit-verification'),
    path('trips/', DriverTripListView.as_view(), name='driver-trips'),
    path('trips/<uuid:pk>/status/', DriverUpdateTripStatusView.as_view(), name='driver-trip-status'),
    path('available/', OwnerDriverListView.as_view(), name='owner-driver-list'),
    path('admin/', AdminDriverListView.as_view(), name='admin-driver-list'),
    path('admin/<uuid:pk>/', AdminDriverDetailView.as_view(), name='admin-driver-detail'),
    path('admin/<uuid:pk>/approve/', AdminDriverApproveView.as_view(), name='admin-driver-approve'),

    # --- Driver Marketplace & Fleet Owner Driver Management (additive) ---
    path('marketplace/', MarketplaceDriverListView.as_view(), name='driver-marketplace'),
    path('marketplace/<uuid:pk>/hire/', HireDriverView.as_view(), name='driver-hire'),
    path('my-drivers/', FleetOwnerMyDriversView.as_view(), name='fleet-owner-my-drivers'),
    path('my-drivers/<uuid:pk>/release/', FleetOwnerReleaseDriverView.as_view(), name='fleet-owner-release-driver'),
    path('my-drivers/<uuid:pk>/assign-vehicle/', FleetOwnerAssignVehicleView.as_view(), name='fleet-owner-assign-vehicle'),
    path('private/', PrivateDriverView.as_view(), name='private-driver-list'),
    path('private/<uuid:pk>/', PrivateDriverDetailView.as_view(), name='private-driver-detail'),
    path('availability/', DriverAvailabilityUpdateView.as_view(), name='driver-availability'),
    path('employment/', DriverEmploymentView.as_view(), name='driver-employment'),
    path('admin/<uuid:pk>/suspend/', AdminDriverSuspendView.as_view(), name='admin-driver-suspend'),
    path('admin/<uuid:pk>/reactivate/', AdminDriverReactivateView.as_view(), name='admin-driver-reactivate'),
]
