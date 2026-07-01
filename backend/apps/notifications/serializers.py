from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    booking_number = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id', 'notification_type', 'title', 'message', 'data',
            'is_read', 'booking_number', 'created_at', 'read_at'
        ]
        read_only_fields = ['id', 'created_at']

    def get_booking_number(self, obj):
        if obj.related_booking:
            return obj.related_booking.booking_number
        return None
