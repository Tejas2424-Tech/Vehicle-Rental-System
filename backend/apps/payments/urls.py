from django.urls import path
from .views import (
    CreatePaymentOrderView, VerifyPaymentView, PaymentHistoryView,
    InvoiceDetailView, RequestRefundView, RazorpayWebhookView,
    AdminPaymentListView,
)

urlpatterns = [
    path('create-order/', CreatePaymentOrderView.as_view(), name='payment-create-order'),
    path('verify/', VerifyPaymentView.as_view(), name='payment-verify'),
    path('history/', PaymentHistoryView.as_view(), name='payment-history'),
    path('invoice/<uuid:booking_id>/', InvoiceDetailView.as_view(), name='payment-invoice'),
    path('refund/<uuid:booking_id>/', RequestRefundView.as_view(), name='payment-refund'),
    path('webhook/razorpay/', RazorpayWebhookView.as_view(), name='razorpay-webhook'),
    path('admin/', AdminPaymentListView.as_view(), name='admin-payment-list'),
]
