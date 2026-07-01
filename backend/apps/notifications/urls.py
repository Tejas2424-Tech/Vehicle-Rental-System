from django.urls import path
from .views import NotificationListView, MarkNotificationReadView, UpdateFCMTokenView

urlpatterns = [
    path('', NotificationListView.as_view(), name='notification-list'),
    path('mark-read/', MarkNotificationReadView.as_view(), name='notification-mark-all-read'),
    path('<uuid:pk>/mark-read/', MarkNotificationReadView.as_view(), name='notification-mark-read'),
    path('fcm-token/', UpdateFCMTokenView.as_view(), name='notification-fcm-token'),
]
