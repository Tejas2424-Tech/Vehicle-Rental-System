from rest_framework import serializers
from .models import Driver
from .marketplace_models import PrivateDriver, DriverHiring


class MarketplaceDriverSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='user.full_name', read_only=True)
    phone = serializers.SerializerMethodField()
    photo = serializers.SerializerMethodField()
    email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = Driver
        fields = [
            'id', 'name', 'phone', 'email', 'photo', 'city', 'state',
            'rating', 'total_trips', 'total_reviews', 'experience_years',
            'languages', 'vehicle_types', 'availability_status',
            'is_available', 'is_on_trip', 'verification_status',
        ]

    def get_phone(self, obj):
        return str(obj.user.phone) if obj.user.phone else None

    def get_photo(self, obj):
        request = self.context.get('request')
        photo = getattr(obj.user, 'profile_photo', None)
        if photo:
            try:
                url = photo.url
                return request.build_absolute_uri(url) if request else url
            except Exception:
                return None
        return None


class PrivateDriverSerializer(serializers.ModelSerializer):
    assigned_vehicle_name = serializers.CharField(source='assigned_vehicle.name', read_only=True)
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = PrivateDriver
        fields = '__all__'
        read_only_fields = ['id', 'fleet_owner', 'created_at', 'updated_at']

    def get_photo_url(self, obj):
        if not obj.photo:
            return None
        request = self.context.get('request')
        try:
            url = obj.photo.url
            return request.build_absolute_uri(url) if request else url
        except Exception:
            return None


class DriverHiringSerializer(serializers.ModelSerializer):
    driver_name = serializers.CharField(source='driver.user.full_name', read_only=True)
    driver_phone = serializers.SerializerMethodField()
    driver_city = serializers.CharField(source='driver.city', read_only=True)
    driver_rating = serializers.DecimalField(source='driver.rating', max_digits=3, decimal_places=2, read_only=True)
    driver_experience = serializers.IntegerField(source='driver.experience_years', read_only=True)
    driver_availability = serializers.CharField(source='driver.availability_status', read_only=True)
    assigned_vehicle_name = serializers.CharField(source='assigned_vehicle.name', read_only=True)

    class Meta:
        model = DriverHiring
        fields = [
            'id', 'driver', 'driver_name', 'driver_phone', 'driver_city',
            'driver_rating', 'driver_experience', 'driver_availability',
            'fleet_owner', 'salary', 'joining_date', 'hired_at', 'released_at', 'is_active',
            'assigned_vehicle', 'assigned_vehicle_name',
        ]
        read_only_fields = ['id', 'hired_at', 'fleet_owner', 'driver']

    def get_driver_phone(self, obj):
        phone = obj.driver.user.phone
        return str(phone) if phone else None


class DriverEmploymentSerializer(serializers.Serializer):
    """Aggregated employment info for the driver dashboard."""
    is_hired = serializers.BooleanField()
    fleet_owner_name = serializers.CharField(allow_null=True)
    hiring_id = serializers.UUIDField(allow_null=True)
    hired_at = serializers.DateTimeField(allow_null=True)
    joining_date = serializers.DateField(allow_null=True)
    salary = serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True)
    assigned_vehicle_id = serializers.UUIDField(allow_null=True)
    assigned_vehicle_name = serializers.CharField(allow_null=True)
    availability_status = serializers.CharField()
