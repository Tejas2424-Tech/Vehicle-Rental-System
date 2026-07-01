from django.urls import path
from .views import (
    DriverProfileView, DriverTripListView, DriverUpdateTripStatusView,
    DriverDashboardView, DriverDocumentUploadView, DriverSubmitVerificationView,
    OwnerDriverListView,
    AdminDriverListView, AdminDriverDetailView, AdminDriverApproveView,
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
]
