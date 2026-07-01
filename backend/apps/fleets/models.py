import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _


class Fleet(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='fleets')
    name = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    logo = models.ImageField(upload_to='fleets/logos/', null=True, blank=True)
    is_active = models.BooleanField(default=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    state = models.CharField(max_length=100, null=True, blank=True)

    total_revenue = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total_bookings = models.PositiveIntegerField(default=0)
    utilization_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'fleets'

    def __str__(self):
        return f'{self.name} ({self.owner.full_name})'

    @property
    def vehicle_count(self):
        return self.vehicles.count()

    @property
    def active_vehicle_count(self):
        return self.vehicles.filter(status='available').count()
