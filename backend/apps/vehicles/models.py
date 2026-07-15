import uuid
from decimal import Decimal
from django.db import models
from django.utils.translation import gettext_lazy as _
from django.core.validators import MinValueValidator, MaxValueValidator


class VehicleCategory(models.TextChoices):
    PICKUP_TRUCK = 'pickup_truck', _('Pickup Truck')
    MINI_TRUCK = 'mini_truck', _('Mini Truck')
    TATA_ACE = 'tata_ace', _('Tata Ace')
    CONTAINER_TRUCK = 'container_truck', _('Container Truck')
    TRAILER = 'trailer', _('Trailer')
    TEMPO_TRAVELLER = 'tempo_traveller', _('Tempo Traveller')
    BUS = 'bus', _('Bus')
    CRANE = 'crane', _('Crane')
    TIPPER = 'tipper', _('Tipper')
    EXCAVATOR = 'excavator', _('Excavator')
    FLATBED = 'flatbed', _('Flatbed')
    TANKER = 'tanker', _('Tanker')
    REFRIGERATED = 'refrigerated', _('Refrigerated Truck')
    OTHER = 'other', _('Other')


class FuelType(models.TextChoices):
    DIESEL = 'diesel', _('Diesel')
    PETROL = 'petrol', _('Petrol')
    CNG = 'cng', _('CNG')
    ELECTRIC = 'electric', _('Electric')
    HYBRID = 'hybrid', _('Hybrid')


class VehicleStatus(models.TextChoices):
    AVAILABLE = 'available', _('Available')
    BOOKED = 'booked', _('Booked')
    MAINTENANCE = 'maintenance', _('Under Maintenance')
    INACTIVE = 'inactive', _('Inactive')
    PENDING_APPROVAL = 'pending_approval', _('Pending Approval')
    REJECTED = 'rejected', _('Rejected')


class TransmissionType(models.TextChoices):
    MANUAL = 'manual', _('Manual')
    AUTOMATIC = 'automatic', _('Automatic')


class Vehicle(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='owned_vehicles')
    fleet = models.ForeignKey('fleets.Fleet', on_delete=models.SET_NULL, null=True, blank=True, related_name='vehicles')

    # Basic Info
    name = models.CharField(max_length=255)
    category = models.CharField(max_length=30, choices=VehicleCategory.choices)
    brand = models.CharField(max_length=100)
    model = models.CharField(max_length=100)
    year = models.PositiveIntegerField(
        validators=[MinValueValidator(1990), MaxValueValidator(2030)]
    )
    registration_number = models.CharField(max_length=20, unique=True, db_index=True)
    color = models.CharField(max_length=50, null=True, blank=True)
    chassis_number = models.CharField(max_length=50, null=True, blank=True)
    engine_number = models.CharField(max_length=50, null=True, blank=True)

    # Specifications
    capacity_tons = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    capacity_cubic_feet = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    seating_capacity = models.PositiveIntegerField(null=True, blank=True)
    fuel_type = models.CharField(max_length=20, choices=FuelType.choices, default=FuelType.DIESEL)
    transmission = models.CharField(max_length=20, choices=TransmissionType.choices, default=TransmissionType.MANUAL)
    mileage_kmpl = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    engine_cc = models.PositiveIntegerField(null=True, blank=True)
    length_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    width_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    height_ft = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    # Pricing
    # Defaults to 0 = "not priced yet": a fleet owner adds the vehicle first, then sets the
    # rate in the Pricing section (which writes the computed rate back onto this field).
    price_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    price_per_week = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    price_per_month = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    price_per_km = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    minimum_days = models.PositiveIntegerField(default=1)
    security_deposit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    driver_cost_per_day = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    # Location
    location_city = models.CharField(max_length=100, db_index=True)
    location_state = models.CharField(max_length=100, db_index=True)
    location_pincode = models.CharField(max_length=10, null=True, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    # Features
    has_gps = models.BooleanField(default=False)
    has_ac = models.BooleanField(default=False)
    has_insurance = models.BooleanField(default=True)
    driver_available = models.BooleanField(default=False)
    is_driver_mandatory = models.BooleanField(default=False)

    # Status
    status = models.CharField(max_length=20, choices=VehicleStatus.choices, default=VehicleStatus.PENDING_APPROVAL)
    is_featured = models.BooleanField(default=False)
    description = models.TextField(null=True, blank=True)

    # Verification
    is_verified = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='verified_vehicles'
    )
    rejection_reason = models.TextField(null=True, blank=True)

    # Stats
    total_bookings = models.PositiveIntegerField(default=0)
    total_earnings = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    total_reviews = models.PositiveIntegerField(default=0)
    total_km_run = models.PositiveIntegerField(default=0)

    # Maintenance
    last_service_date = models.DateField(null=True, blank=True)
    next_service_date = models.DateField(null=True, blank=True)
    service_interval_km = models.PositiveIntegerField(default=10000)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'vehicles'
        indexes = [
            models.Index(fields=['category', 'status', 'location_city']),
            models.Index(fields=['owner', 'status']),
            models.Index(fields=['price_per_day']),
            models.Index(fields=['is_featured', 'status']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name} ({self.registration_number})'

    def get_effective_price(self, days):
        # Decimal throughout: `days / 30` is a float, and Decimal * float raises TypeError,
        # which crashed every 7+ day quote on a vehicle with a weekly/monthly rate.
        days = Decimal(str(days))
        if days >= 30 and self.price_per_month:
            return self.price_per_month * (days / Decimal('30'))
        if days >= 7 and self.price_per_week:
            return self.price_per_week * (days / Decimal('7'))
        return self.price_per_day * days

    def submit_for_review(self):
        """Send the vehicle (back) into the admin approval queue.

        Called whenever a fleet owner changes a listing — its details or photos —
        so a super admin must re-verify before it is shown to customers again.
        """
        self.status = VehicleStatus.PENDING_APPROVAL
        self.is_verified = False
        self.verified_at = None
        self.verified_by = None
        self.save(update_fields=['status', 'is_verified', 'verified_at', 'verified_by', 'updated_at'])


class VehicleImage(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='vehicles/images/')
    caption = models.CharField(max_length=255, null=True, blank=True)
    is_primary = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'vehicle_images'
        ordering = ['order', '-is_primary']

    def save(self, *args, **kwargs):
        if self.is_primary:
            VehicleImage.objects.filter(vehicle=self.vehicle, is_primary=True).update(is_primary=False)
        super().save(*args, **kwargs)


class DocumentType(models.TextChoices):
    RC_BOOK = 'rc_book', _('RC Book')
    INSURANCE = 'insurance', _('Insurance Certificate')
    FITNESS = 'fitness', _('Fitness Certificate')
    PERMIT = 'permit', _('Permit')
    PUC = 'puc', _('PUC Certificate')
    TAX = 'tax', _('Road Tax')
    OTHER = 'other', _('Other')


class VehicleDocument(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', _('Pending Review')
        APPROVED = 'approved', _('Approved')
        REJECTED = 'rejected', _('Rejected')
        EXPIRED = 'expired', _('Expired')

    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='documents')
    document_type = models.CharField(max_length=20, choices=DocumentType.choices)
    document_file = models.FileField(upload_to='vehicles/documents/')
    document_number = models.CharField(max_length=100, null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    rejection_reason = models.TextField(null=True, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='verified_documents'
    )

    class Meta:
        db_table = 'vehicle_documents'
        unique_together = ('vehicle', 'document_type')

    def is_expired(self):
        from django.utils import timezone
        if self.expiry_date:
            return self.expiry_date < timezone.now().date()
        return False


class VehicleAvailability(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='availability')
    blocked_from = models.DateField()
    blocked_to = models.DateField()
    reason = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'vehicle_availability'

    def __str__(self):
        return f'{self.vehicle} blocked {self.blocked_from} – {self.blocked_to}'


class VehicleFeature(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name='features')
    name = models.CharField(max_length=100)
    icon = models.CharField(max_length=50, null=True, blank=True)

    class Meta:
        db_table = 'vehicle_features'


# Dynamic Fleet Pricing models (operating costs, commissions, distance slabs, platform config).
from .pricing_models import (  # noqa: E402,F401
    PlatformPricingConfig, CategoryPricingDefault, VehiclePricing, DistanceSlab,
    TripType, CommissionType,
)
