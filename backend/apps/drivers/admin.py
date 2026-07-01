from django.contrib import admin
from .models import Driver, Trip, TripLocation


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = ('user', 'license_number', 'verification_status', 'is_available', 'is_on_trip')
    list_filter = ('verification_status', 'is_available', 'is_on_trip')
    search_fields = ('user__email', 'user__first_name', 'license_number')
    readonly_fields = ('id', 'created_at', 'updated_at')
    raw_id_fields = ('user',)
    actions = ['approve_drivers', 'reject_drivers']

    def approve_drivers(self, request, queryset):
        queryset.update(verification_status='approved')
    approve_drivers.short_description = 'Approve selected drivers'

    def reject_drivers(self, request, queryset):
        queryset.update(verification_status='rejected')
    reject_drivers.short_description = 'Reject selected drivers'


@admin.register(Trip)
class TripAdmin(admin.ModelAdmin):
    list_display = ('booking', 'driver', 'status', 'started_at', 'completed_at')
    list_filter = ('status',)
    search_fields = ('booking__booking_number', 'driver__user__email')
    readonly_fields = ('id', 'created_at', 'updated_at')
    raw_id_fields = ('booking', 'driver')
