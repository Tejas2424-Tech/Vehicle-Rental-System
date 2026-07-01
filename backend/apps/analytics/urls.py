from django.urls import path
from .views import AdminDashboardView, FleetOwnerAnalyticsView

urlpatterns = [
    path('admin/dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('fleet-owner/', FleetOwnerAnalyticsView.as_view(), name='fleet-owner-analytics'),
]
