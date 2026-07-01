from django.urls import path
from .views import VehicleReviewListView, CreateReviewView

urlpatterns = [
    path('vehicle/<uuid:vehicle_id>/', VehicleReviewListView.as_view(), name='vehicle-reviews'),
    path('create/', CreateReviewView.as_view(), name='review-create'),
]
