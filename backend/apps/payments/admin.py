from django.contrib import admin
from .models import Payment, Invoice, Refund, OwnerPayout


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ('booking', 'amount', 'status', 'razorpay_order_id', 'created_at')
    list_filter = ('status', 'payment_method')
    search_fields = ('booking__booking_number', 'razorpay_order_id', 'razorpay_payment_id')
    readonly_fields = ('id', 'created_at', 'updated_at')
    raw_id_fields = ('booking', 'user')


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('invoice_number', 'booking', 'grand_total', 'issued_at')
    search_fields = ('invoice_number', 'booking__booking_number')
    readonly_fields = ('id', 'invoice_number')
    raw_id_fields = ('booking',)


@admin.register(Refund)
class RefundAdmin(admin.ModelAdmin):
    list_display = ('booking', 'amount', 'status', 'razorpay_refund_id', 'requested_at')
    list_filter = ('status',)
    search_fields = ('booking__booking_number', 'razorpay_refund_id')
    readonly_fields = ('id',)
    raw_id_fields = ('booking', 'payment')


@admin.register(OwnerPayout)
class OwnerPayoutAdmin(admin.ModelAdmin):
    list_display = ('owner', 'net_amount', 'status', 'processed_at', 'created_at')
    list_filter = ('status',)
    search_fields = ('owner__email',)
    readonly_fields = ('id', 'created_at')
    raw_id_fields = ('owner', 'booking')
