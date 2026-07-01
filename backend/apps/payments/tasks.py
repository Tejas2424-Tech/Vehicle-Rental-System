from celery import shared_task
import logging

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def generate_invoice(self, booking_id):
    try:
        from apps.bookings.models import Booking
        from apps.payments.models import Invoice, Payment
        from django.conf import settings

        booking = Booking.objects.select_related(
            'customer', 'vehicle', 'customer__customer_profile'
        ).get(pk=booking_id)

        payment = booking.payments.filter(status='success').first()
        if not payment:
            return

        if Invoice.objects.filter(booking=booking).exists():
            return

        subtotal = float(booking.base_amount) + float(booking.driver_amount)
        taxable = subtotal - float(booking.discount_amount)
        cgst = taxable * 0.09
        sgst = taxable * 0.09
        total_tax = cgst + sgst
        grand_total = taxable + total_tax + float(booking.security_deposit) + float(booking.platform_fee)

        profile = getattr(booking.customer, 'customer_profile', None)
        invoice = Invoice.objects.create(
            booking=booking,
            payment=payment,
            customer_name=booking.customer.full_name,
            customer_email=booking.customer.email,
            customer_phone=str(booking.customer.phone) if booking.customer.phone else '',
            customer_address=profile.address if profile else '',
            customer_gst=profile.gst_number if profile else '',
            subtotal=subtotal,
            discount=float(booking.discount_amount),
            taxable_amount=taxable,
            cgst_amount=cgst,
            sgst_amount=sgst,
            total_tax=total_tax,
            total_amount=taxable + total_tax,
            security_deposit=float(booking.security_deposit),
            grand_total=grand_total,
        )
        logger.info(f'Invoice {invoice.invoice_number} generated for booking {booking.booking_number}')
    except Exception as exc:
        logger.error(f'Invoice generation failed for booking {booking_id}: {exc}')
        raise self.retry(exc=exc, countdown=120)


@shared_task(bind=True, max_retries=3)
def process_refund(self, refund_id):
    try:
        import razorpay
        from apps.payments.models import Refund
        from django.conf import settings
        from django.utils import timezone

        refund = Refund.objects.select_related('payment').get(pk=refund_id)
        if refund.status != 'requested':
            return

        refund.status = 'processing'
        refund.save(update_fields=['status'])

        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        response = client.payment.refund(
            refund.payment.razorpay_payment_id,
            {'amount': int(refund.amount * 100)}
        )
        refund.razorpay_refund_id = response['id']
        refund.status = 'completed'
        refund.processed_at = timezone.now()
        refund.gateway_response = response
        refund.save(update_fields=[
            'razorpay_refund_id', 'status', 'processed_at', 'gateway_response'
        ])

        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(refund.requested_by_id),
            notification_type='refund_completed',
            title='Refund Processed',
            message=f'Refund of ₹{refund.amount} has been processed and will reflect in 5-7 business days.',
        )
    except Exception as exc:
        logger.error(f'Refund processing failed for {refund_id}: {exc}')
        from apps.payments.models import Refund
        try:
            Refund.objects.filter(pk=refund_id).update(status='requested')
        except Exception:
            pass
        raise self.retry(exc=exc, countdown=300)


@shared_task
def initiate_refund(booking_id):
    from apps.bookings.models import Booking
    from apps.payments.models import Refund, Payment
    try:
        booking = Booking.objects.get(pk=booking_id)
        payment = booking.payments.filter(status='success').first()
        if not payment:
            return
        if Refund.objects.filter(booking=booking, status__in=['requested', 'processing', 'completed']).exists():
            return
        refund = Refund.objects.create(
            payment=payment,
            booking=booking,
            requested_by=booking.customer,
            amount=payment.amount,
            reason='Booking cancelled by customer.',
        )
        process_refund.delay(str(refund.id))
    except Exception as exc:
        logger.error(f'Initiate refund failed for booking {booking_id}: {exc}')


@shared_task
def process_pending_payouts():
    from apps.payments.models import OwnerPayout
    from apps.bookings.models import BookingStatus
    from django.utils import timezone

    pending = OwnerPayout.objects.filter(status='pending').select_related('booking')
    for payout in pending:
        if payout.booking.status == BookingStatus.COMPLETED:
            payout.status = 'processing'
            payout.save(update_fields=['status'])
            logger.info(f'Payout {payout.id} set to processing for owner {payout.owner_id}')
