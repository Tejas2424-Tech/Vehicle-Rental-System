from django.contrib import admin
from .models import Vehicle, VehicleImage, VehicleDocument, VehicleAvailability, VehicleFeature


class VehicleImageInline(admin.TabularInline):
    model = VehicleImage
    extra = 0


class VehicleDocumentInline(admin.TabularInline):
    model = VehicleDocument
    extra = 0


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'category', 'status', 'price_per_day', 'location_city', 'rating', 'total_bookings')
    list_filter = ('status', 'category', 'fuel_type', 'is_verified')
    search_fields = ('name', 'registration_number', 'owner__email', 'location_city')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'created_at', 'updated_at', 'rating', 'total_bookings', 'total_earnings')
    raw_id_fields = ('owner',)
    inlines = [VehicleImageInline, VehicleDocumentInline]
    actions = ['approve_vehicles', 'reject_vehicles']

    def approve_vehicles(self, request, queryset):
        queryset.update(status='available', is_verified=True)
    approve_vehicles.short_description = 'Approve selected vehicles'

    def reject_vehicles(self, request, queryset):
        queryset.update(status='rejected', is_verified=False)
    reject_vehicles.short_description = 'Reject selected vehicles'


@admin.register(VehicleAvailability)
class VehicleAvailabilityAdmin(admin.ModelAdmin):
    list_display = ('vehicle', 'blocked_from', 'blocked_to', 'reason')
    raw_id_fields = ('vehicle',)


@admin.register(VehicleFeature)
class VehicleFeatureAdmin(admin.ModelAdmin):
    list_display = ('name', 'icon')
    search_fields = ('name',)
