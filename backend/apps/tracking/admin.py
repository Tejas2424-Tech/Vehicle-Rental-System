from django.contrib import admin
from .models import TrackingSession, TrackingPoint, Geofence, GeofenceAlert


class TrackingPointInline(admin.TabularInline):
    model = TrackingPoint
    extra = 0
    max_num = 20


@admin.register(TrackingSession)
class TrackingSessionAdmin(admin.ModelAdmin):
    list_display = ('booking', 'is_active', 'started_at', 'ended_at', 'total_distance_km')
    list_filter = ('is_active',)
    raw_id_fields = ('booking', 'vehicle', 'driver')
    inlines = [TrackingPointInline]


@admin.register(Geofence)
class GeofenceAdmin(admin.ModelAdmin):
    list_display = ('name', 'vehicle', 'fence_type')
    raw_id_fields = ('vehicle',)


@admin.register(GeofenceAlert)
class GeofenceAlertAdmin(admin.ModelAdmin):
    list_display = ('geofence', 'alert_type', 'triggered_at')
    list_filter = ('alert_type',)
    readonly_fields = ('triggered_at',)
