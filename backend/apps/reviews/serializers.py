from rest_framework import serializers
from .models import Review
from apps.users.serializers import UserPublicSerializer


class ReviewSerializer(serializers.ModelSerializer):
    reviewer_detail = UserPublicSerializer(source='reviewer', read_only=True)

    class Meta:
        model = Review
        fields = [
            'id', 'reviewer_detail', 'review_type', 'overall_rating',
            'cleanliness_rating', 'punctuality_rating', 'value_rating',
            'communication_rating', 'title', 'comment', 'images',
            'helpful_count', 'owner_response', 'created_at',
        ]


class ReviewCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = [
            'review_type', 'overall_rating', 'cleanliness_rating',
            'punctuality_rating', 'value_rating', 'communication_rating',
            'title', 'comment',
        ]

    def create(self, validated_data):
        booking = self.context['booking']
        validated_data.update({
            'reviewer': self.context['request'].user,
            'booking': booking,
            'vehicle': booking.vehicle,
            'driver': booking.driver,
            'owner': booking.vehicle.owner,
        })
        return super().create(validated_data)
