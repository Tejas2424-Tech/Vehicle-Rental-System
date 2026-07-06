import uuid
from django.db import models


class PrivateDriver(models.Model):
    """A driver added manually by a fleet owner — never visible in marketplace."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    fleet_owner = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='private_drivers')
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)
    email = models.EmailField(null=True, blank=True)
    photo = models.ImageField(upload_to='drivers/private/photos/', null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    license_number = models.CharField(max_length=50)
    license_expiry = models.DateField(null=True, blank=True)
    aadhaar_number = models.CharField(max_length=12, null=True, blank=True)
    pan_number = models.CharField(max_length=10, null=True, blank=True)
    experience_years = models.PositiveIntegerField(default=0)
    vehicle_types = models.JSONField(default=list, blank=True)
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    joining_date = models.DateField(null=True, blank=True)
    emergency_contact = models.CharField(max_length=20, null=True, blank=True)
    notes = models.TextField(null=True, blank=True)
    availability_status = models.CharField(
        max_length=20, default='available',
        choices=[('available', 'Available'), ('busy', 'Busy'), ('on_trip', 'On Trip'), ('offline', 'Offline')]
    )
    assigned_vehicle = models.ForeignKey(
        'vehicles.Vehicle', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='private_drivers'
    )
    document_file = models.FileField(upload_to='drivers/private/docs/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        app_label = 'drivers'
        db_table = 'private_drivers'
        ordering = ['-created_at']

    def __str__(self):
        return f'Private Driver: {self.name} ({self.fleet_owner})'


class DriverHiring(models.Model):
    """Records when a fleet owner hires a marketplace driver."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    driver = models.ForeignKey('drivers.Driver', on_delete=models.CASCADE, related_name='hiring_records')
    fleet_owner = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='hiring_records')
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    joining_date = models.DateField(null=True, blank=True)
    hired_at = models.DateTimeField(auto_now_add=True)
    released_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    assigned_vehicle = models.ForeignKey(
        'vehicles.Vehicle', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='driver_hirings'
    )

    class Meta:
        app_label = 'drivers'
        db_table = 'driver_hirings'
        ordering = ['-hired_at']

    def __str__(self):
        return f'{self.driver} hired by {self.fleet_owner}'
