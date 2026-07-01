from rest_framework import serializers
from django.utils import timezone
from .models import Vehicle, VehicleImage, VehicleDocument, VehicleAvailability, VehicleFeature
from apps.users.serializers import UserPublicSerializer


class VehicleImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleImage
        fields = ['id', 'image', 'caption', 'is_primary', 'order']
        read_only_fields = ['id']


class VehicleFeatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleFeature
        fields = ['id', 'name', 'icon']


class VehicleDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleDocument
        fields = [
            'id', 'document_type', 'document_file', 'document_number',
            'expiry_date', 'status', 'rejection_reason', 'uploaded_at'
        ]
        read_only_fields = ['id', 'status', 'rejection_reason', 'uploaded_at']


class VehicleListSerializer(serializers.ModelSerializer):
    primary_image = serializers.SerializerMethodField()
    owner_name = serializers.CharField(source='owner.full_name', read_only=True)
    city = serializers.CharField(source='location_city', read_only=True)

    class Meta:
        model = Vehicle
        fields = [
            'id', 'name', 'category', 'brand', 'model', 'year',
            'registration_number', 'fuel_type', 'capacity_tons',
            'price_per_day', 'price_per_week', 'price_per_month',
            'location_city', 'location_state', 'city',
            'status', 'rating', 'total_reviews', 'total_bookings',
            'driver_available', 'has_gps', 'has_ac', 'is_featured',
            'primary_image', 'owner_name',
        ]

    def get_primary_image(self, obj):
        img = obj.images.filter(is_primary=True).first()
        if not img:
            img = obj.images.first()
        if img and img.image:
            request = self.context.get('request')
            return request.build_absolute_uri(img.image.url) if request else img.image.url
        return None


class VehicleDetailSerializer(serializers.ModelSerializer):
    images = VehicleImageSerializer(many=True, read_only=True)
    documents = VehicleDocumentSerializer(many=True, read_only=True)
    features = VehicleFeatureSerializer(many=True, read_only=True)
    owner = UserPublicSerializer(read_only=True)
    availability = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        exclude = ['verified_by', 'rejection_reason']

    def get_availability(self, obj):
        from django.utils import timezone
        today = timezone.now().date()
        blocks = obj.availability.filter(blocked_to__gte=today).values(
            'blocked_from', 'blocked_to', 'reason'
        )
        return list(blocks)

    def get_is_available(self, obj):
        return obj.status == 'available'


class VehicleCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        exclude = [
            'verified_at', 'verified_by', 'rejection_reason',
            'total_bookings', 'total_earnings', 'rating', 'total_reviews',
            'total_km_run', 'created_at', 'updated_at'
        ]
        extra_kwargs = {
            'owner': {'required': False},
            'status': {'required': False},
            'is_verified': {'required': False},
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # For non-admin users, make certain fields read-only
        request = self.context.get('request')
        if request and not request.user.is_admin_user:
            self.fields['owner'].read_only = True
            self.fields['status'].read_only = True
            self.fields['is_verified'].read_only = True

    def validate_registration_number(self, value):
        qs = Vehicle.objects.filter(registration_number=value.upper())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('Vehicle with this registration number already exists.')
        return value.upper()

    def validate_price_per_day(self, value):
        if value <= 0:
            raise serializers.ValidationError('Price must be positive.')
        return value

    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.is_admin_user:
            # Admins can set owner, default to self if not provided
            if 'owner' not in validated_data:
                validated_data['owner'] = request.user
            # Admins can set status, default to available
            if 'status' not in validated_data:
                validated_data['status'] = 'available'
            # Admins can set is_verified, default to True
            if 'is_verified' not in validated_data:
                validated_data['is_verified'] = True
                validated_data['verified_at'] = timezone.now()
                validated_data['verified_by'] = request.user
        else:
            validated_data['owner'] = request.user
            validated_data['status'] = 'pending_approval'
        return super().create(validated_data)


class VehicleAvailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleAvailability
        fields = ['id', 'blocked_from', 'blocked_to', 'reason']
        read_only_fields = ['id']

    def validate(self, data):
        if data['blocked_from'] >= data['blocked_to']:
            raise serializers.ValidationError('blocked_to must be after blocked_from.')
        if data['blocked_from'] < timezone.now().date():
            raise serializers.ValidationError('Cannot block dates in the past.')
        return data


class PriceCalculatorSerializer(serializers.Serializer):
    vehicle_id = serializers.UUIDField()
    pickup_date = serializers.DateTimeField()
    return_date = serializers.DateTimeField()
    with_driver = serializers.BooleanField(default=False)

    def validate(self, data):
        if data['pickup_date'] >= data['return_date']:
            raise serializers.ValidationError('return_date must be after pickup_date.')
        if data['pickup_date'] < timezone.now():
            raise serializers.ValidationError('Pickup date cannot be in the past.')
        try:
            vehicle = Vehicle.objects.get(pk=data['vehicle_id'], status='available')
            data['vehicle'] = vehicle
        except Vehicle.DoesNotExist:
            raise serializers.ValidationError({'vehicle_id': 'Vehicle not found or unavailable.'})
        return data
