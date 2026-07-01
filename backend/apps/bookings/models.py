import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils import timezone


def generate_booking_number():
    import random
    import string
    prefix = 'FLT'
    suffix = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
    return f'{prefix}{suffix}'


class BookingStatus(models.TextChoices):
    PENDING = 'pending', _('Pending')
    APPROVED = 'approved', _('Approved')
    PAYMENT_PENDING = 'payment_pending', _('Payment Pending')
    CONFIRMED = 'confirmed', _('Confirmed')
    DRIVER_ASSIGNED = 'driver_assigned', _('Driver Assigned')
    IN_PROGRESS = 'in_progress', _('In Progress')
    COMPLETED = 'completed', _('Completed')
    CANCELLED = 'cancelled', _('Cancelled')
    REJECTED = 'rejected', _('Rejected')
    EXPIRED = 'expired', _('Expired')


class PaymentStatus(models.TextChoices):
    PENDING = 'pending', _('Pending')
    PAID = 'paid', _('Paid')
    PARTIALLY_PAID = 'partially_paid', _('Partially Paid')
    REFUNDED = 'refunded', _('Refunded')
    FAILED = 'failed', _('Failed')


class Booking(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking_number = models.CharField(max_length=20, unique=True, db_index=True)

    customer = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='customer_bookings')
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='bookings')
    driver = models.ForeignKey(
        'drivers.Driver', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='assigned_bookings'
    )
    business = models.ForeignKey(
        'users.BusinessProfile', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='business_bookings'
    )

    # Dates
    pickup_date = models.DateTimeField()
    return_date = models.DateTimeField()
    actual_pickup_date = models.DateTimeField(null=True, blank=True)
    actual_return_date = models.DateTimeField(null=True, blank=True)
    total_days = models.PositiveIntegerField(default=1)

    # Locations
    pickup_address = models.TextField()
    drop_address = models.TextField()
    pickup_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    pickup_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    drop_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    drop_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    estimated_distance_km = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    actual_distance_km = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    # Driver
    with_driver = models.BooleanField(default=False)

    # Pricing
    base_amount = models.DecimalField(max_digits=12, decimal_places=2)
    driver_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    extra_km_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    gst_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    security_deposit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    owner_payout = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # Status
    status = models.CharField(max_length=20, choices=BookingStatus.choices, default=BookingStatus.PENDING)
    payment_status = models.CharField(
        max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.PENDING
    )

    # Cancellation
    cancellation_reason = models.TextField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='cancelled_bookings'
    )
    cancelled_at = models.DateTimeField(null=True, blank=True)

    # Notes
    customer_notes = models.TextField(null=True, blank=True)
    owner_notes = models.TextField(null=True, blank=True)
    admin_notes = models.TextField(null=True, blank=True)

    # Purpose (for business bookings)
    purpose = models.CharField(max_length=255, null=True, blank=True)
    cargo_description = models.TextField(null=True, blank=True)
    cargo_weight = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'bookings'
        indexes = [
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['vehicle', 'status']),
            models.Index(fields=['booking_number']),
            models.Index(fields=['pickup_date', 'return_date']),
            models.Index(fields=['status', 'payment_status']),
        ]
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.booking_number:
            self.booking_number = generate_booking_number()
            while Booking.objects.filter(booking_number=self.booking_number).exists():
                self.booking_number = generate_booking_number()
        if self.pickup_date and self.return_date:
            delta = self.return_date - self.pickup_date
            self.total_days = max(1, delta.days)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'Booking #{self.booking_number}'

    @property
    def duration_display(self):
        return f'{self.total_days} day{"s" if self.total_days > 1 else ""}'

    def can_cancel(self):
        return self.status in (
            BookingStatus.PENDING,
            BookingStatus.APPROVED,
            BookingStatus.PAYMENT_PENDING,
            BookingStatus.CONFIRMED,
        )


class BookingTimeline(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name='timeline')
    status = models.CharField(max_length=20, choices=BookingStatus.choices)
    message = models.TextField()
    created_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='booking_timeline_entries'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = 'booking_timeline'
        ordering = ['created_at']

    def __str__(self):
        return f'{self.booking.booking_number} → {self.status}'


class BookingDocument(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name='documents')
    document = models.FileField(upload_to='bookings/documents/')
    document_type = models.CharField(max_length=100)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'booking_documents'
