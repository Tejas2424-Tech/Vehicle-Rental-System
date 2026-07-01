from rest_framework import serializers
from django.utils import timezone
from django.conf import settings
from .models import Booking, BookingTimeline, BookingStatus
from apps.vehicles.serializers import VehicleListSerializer
from apps.users.serializers import UserPublicSerializer


class BookingTimelineSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = BookingTimeline
        fields = ['id', 'status', 'message', 'created_by_name', 'created_at', 'metadata']


class BookingCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = [
            'vehicle', 'pickup_date', 'return_date',
            'pickup_address', 'drop_address',
            'pickup_latitude', 'pickup_longitude',
            'drop_latitude', 'drop_longitude',
            'with_driver', 'customer_notes',
            'purpose', 'cargo_description', 'cargo_weight',
            'estimated_distance_km',
        ]

    def validate(self, data):
        if data['pickup_date'] >= data['return_date']:
            raise serializers.ValidationError({'return_date': 'Return date must be after pickup date.'})
        if data['pickup_date'] < timezone.now():
            raise serializers.ValidationError({'pickup_date': 'Pickup date cannot be in the past.'})

        vehicle = data['vehicle']
        if vehicle.status != 'available':
            raise serializers.ValidationError({'vehicle': 'Vehicle is not available for booking.'})

        # Check for booking conflicts
        from django.db.models import Q
        conflicts = Booking.objects.filter(
            vehicle=vehicle,
            status__in=['pending', 'approved', 'driver_assigned', 'in_progress'],
        ).filter(
            Q(pickup_date__lt=data['return_date']) & Q(return_date__gt=data['pickup_date'])
        )
        if conflicts.exists():
            raise serializers.ValidationError({'vehicle': 'Vehicle is not available for selected dates.'})

        # Check availability blocks
        from apps.vehicles.models import VehicleAvailability
        blocked = VehicleAvailability.objects.filter(
            vehicle=vehicle,
        ).filter(
            Q(blocked_from__lt=data['return_date'].date()) & Q(blocked_to__gt=data['pickup_date'].date())
        )
        if blocked.exists():
            raise serializers.ValidationError({'vehicle': 'Vehicle is blocked for selected dates.'})

        return data

    def create(self, validated_data):
        vehicle = validated_data['vehicle']
        pickup = validated_data['pickup_date']
        ret = validated_data['return_date']
        days = max(1, (ret - pickup).days)
        base = float(vehicle.get_effective_price(days))
        driver_cost = float(vehicle.driver_cost_per_day or 0) * days if validated_data.get('with_driver') else 0
        subtotal = base + driver_cost
        gst = subtotal * float(settings.GST_RATE)
        platform_fee = subtotal * float(settings.PLATFORM_COMMISSION_RATE)
        total = subtotal + gst + platform_fee + float(vehicle.security_deposit)
        owner_payout = subtotal - (subtotal * float(settings.PLATFORM_COMMISSION_RATE))

        validated_data.update({
            'customer': self.context['request'].user,
            'total_days': days,
            'base_amount': round(base, 2),
            'driver_amount': round(driver_cost, 2),
            'gst_amount': round(gst, 2),
            'platform_fee': round(platform_fee, 2),
            'security_deposit': vehicle.security_deposit,
            'total_amount': round(total, 2),
            'owner_payout': round(owner_payout, 2),
        })
        return super().create(validated_data)


class BookingListSerializer(serializers.ModelSerializer):
    vehicle_detail = VehicleListSerializer(source='vehicle', read_only=True)
    customer_name = serializers.CharField(source='customer.full_name', read_only=True)
    driver_name = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id', 'booking_number', 'vehicle_detail', 'customer_name',
            'pickup_date', 'return_date', 'total_days',
            'pickup_address', 'drop_address',
            'total_amount', 'status', 'payment_status',
            'with_driver', 'driver_name', 'created_at'
        ]

    def get_driver_name(self, obj):
        if obj.driver:
            return obj.driver.user.full_name
        return None


class BookingDetailSerializer(serializers.ModelSerializer):
    vehicle_detail = VehicleListSerializer(source='vehicle', read_only=True)
    customer_detail = UserPublicSerializer(source='customer', read_only=True)
    timeline = BookingTimelineSerializer(many=True, read_only=True)
    driver_detail = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = '__all__'

    def get_driver_detail(self, obj):
        if obj.driver:
            return {
                'id': str(obj.driver.id),
                'name': obj.driver.user.full_name,
                'phone': str(obj.driver.user.phone) if obj.driver.user.phone else None,
                'rating': float(obj.driver.rating),
                'license': obj.driver.license_number,
            }
        return None


class BookingCancelSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True)


class AdminBookingSerializer(serializers.ModelSerializer):
    vehicle_detail = VehicleListSerializer(source='vehicle', read_only=True)
    customer_detail = UserPublicSerializer(source='customer', read_only=True)
    timeline = BookingTimelineSerializer(many=True, read_only=True)

    class Meta:
        model = Booking
        fields = '__all__'
