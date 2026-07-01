import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _


class NotificationType(models.TextChoices):
    BOOKING_PENDING = 'booking_pending', _('Booking Pending')
    BOOKING_APPROVED = 'booking_approved', _('Booking Approved')
    BOOKING_REJECTED = 'booking_rejected', _('Booking Rejected')
    DRIVER_ASSIGNED = 'driver_assigned', _('Driver Assigned')
    TRIP_STARTED = 'trip_started', _('Trip Started')
    TRIP_COMPLETED = 'trip_completed', _('Trip Completed')
    PAYMENT_SUCCESS = 'payment_success', _('Payment Successful')
    PAYMENT_FAILED = 'payment_failed', _('Payment Failed')
    REFUND_INITIATED = 'refund_initiated', _('Refund Initiated')
    REFUND_COMPLETED = 'refund_completed', _('Refund Completed')
    BOOKING_CANCELLED = 'booking_cancelled', _('Booking Cancelled')
    VEHICLE_APPROVED = 'vehicle_approved', _('Vehicle Approved')
    VEHICLE_REJECTED = 'vehicle_rejected', _('Vehicle Rejected')
    DRIVER_APPROVED = 'driver_approved', _('Driver Approved')
    DRIVER_REJECTED = 'driver_rejected', _('Driver Rejected')
    DOCUMENT_EXPIRED = 'document_expired', _('Document Expired')
    MAINTENANCE_DUE = 'maintenance_due', _('Maintenance Due')
    GENERAL = 'general', _('General')
    PROMO = 'promo', _('Promotion')


class Notification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=30, choices=NotificationType.choices)
    title = models.CharField(max_length=255)
    message = models.TextField()
    data = models.JSONField(default=dict, blank=True)

    is_read = models.BooleanField(default=False)
    is_sent_push = models.BooleanField(default=False)
    is_sent_email = models.BooleanField(default=False)

    related_booking = models.ForeignKey(
        'bookings.Booking', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='notifications'
    )
    related_vehicle = models.ForeignKey(
        'vehicles.Vehicle', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='notifications'
    )

    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        indexes = [
            models.Index(fields=['user', 'is_read', '-created_at']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.notification_type} → {self.user.email}'


class NotificationTemplate(models.Model):
    notification_type = models.CharField(
        max_length=30, choices=NotificationType.choices, unique=True
    )
    title_template = models.CharField(max_length=255)
    message_template = models.TextField()
    email_subject = models.CharField(max_length=255, null=True, blank=True)
    email_body_template = models.TextField(null=True, blank=True)
    send_push = models.BooleanField(default=True)
    send_email = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'notification_templates'
