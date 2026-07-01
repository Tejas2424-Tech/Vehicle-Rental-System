from rest_framework import serializers
from .models import Payment, Invoice, Refund, OwnerPayout


class PaymentSerializer(serializers.ModelSerializer):
    booking_number = serializers.CharField(source='booking.booking_number', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id', 'booking', 'booking_number', 'user_email',
            'amount', 'currency', 'payment_method', 'payment_type',
            'razorpay_order_id', 'razorpay_payment_id',
            'status', 'failure_reason', 'paid_at', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class InvoiceSerializer(serializers.ModelSerializer):
    booking_number = serializers.CharField(source='booking.booking_number', read_only=True)
    vehicle_name = serializers.CharField(source='booking.vehicle.name', read_only=True)
    pickup_date = serializers.DateTimeField(source='booking.pickup_date', read_only=True)
    return_date = serializers.DateTimeField(source='booking.return_date', read_only=True)
    total_days = serializers.IntegerField(source='booking.total_days', read_only=True)

    class Meta:
        model = Invoice
        fields = '__all__'


class RefundSerializer(serializers.ModelSerializer):
    booking_number = serializers.CharField(source='booking.booking_number', read_only=True)

    class Meta:
        model = Refund
        fields = [
            'id', 'booking', 'booking_number', 'amount',
            'reason', 'status', 'requested_at', 'processed_at'
        ]
        read_only_fields = ['id', 'status', 'requested_at', 'processed_at']


class OwnerPayoutSerializer(serializers.ModelSerializer):
    booking_number = serializers.CharField(source='booking.booking_number', read_only=True)

    class Meta:
        model = OwnerPayout
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']
