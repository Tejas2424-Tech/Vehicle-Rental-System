from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework import generics
from django.utils import timezone
from apps.core.mixins import SuccessResponseMixin
from .models import Notification


class NotificationListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).select_related('related_booking')

    def get_serializer_class(self):
        from .serializers import NotificationSerializer
        return NotificationSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        from .serializers import NotificationSerializer
        serializer = NotificationSerializer(page if page else queryset, many=True)
        unread_count = Notification.objects.filter(user=request.user, is_read=False).count()
        if page:
            data = self.get_paginated_response(serializer.data).data
            data['unread_count'] = unread_count
            return self.success_response(data)
        return self.success_response({'results': serializer.data, 'unread_count': unread_count})


class MarkNotificationReadView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk=None):
        if pk:
            Notification.objects.filter(pk=pk, user=request.user).update(
                is_read=True, read_at=timezone.now()
            )
        else:
            Notification.objects.filter(user=request.user, is_read=False).update(
                is_read=True, read_at=timezone.now()
            )
        return self.success_response(message='Notifications marked as read.')


class UpdateFCMTokenView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get('fcm_token')
        if not token:
            from rest_framework.response import Response
            from rest_framework import status
            return Response(
                {'success': False, 'error': {'message': 'fcm_token required.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        request.user.fcm_token = token
        request.user.save(update_fields=['fcm_token'])
        return self.success_response(message='FCM token updated.')
