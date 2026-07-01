import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _


class PaymentMethod(models.TextChoices):
    UPI = 'upi', _('UPI')
    CARD = 'card', _('Credit/Debit Card')
    NET_BANKING = 'net_banking', _('Net Banking')
    WALLET = 'wallet', _('Wallet')
    CASH = 'cash', _('Cash')
    CREDIT = 'credit', _('Business Credit')


class PaymentType(models.TextChoices):
    BOOKING = 'booking', _('Booking Payment')
    SECURITY_DEPOSIT = 'security_deposit', _('Security Deposit')
    EXTRA_CHARGES = 'extra_charges', _('Extra Charges')
    REFUND = 'refund', _('Refund')
    PAYOUT = 'payout', _('Owner Payout')


class Payment(models.Model):
    class Status(models.TextChoices):
        CREATED = 'created', _('Created')
        PENDING = 'pending', _('Pending')
        SUCCESS = 'success', _('Success')
        FAILED = 'failed', _('Failed')
        CANCELLED = 'cancelled', _('Cancelled')
        REFUNDED = 'refunded', _('Refunded')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.ForeignKey('bookings.Booking', on_delete=models.CASCADE, related_name='payments')
    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='payments')

    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, default='INR')
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, null=True, blank=True)
    payment_type = models.CharField(max_length=25, choices=PaymentType.choices, default=PaymentType.BOOKING)

    # Razorpay
    razorpay_order_id = models.CharField(max_length=100, null=True, blank=True, unique=True)
    razorpay_payment_id = models.CharField(max_length=100, null=True, blank=True, unique=True)
    razorpay_signature = models.CharField(max_length=255, null=True, blank=True)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.CREATED)
    failure_reason = models.TextField(null=True, blank=True)
    gateway_response = models.JSONField(default=dict, blank=True)

    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'payments'
        indexes = [
            models.Index(fields=['booking', 'status']),
            models.Index(fields=['user', 'status']),
            models.Index(fields=['razorpay_order_id']),
            models.Index(fields=['razorpay_payment_id']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'Payment ₹{self.amount} for {self.booking.booking_number}'


class Invoice(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice_number = models.CharField(max_length=30, unique=True)
    booking = models.OneToOneField('bookings.Booking', on_delete=models.CASCADE, related_name='invoice')
    payment = models.ForeignKey(Payment, on_delete=models.SET_NULL, null=True, blank=True)

    # Customer details
    customer_name = models.CharField(max_length=255)
    customer_email = models.EmailField()
    customer_phone = models.CharField(max_length=20)
    customer_address = models.TextField(null=True, blank=True)
    customer_gst = models.CharField(max_length=20, null=True, blank=True)

    # Amounts
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    taxable_amount = models.DecimalField(max_digits=12, decimal_places=2)
    cgst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=9)
    sgst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=9)
    cgst_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    sgst_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    igst_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_tax = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    security_deposit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=12, decimal_places=2)

    # Fleetora details
    fleetora_gst = models.CharField(max_length=20, default='27AAAAA0000A1Z5')
    issued_at = models.DateTimeField(auto_now_add=True)
    due_date = models.DateField(null=True, blank=True)
    pdf_url = models.URLField(null=True, blank=True)
    notes = models.TextField(null=True, blank=True)

    class Meta:
        db_table = 'invoices'

    def __str__(self):
        return f'Invoice #{self.invoice_number}'

    def save(self, *args, **kwargs):
        if not self.invoice_number:
            from django.utils import timezone
            import random
            self.invoice_number = f'INV{timezone.now().strftime("%Y%m")}{random.randint(10000, 99999)}'
        super().save(*args, **kwargs)


class Refund(models.Model):
    class Status(models.TextChoices):
        REQUESTED = 'requested', _('Requested')
        PROCESSING = 'processing', _('Processing')
        COMPLETED = 'completed', _('Completed')
        REJECTED = 'rejected', _('Rejected')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='refunds')
    booking = models.ForeignKey('bookings.Booking', on_delete=models.CASCADE, related_name='refunds')
    requested_by = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='refund_requests')

    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reason = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED)

    razorpay_refund_id = models.CharField(max_length=100, null=True, blank=True)
    processed_by = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='processed_refunds'
    )
    rejection_reason = models.TextField(null=True, blank=True)
    gateway_response = models.JSONField(default=dict, blank=True)

    requested_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'refunds'
        ordering = ['-requested_at']


class OwnerPayout(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', _('Pending')
        PROCESSING = 'processing', _('Processing')
        COMPLETED = 'completed', _('Completed')
        FAILED = 'failed', _('Failed')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='payouts')
    booking = models.ForeignKey('bookings.Booking', on_delete=models.CASCADE, related_name='payout')

    gross_amount = models.DecimalField(max_digits=12, decimal_places=2)
    platform_commission = models.DecimalField(max_digits=10, decimal_places=2)
    tds_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=12, decimal_places=2)

    bank_account = models.CharField(max_length=20, null=True, blank=True)
    bank_ifsc = models.CharField(max_length=15, null=True, blank=True)
    upi_id = models.CharField(max_length=100, null=True, blank=True)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    transaction_id = models.CharField(max_length=100, null=True, blank=True)
    processed_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'owner_payouts'
        ordering = ['-created_at']
