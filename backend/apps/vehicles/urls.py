from django.urls import path
from .views import (
    PublicVehicleListView, PublicVehicleDetailView,
    OwnerVehicleListView, OwnerVehicleCreateView, OwnerVehicleDetailView,
    VehicleImageUploadView, VehicleDocumentUploadView, VehicleAvailabilityView,
    PriceCalculatorView, AdminVehicleListView, AdminVehicleApproveView, AdminVehicleCreateView,
    AdminVehicleUpdateView, FeaturedVehiclesView,
)

urlpatterns = [
    # Public
    path('', PublicVehicleListView.as_view(), name='vehicle-list'),
    path('featured/', FeaturedVehiclesView.as_view(), name='vehicle-featured'),
    path('<uuid:id>/', PublicVehicleDetailView.as_view(), name='vehicle-detail'),
    path('price/calculate/', PriceCalculatorView.as_view(), name='vehicle-price-calculate'),

    # Fleet Owner
    path('my/', OwnerVehicleListView.as_view(), name='owner-vehicle-list'),
    path('my/create/', OwnerVehicleCreateView.as_view(), name='owner-vehicle-create'),
    path('my/<uuid:pk>/', OwnerVehicleDetailView.as_view(), name='owner-vehicle-detail'),
    path('my/<uuid:vehicle_id>/images/', VehicleImageUploadView.as_view(), name='vehicle-image-upload'),
    path('my/<uuid:vehicle_id>/images/<int:image_id>/', VehicleImageUploadView.as_view(), name='vehicle-image-delete'),
    path('my/<uuid:vehicle_id>/documents/', VehicleDocumentUploadView.as_view(), name='vehicle-document-upload'),
    path('my/<uuid:vehicle_id>/availability/', VehicleAvailabilityView.as_view(), name='vehicle-availability'),

    # Admin
    path('admin/', AdminVehicleListView.as_view(), name='admin-vehicle-list'),
    path('admin/create/', AdminVehicleCreateView.as_view(), name='admin-vehicle-create'),
    path('admin/<uuid:pk>/', AdminVehicleUpdateView.as_view(), name='admin-vehicle-update'),
    path('admin/<uuid:pk>/approve/', AdminVehicleApproveView.as_view(), name='admin-vehicle-approve'),
]
