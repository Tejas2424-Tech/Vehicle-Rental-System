from django.urls import path
from .views import FleetListCreateView, FleetDetailView

urlpatterns = [
    path('', FleetListCreateView.as_view(), name='fleet-list'),
    path('<uuid:pk>/', FleetDetailView.as_view(), name='fleet-detail'),
]
