from rest_framework import serializers
from .models import Driver, DriverDocument, Trip
from apps.users.serializers import UserPublicSerializer


class DriverDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = DriverDocument
        fields = [
            'id', 'document_type', 'document_file',
            'status', 'rejection_reason', 'uploaded_at', 'verified_at'
        ]
        read_only_fields = ['id', 'status', 'rejection_reason', 'uploaded_at', 'verified_at']


class DriverSerializer(serializers.ModelSerializer):
    user_detail = UserPublicSerializer(source='user', read_only=True)
    documents = DriverDocumentSerializer(many=True, read_only=True)
    missing_documents = serializers.ReadOnlyField()
    rejected_documents = serializers.ReadOnlyField()
    all_documents_approved = serializers.ReadOnlyField()

    class Meta:
        model = Driver
        exclude = ['verified_by']
        read_only_fields = [
            'id', 'verification_status', 'rejection_reason',
            'total_trips', 'total_earnings', 'rating', 'total_reviews',
            'is_on_trip', 'verified_at', 'created_at', 'updated_at'
        ]


class DriverPublicSerializer(serializers.ModelSerializer):
    """Safe, non-sensitive view of a driver — for fleet owners (choosing whom to
    assign) and customers (seeing who is driving their booking).

    Deliberately excludes documents, bank/Aadhaar/PAN, license file, addresses
    and contact emails that only the driver and admins should see.
    """
    name = serializers.CharField(source='user.full_name', read_only=True)
    phone = serializers.SerializerMethodField()

    class Meta:
        model = Driver
        fields = [
            'id', 'name', 'phone', 'city', 'state',
            'rating', 'total_trips', 'total_reviews', 'experience_years',
            'languages', 'is_available', 'is_on_trip', 'verification_status',
        ]

    def get_phone(self, obj):
        return str(obj.user.phone) if obj.user.phone else None


class TripSerializer(serializers.ModelSerializer):
    booking = serializers.PrimaryKeyRelatedField(read_only=True)
    booking_number = serializers.CharField(source='booking.booking_number', read_only=True)
    customer_name = serializers.CharField(source='booking.customer.full_name', read_only=True)
    pickup_address = serializers.CharField(source='booking.pickup_address', read_only=True)
    drop_address = serializers.CharField(source='booking.drop_address', read_only=True)
    vehicle_name = serializers.CharField(source='vehicle.name', read_only=True)
    vehicle_reg = serializers.CharField(source='vehicle.registration_number', read_only=True)
    pickup_date = serializers.DateTimeField(source='booking.pickup_date', read_only=True)

    class Meta:
        model = Trip
        fields = [
            'id', 'booking', 'booking_number', 'customer_name', 'vehicle_name', 'vehicle_reg',
            'pickup_address', 'drop_address', 'pickup_date',
            'status', 'started_at', 'completed_at', 'driver_earnings', 'created_at'
        ]
