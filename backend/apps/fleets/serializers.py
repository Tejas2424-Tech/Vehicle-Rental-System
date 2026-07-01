from rest_framework import serializers
from .models import Fleet


class FleetSerializer(serializers.ModelSerializer):
    vehicle_count = serializers.IntegerField(read_only=True)
    active_vehicle_count = serializers.IntegerField(read_only=True)
    owner_name = serializers.CharField(source='owner.full_name', read_only=True)

    class Meta:
        model = Fleet
        exclude = ['owner']
        read_only_fields = [
            'id', 'total_revenue', 'total_bookings', 'utilization_rate',
            'created_at', 'updated_at'
        ]
