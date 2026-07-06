import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _
from phonenumber_field.modelfields import PhoneNumberField
from simple_history.models import HistoricalRecords


class DriverVerificationStatus(models.TextChoices):
    PENDING = 'pending', _('Pending')
    UNDER_REVIEW = 'under_review', _('Under Review')
    APPROVED = 'approved', _('Approved')
    REJECTED = 'rejected', _('Rejected')
    SUSPENDED = 'suspended', _('Suspended')


class DriverDocumentType(models.TextChoices):
    AADHAAR_FRONT = 'aadhaar_front', _('Aadhaar Card (Front)')
    AADHAAR_BACK = 'aadhaar_back', _('Aadhaar Card (Back)')
    PAN = 'pan', _('PAN Card')
    LICENSE_FRONT = 'license_front', _('Driving License (Front)')
    LICENSE_BACK = 'license_back', _('Driving License (Back)')
    SELFIE = 'selfie', _('Selfie Photograph')
    POLICE_VERIFICATION = 'police_verification', _('Police Verification Certificate')
    MEDICAL_FITNESS = 'medical_fitness', _('Medical Fitness Certificate')


# The documents every driver must upload (and have individually approved) before
# their overall verification can be approved.
REQUIRED_DRIVER_DOCUMENTS = [choice.value for choice in DriverDocumentType]


class Driver(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField('users.User', on_delete=models.CASCADE, related_name='driver_profile')
    fleet_owner = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='fleet_drivers'
    )

    # Personal
    date_of_birth = models.DateField(null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    state = models.CharField(max_length=100, null=True, blank=True)
    emergency_contact = PhoneNumberField(null=True, blank=True)
    emergency_contact_name = models.CharField(max_length=100, null=True, blank=True)
    blood_group = models.CharField(max_length=5, null=True, blank=True)

    # License
    license_number = models.CharField(max_length=30, unique=True, db_index=True)
    license_type = models.CharField(max_length=50, null=True, blank=True)
    license_expiry = models.DateField(null=True, blank=True)
    license_document = models.FileField(upload_to='drivers/license/', null=True, blank=True)

    # Aadhaar
    aadhaar_number = models.CharField(max_length=12, null=True, blank=True)
    aadhaar_document = models.FileField(upload_to='drivers/aadhaar/', null=True, blank=True)

    # PAN
    pan_number = models.CharField(max_length=10, null=True, blank=True)
    pan_document = models.FileField(upload_to='drivers/pan/', null=True, blank=True)

    # Bank
    bank_account_number = models.CharField(max_length=20, null=True, blank=True)
    bank_ifsc = models.CharField(max_length=15, null=True, blank=True)
    bank_name = models.CharField(max_length=100, null=True, blank=True)
    upi_id = models.CharField(max_length=100, null=True, blank=True)

    # Status & Stats
    verification_status = models.CharField(
        max_length=20, choices=DriverVerificationStatus.choices,
        default=DriverVerificationStatus.PENDING
    )
    rejection_reason = models.TextField(null=True, blank=True)
    is_available = models.BooleanField(default=True)
    is_on_trip = models.BooleanField(default=False)
    current_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    current_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_location_update = models.DateTimeField(null=True, blank=True)

    total_trips = models.PositiveIntegerField(default=0)
    total_earnings = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    total_reviews = models.PositiveIntegerField(default=0)
    total_km_driven = models.PositiveIntegerField(default=0)

    experience_years = models.PositiveIntegerField(default=0)
    languages = models.JSONField(default=list, blank=True)

    availability_status = models.CharField(
        max_length=20, default='available',
        choices=[('available', 'Available'), ('busy', 'Busy'), ('on_trip', 'On Trip'), ('offline', 'Offline')]
    )
    vehicle_types = models.JSONField(default=list, blank=True)

    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='verified_drivers'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    history = HistoricalRecords()

    class Meta:
        db_table = 'drivers'
        indexes = [
            models.Index(fields=['verification_status', 'is_available']),
            models.Index(fields=['fleet_owner', 'verification_status']),
        ]

    def __str__(self):
        return f'Driver: {self.user.full_name} ({self.license_number})'

    @classmethod
    def get_or_create_for_user(cls, user):
        """Fetch this user's driver profile, creating a stub on first access.

        `license_number` is unique and required, so a brand-new driver needs a
        *unique* placeholder — not a shared constant. The previous code used a
        literal 'PENDING' for every new driver, so the second driver to reach
        this path collided on the unique constraint (IntegrityError → upload
        failed). The driver replaces this stub with their real licence number
        from the verification/profile screen.
        """
        return cls.objects.get_or_create(
            user=user,
            defaults={'license_number': f'PENDING-{uuid.uuid4().hex[:20]}'},
        )

    @property
    def missing_documents(self):
        """Required document types this driver has not uploaded yet."""
        uploaded = set(self.documents.values_list('document_type', flat=True))
        return [doc_type for doc_type in REQUIRED_DRIVER_DOCUMENTS if doc_type not in uploaded]

    @property
    def rejected_documents(self):
        """Document types currently marked rejected (the driver must re-upload these)."""
        return list(
            self.documents.filter(status=DriverDocument.Status.REJECTED)
            .values_list('document_type', flat=True)
        )

    @property
    def all_documents_approved(self):
        """True only when all required documents exist and are individually approved."""
        if self.missing_documents:
            return False
        approved = set(
            self.documents.filter(status=DriverDocument.Status.APPROVED)
            .values_list('document_type', flat=True)
        )
        return all(doc_type in approved for doc_type in REQUIRED_DRIVER_DOCUMENTS)


class DriverDocument(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', _('Pending Review')
        APPROVED = 'approved', _('Approved')
        REJECTED = 'rejected', _('Rejected')

    driver = models.ForeignKey(Driver, on_delete=models.CASCADE, related_name='documents')
    document_type = models.CharField(max_length=30, choices=DriverDocumentType.choices)
    document_file = models.FileField(upload_to='drivers/documents/')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    rejection_reason = models.TextField(null=True, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='verified_driver_documents'
    )

    history = HistoricalRecords()

    class Meta:
        db_table = 'driver_documents'
        unique_together = ('driver', 'document_type')
        ordering = ['document_type']

    def __str__(self):
        return f'{self.get_document_type_display()} for {self.driver.license_number} ({self.status})'


class TripStatus(models.TextChoices):
    ASSIGNED = 'assigned', _('Assigned')
    ACCEPTED = 'accepted', _('Accepted')
    STARTED = 'started', _('Started')
    PICKUP_REACHED = 'pickup_reached', _('Pickup Reached')
    IN_TRANSIT = 'in_transit', _('In Transit')
    DELIVERED = 'delivered', _('Delivered')
    COMPLETED = 'completed', _('Completed')
    CANCELLED = 'cancelled', _('Cancelled')


class Trip(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.OneToOneField('bookings.Booking', on_delete=models.CASCADE, related_name='trip')
    driver = models.ForeignKey(Driver, on_delete=models.CASCADE, related_name='trips')
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='trips')

    status = models.CharField(max_length=20, choices=TripStatus.choices, default=TripStatus.ASSIGNED)

    started_at = models.DateTimeField(null=True, blank=True)
    pickup_reached_at = models.DateTimeField(null=True, blank=True)
    transit_started_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    start_odometer = models.PositiveIntegerField(null=True, blank=True)
    end_odometer = models.PositiveIntegerField(null=True, blank=True)
    actual_distance_km = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    start_photo = models.ImageField(upload_to='trips/photos/', null=True, blank=True)
    end_photo = models.ImageField(upload_to='trips/photos/', null=True, blank=True)

    driver_notes = models.TextField(null=True, blank=True)
    customer_notes = models.TextField(null=True, blank=True)
    admin_notes = models.TextField(null=True, blank=True)

    driver_earnings = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'trips'
        ordering = ['-created_at']

    def __str__(self):
        return f'Trip for {self.booking.booking_number}'


class TripLocation(models.Model):
    trip = models.ForeignKey(Trip, on_delete=models.CASCADE, related_name='locations')
    driver = models.ForeignKey(Driver, on_delete=models.CASCADE)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    speed_kmph = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    heading = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'trip_locations'
        indexes = [models.Index(fields=['trip', 'recorded_at'])]


# Marketplace & fleet-owner driver management models (isolated additive feature).
# Imported here so Django's app registry picks them up during migrations.
from .marketplace_models import PrivateDriver, DriverHiring  # noqa: E402,F401
