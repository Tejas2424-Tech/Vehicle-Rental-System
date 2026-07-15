from rest_framework import serializers

from .pricing_models import (
    PlatformPricingConfig, CategoryPricingDefault, VehiclePricing, DistanceSlab,
)


class PlatformPricingConfigSerializer(serializers.ModelSerializer):
    gst_percent = serializers.SerializerMethodField()
    platform_commission_percent = serializers.SerializerMethodField()

    class Meta:
        model = PlatformPricingConfig
        fields = [
            'gst_rate', 'platform_commission_rate',
            'gst_percent', 'platform_commission_percent', 'updated_at',
        ]
        read_only_fields = ['updated_at']

    def get_gst_percent(self, obj):
        return round(float(obj.gst_rate) * 100, 2)

    def get_platform_commission_percent(self, obj):
        return round(float(obj.platform_commission_rate) * 100, 2)


class CategoryPricingDefaultSerializer(serializers.ModelSerializer):
    class Meta:
        model = CategoryPricingDefault
        fields = [
            'id', 'code', 'label', 'vehicle_category', 'payload_tons', 'payload_label',
            'mileage_kmpl', 'tank_liters', 'fuel_type', 'is_custom',
            'rate_per_km', 'fuel_cost_per_day',
            'driver_bata_per_day', 'maintenance_per_day', 'owner_cost_per_day',
            'suggested_customer_rate_per_day', 'suggested_profit_per_day',
            'default_commission_percentage', 'best_use', 'display_order',
        ]


class DistanceSlabSerializer(serializers.ModelSerializer):
    class Meta:
        model = DistanceSlab
        fields = [
            'id', 'trip_type', 'min_km', 'max_km', 'rate_per_km', 'commission_percentage',
        ]
        read_only_fields = ['id']

    def validate(self, data):
        min_km = data.get('min_km', getattr(self.instance, 'min_km', 0))
        max_km = data.get('max_km', getattr(self.instance, 'max_km', None))
        if max_km is not None and max_km <= min_km:
            raise serializers.ValidationError('max_km must be greater than min_km.')
        return data


class VehiclePricingSerializer(serializers.ModelSerializer):
    distance_slabs = DistanceSlabSerializer(many=True, required=False)
    vehicle_name = serializers.CharField(source='vehicle.name', read_only=True)
    vehicle_category = serializers.CharField(source='vehicle.category', read_only=True)

    class Meta:
        model = VehiclePricing
        fields = [
            'vehicle', 'vehicle_name', 'vehicle_category',
            'fuel_cost_per_day', 'driver_bata_per_day', 'maintenance_per_day',
            'misc_cost_per_day', 'base_rate_per_km',
            'commission_type', 'owner_commission_percentage', 'owner_commission_flat',
            'toll_permit_buffer_percentage', 'toll_permit_buffer_flat',
            'is_manual_override', 'manual_customer_rate_per_day', 'manual_override_reason',
            'computed_operating_cost_per_day', 'computed_customer_rate_per_day',
            'computed_owner_profit_per_day', 'is_active',
            'distance_slabs', 'updated_at',
        ]
        read_only_fields = [
            'vehicle', 'computed_operating_cost_per_day', 'computed_customer_rate_per_day',
            'computed_owner_profit_per_day', 'updated_at',
        ]

    def validate(self, data):
        if data.get('is_manual_override') and data.get('manual_customer_rate_per_day') in (None, ''):
            raise serializers.ValidationError({
                'manual_customer_rate_per_day': 'A manual rate is required when manual override is on.'
            })
        return data

    def _write_slabs(self, instance, slabs_data):
        instance.distance_slabs.all().delete()
        DistanceSlab.objects.bulk_create([
            DistanceSlab(pricing=instance, **slab) for slab in slabs_data
        ])

    def update(self, instance, validated_data):
        slabs_data = validated_data.pop('distance_slabs', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()  # recomputes + syncs to vehicle
        if slabs_data is not None:
            self._write_slabs(instance, slabs_data)
        return instance


class PricingPreviewSerializer(serializers.Serializer):
    """Input for the live preview endpoint (no DB writes)."""
    fuel_cost_per_day = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    driver_bata_per_day = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    maintenance_per_day = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    misc_cost_per_day = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    commission_type = serializers.ChoiceField(
        choices=['percentage', 'flat'], required=False, default='percentage'
    )
    owner_commission_percentage = serializers.DecimalField(max_digits=6, decimal_places=2, required=False, default=0)
    owner_commission_flat = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    toll_permit_buffer_percentage = serializers.DecimalField(max_digits=6, decimal_places=2, required=False, default=0)
    toll_permit_buffer_flat = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0)
    is_manual_override = serializers.BooleanField(required=False, default=False)
    manual_customer_rate_per_day = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False, allow_null=True
    )
