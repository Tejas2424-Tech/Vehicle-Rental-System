import razorpay
import hmac
import hashlib
from django.conf import settings
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status, generics, filters
from django_filters.rest_framework import DjangoFilterBackend

from .models import Payment, Invoice, Refund, OwnerPayout
from apps.bookings.models import Booking, BookingStatus
from apps.core.mixins import SuccessResponseMixin
from apps.users.permissions import IsAdminUser

razorpay_client = razorpay.Client(
    auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
)


class CreatePaymentOrderView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        booking_id = request.data.get('booking_id') or request.data.get('booking')
        try:
            booking = Booking.objects.get(pk=booking_id, customer=request.user)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if booking.payment_status == 'paid':
            return Response(
                {'success': False, 'error': {'message': 'Booking already paid.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        amount_paise = int(booking.total_amount * 100)
        order = razorpay_client.order.create({
            'amount': amount_paise,
            'currency': 'INR',
            'receipt': booking.booking_number,
            'notes': {
                'booking_id': str(booking.id),
                'booking_number': booking.booking_number,
                'customer_email': request.user.email,
            }
        })
        payment = Payment.objects.create(
            booking=booking,
            user=request.user,
            amount=booking.total_amount,
            razorpay_order_id=order['id'],
            status='pending',
        )
        return self.created_response({
            'order_id': order['id'],
            'payment_id': str(payment.id),
            'amount': amount_paise,
            'currency': 'INR',
            'key': settings.RAZORPAY_KEY_ID,
            'booking_number': booking.booking_number,
            'prefill': {
                'name': request.user.full_name,
                'email': request.user.email,
                'contact': str(request.user.phone) if request.user.phone else '',
            }
        })


class VerifyPaymentView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        razorpay_order_id = request.data.get('razorpay_order_id')
        razorpay_payment_id = request.data.get('razorpay_payment_id')
        razorpay_signature = request.data.get('razorpay_signature')

        try:
            payment = Payment.objects.select_related('booking').get(
                razorpay_order_id=razorpay_order_id,
                user=request.user
            )
        except Payment.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Payment not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )

        # Verify signature
        body = f'{razorpay_order_id}|{razorpay_payment_id}'
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode(),
            body.encode(),
            hashlib.sha256
        ).hexdigest()

        if not hmac.compare_digest(expected, razorpay_signature):
            payment.status = 'failed'
            payment.failure_reason = 'Signature verification failed.'
            payment.save(update_fields=['status', 'failure_reason'])
            return Response(
                {'success': False, 'error': {'message': 'Payment verification failed.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature = razorpay_signature
        payment.status = 'success'
        payment.paid_at = timezone.now()
        payment.save(update_fields=[
            'razorpay_payment_id', 'razorpay_signature', 'status', 'paid_at'
        ])

        booking = payment.booking
        booking.payment_status = 'paid'
        booking.status = BookingStatus.CONFIRMED
        booking.save(update_fields=['payment_status', 'status'])
        
        # Add timeline entry
        from apps.bookings.models import BookingTimeline
        BookingTimeline.objects.create(
            booking=booking,
            status=BookingStatus.CONFIRMED,
            message='Payment completed, booking confirmed.',
            created_by=request.user
        )

        # Generate invoice
        from apps.payments.tasks import generate_invoice
        generate_invoice.delay(str(booking.id))

        # Send notification
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(request.user.id),
            notification_type='payment_success',
            title='Payment Successful',
            message=f'Payment of ₹{payment.amount} for booking #{booking.booking_number} successful.',
            data={'booking_id': str(booking.id), 'payment_id': str(payment.id)},
            booking_id=str(booking.id),
        )

        return self.success_response({
            'payment_id': str(payment.id),
            'booking_number': booking.booking_number,
            'amount': float(payment.amount),
        }, 'Payment verified successfully.')


class PaymentHistoryView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'payment_type']
    ordering = ['-created_at']

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user).select_related('booking')

    def get_serializer_class(self):
        from .serializers import PaymentSerializer
        return PaymentSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        from .serializers import PaymentSerializer
        serializer = PaymentSerializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class InvoiceDetailView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        try:
            invoice = Invoice.objects.get(
                booking__id=booking_id,
                booking__customer=request.user
            )
        except Invoice.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Invoice not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        from .serializers import InvoiceSerializer
        return self.success_response(InvoiceSerializer(invoice).data)


class RequestRefundView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id):
        try:
            booking = Booking.objects.get(pk=booking_id, customer=request.user)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if booking.status != BookingStatus.CANCELLED:
            return Response(
                {'success': False, 'error': {'message': 'Booking must be cancelled to request a refund.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        payment = booking.payments.filter(status='success').first()
        if not payment:
            return Response(
                {'success': False, 'error': {'message': 'No successful payment found.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        reason = request.data.get('reason', 'Booking cancelled.')
        refund = Refund.objects.create(
            payment=payment,
            booking=booking,
            requested_by=request.user,
            amount=payment.amount,
            reason=reason,
        )
        from apps.payments.tasks import process_refund
        process_refund.delay(str(refund.id))
        return self.created_response({'refund_id': str(refund.id)}, 'Refund request submitted.')


class RazorpayWebhookView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        payload = request.body
        sig = request.META.get('HTTP_X_RAZORPAY_SIGNATURE', '')
        try:
            razorpay_client.utility.verify_webhook_signature(
                payload.decode(), sig, settings.RAZORPAY_KEY_SECRET
            )
        except razorpay.errors.SignatureVerificationError:
            return Response(status=status.HTTP_400_BAD_REQUEST)

        event = request.data.get('event')
        if event == 'payment.failed':
            payment_id = request.data['payload']['payment']['entity']['id']
            Payment.objects.filter(razorpay_payment_id=payment_id).update(
                status='failed',
                failure_reason=request.data['payload']['payment']['entity'].get('error_description', '')
            )
        return Response({'status': 'ok'})


class AdminPaymentListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'payment_type']
    search_fields = ['booking__booking_number', 'user__email', 'razorpay_payment_id']
    ordering = ['-created_at']

    def get_queryset(self):
        return Payment.objects.all().select_related('booking', 'user')

    def get_serializer_class(self):
        from .serializers import PaymentSerializer
        return PaymentSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        from .serializers import PaymentSerializer
        serializer = PaymentSerializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)
