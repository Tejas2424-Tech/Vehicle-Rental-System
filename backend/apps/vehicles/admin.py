from django.contrib import admin
from .models import Vehicle, VehicleImage, VehicleDocument, VehicleAvailability, VehicleFeature
from .pricing_models import (
    PlatformPricingConfig, CategoryPricingDefault, VehiclePricing, DistanceSlab,
)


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


@admin.register(PlatformPricingConfig)
class PlatformPricingConfigAdmin(admin.ModelAdmin):
    list_display = ('singleton_id', 'gst_rate', 'platform_commission_rate', 'updated_at')

    def has_add_permission(self, request):
        return not PlatformPricingConfig.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(CategoryPricingDefault)
class CategoryPricingDefaultAdmin(admin.ModelAdmin):
    list_display = (
        'display_order', 'label', 'code', 'vehicle_category', 'payload_tons', 'is_custom',
        'owner_cost_per_day', 'suggested_customer_rate_per_day', 'suggested_profit_per_day',
        'default_commission_percentage',
    )
    list_filter = ('is_custom', 'vehicle_category')
    search_fields = ('label', 'code', 'vehicle_category')
    ordering = ('display_order',)


class DistanceSlabInline(admin.TabularInline):
    model = DistanceSlab
    extra = 0


@admin.register(VehiclePricing)
class VehiclePricingAdmin(admin.ModelAdmin):
    list_display = (
        'vehicle', 'computed_operating_cost_per_day', 'computed_customer_rate_per_day',
        'computed_owner_profit_per_day', 'is_manual_override', 'is_active',
    )
    list_filter = ('is_manual_override', 'is_active', 'commission_type')
    search_fields = ('vehicle__name', 'vehicle__registration_number')
    raw_id_fields = ('vehicle',)
    readonly_fields = (
        'computed_operating_cost_per_day', 'computed_customer_rate_per_day',
        'computed_owner_profit_per_day', 'created_at', 'updated_at',
    )
    inlines = [DistanceSlabInline]
