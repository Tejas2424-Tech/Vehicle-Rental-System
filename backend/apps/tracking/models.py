import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _


class TrackingSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.OneToOneField('bookings.Booking', on_delete=models.CASCADE, related_name='tracking_session')
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE)
    driver = models.ForeignKey('drivers.Driver', on_delete=models.SET_NULL, null=True, blank=True)

    is_active = models.BooleanField(default=True)
    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    last_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    last_updated = models.DateTimeField(null=True, blank=True)
    last_speed_kmph = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    total_distance_km = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    route_polyline = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'tracking_sessions'


class TrackingPoint(models.Model):
    session = models.ForeignKey(TrackingSession, on_delete=models.CASCADE, related_name='points')
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    altitude = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    speed_kmph = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    heading = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    accuracy = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    timestamp = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'tracking_points'
        indexes = [models.Index(fields=['session', 'timestamp'])]
        ordering = ['timestamp']


class Geofence(models.Model):
    class Type(models.TextChoices):
        CIRCLE = 'circle', _('Circle')
        POLYGON = 'polygon', _('Polygon')

    name = models.CharField(max_length=255)
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='geofences')
    fence_type = models.CharField(max_length=20, choices=Type.choices, default=Type.CIRCLE)
    center_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    center_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    radius_meters = models.PositiveIntegerField(null=True, blank=True)
    polygon_coordinates = models.JSONField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'geofences'


class GeofenceAlert(models.Model):
    class AlertType(models.TextChoices):
        ENTER = 'enter', _('Entered Geofence')
        EXIT = 'exit', _('Exited Geofence')

    geofence = models.ForeignKey(Geofence, on_delete=models.CASCADE, related_name='alerts')
    session = models.ForeignKey(TrackingSession, on_delete=models.CASCADE, related_name='geofence_alerts')
    alert_type = models.CharField(max_length=10, choices=AlertType.choices)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    triggered_at = models.DateTimeField(auto_now_add=True)
    is_notified = models.BooleanField(default=False)

    class Meta:
        db_table = 'geofence_alerts'
