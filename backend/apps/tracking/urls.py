from django.urls import path
from .views import TrackingSessionView, ETAView, CreateTrackingSessionView

urlpatterns = [
    path('<uuid:booking_id>/', TrackingSessionView.as_view(), name='tracking-session'),
    path('<uuid:booking_id>/start/', CreateTrackingSessionView.as_view(), name='tracking-start'),
    path('<uuid:booking_id>/eta/', ETAView.as_view(), name='tracking-eta'),
]
