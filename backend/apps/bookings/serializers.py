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
        from apps.vehicles.pricing import quote_for_vehicle
        vehicle = validated_data['vehicle']
        pickup = validated_data['pickup_date']
        ret = validated_data['return_date']
        days = max(1, (ret - pickup).days)
        # Single source of truth: the pricing engine (reads GST/commission from DB).
        quote = quote_for_vehicle(
            vehicle, days,
            distance_km=validated_data.get('estimated_distance_km') or 0,
            with_driver=validated_data.get('with_driver', False),
        )

        validated_data.update({
            'customer': self.context['request'].user,
            'total_days': days,
            'base_amount': quote['base_amount'] + quote['distance_amount'],
            'driver_amount': quote['driver_amount'],
            'gst_amount': quote['gst'],
            'platform_fee': quote['platform_fee'],
            'security_deposit': quote['security_deposit'],
            'total_amount': quote['total'],
            'owner_payout': quote['owner_payout'],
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
