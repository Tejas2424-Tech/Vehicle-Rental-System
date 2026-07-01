from django.db import models
from django.utils.translation import gettext_lazy as _


class DailyAnalytics(models.Model):
    date = models.DateField(unique=True, db_index=True)
    total_bookings = models.PositiveIntegerField(default=0)
    completed_bookings = models.PositiveIntegerField(default=0)
    cancelled_bookings = models.PositiveIntegerField(default=0)
    new_users = models.PositiveIntegerField(default=0)
    new_vehicles = models.PositiveIntegerField(default=0)
    total_revenue = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    platform_revenue = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    active_vehicles = models.PositiveIntegerField(default=0)
    active_drivers = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'daily_analytics'
        ordering = ['-date']


class VehicleAnalytics(models.Model):
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='analytics')
    date = models.DateField(db_index=True)
    total_bookings = models.PositiveIntegerField(default=0)
    total_revenue = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    utilization_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    total_km = models.PositiveIntegerField(default=0)
    avg_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)

    class Meta:
        db_table = 'vehicle_analytics'
        unique_together = ('vehicle', 'date')
        ordering = ['-date']


class UserAnalytics(models.Model):
    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='analytics')
    date = models.DateField(db_index=True)
    total_bookings = models.PositiveIntegerField(default=0)
    total_spent = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        db_table = 'user_analytics'
        unique_together = ('user', 'date')
