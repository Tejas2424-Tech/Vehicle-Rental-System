from django.urls import re_path
from .consumers import VehicleTrackingConsumer

websocket_urlpatterns = [
    re_path(r'ws/tracking/(?P<booking_id>[0-9a-f-]+)/$', VehicleTrackingConsumer.as_asgi()),
]
