# Feature: Payments, Invoices, Refunds & Payouts

1. **Feature name** — Razorpay payments (order + verify + webhook), GST invoicing, refunds,
   and owner payouts/commission.

2. **Purpose** — Collect money for a booking, prove the transaction with a GST invoice, return
   money on cancellation, and (eventually) settle the owner's share.

3. **Who can access** — Customer creates orders, verifies, views own invoices/history, requests
   refunds. Razorpay (server) hits the webhook (Public + signature-verified). Admin lists all
   payments. Payouts are system/admin-side.

4. **End-to-end workflow**
   1. `POST /payments/create-order/` → Razorpay order for `total_amount` (paise) → returns
      `{order_id, amount, key, prefill}`; a `Payment(status=pending)` row is created.
   2. Browser opens Razorpay Checkout → returns `{payment_id, order_id, signature}`.
   3. `POST /payments/verify/` → HMAC-SHA256 signature check → on success: `Payment.success`,
      `Booking.confirmed` + `payment_status=paid`, timeline entry, `generate_invoice.delay()`,
      `payment_success` notification.
   4. Webhook `payment.failed` marks the `Payment` failed out-of-band.
   5. Cancellation of a paid booking → `initiate_refund` → `process_refund` (Razorpay refund).

5. **Frontend pages** — `src/pages/customer/PaymentPage.jsx` (Razorpay modal),
   `BookingDetailPage.jsx` (pay link), payment history/invoice views; `paymentAPI` in
   `src/services/api.js`.

6. **Backend APIs** — `/api/v1/payments/...` (see [API reference](../03-api-reference.md#payments--apiv1payments)).

7. **DB models** — `Payment`, `Invoice`, `Refund`, `OwnerPayout` (`apps/payments/models.py`).

8. **Business logic** (`apps/payments/views.py`, `tasks.py`)
   - **Signature verify:**
     ```python
     body = f'{razorpay_order_id}|{razorpay_payment_id}'
     expected = hmac.new(KEY_SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
     if not hmac.compare_digest(expected, razorpay_signature): ... fail
     ```
   - **Invoice (`generate_invoice` task):** `subtotal = base + driver`,
     `taxable = subtotal - discount`, `cgst = sgst = taxable*0.09`,
     `grand_total = taxable + total_tax + security_deposit + platform_fee`. `invoice_number`
     = `INV{YYYYMM}{5 digits}`; idempotent (skips if invoice exists).
   - **Refund (`process_refund`):** `requested → processing → completed`; calls
     `client.payment.refund(payment_id, {amount: paise})`; retries with 5-min backoff, reverts
     to `requested` on error.

9. **Validation rules** — order refused if `payment_status == 'paid'`; verify requires a
   matching `Payment` for `(order_id, user)`; refund requires booking `cancelled` + a
   `success` payment; webhook requires a valid Razorpay signature.

10. **Permissions / role checks** — `IsAuthenticated` (scoped to `customer=request.user` /
    `user=request.user`); webhook `AllowAny` but signature-gated; `IsAdminUser` on
    `/payments/admin/`.

11. **Notifications triggered** — `payment_success` (verify), `refund_completed` (refund task).

12. **Events** — in-app/push notifications; external calls to Razorpay; no email/SMS for
    payments in code.

13. **Payment flow** — this *is* the payment flow (see step 4 and the architecture diagram in
    [01](../01-system-architecture.md#8-payment-flow-razorpay)).

14. **Responsible files** — `apps/payments/views.py`, `tasks.py`, `models.py`, `serializers.py`,
    `urls.py`; `config/settings/base.py` (`RAZORPAY_*`, `GST_RATE`, `PLATFORM_COMMISSION_RATE`);
    frontend `PaymentPage.jsx`.

15. **Cross-module interactions** — confirms [bookings](bookings.md); reads customer profile for
    invoice GST; refund tied to cancellation; `OwnerPayout` intended to settle owners.

16. **Edge cases handled** — idempotent invoice; duplicate-refund guard (`initiate_refund`
    checks existing `requested/processing/completed`); failed-signature marks payment failed;
    webhook signature verification; `compare_digest` (timing-safe).

17. **Missing validations / possible bugs**
    - **`OwnerPayout` is never created.** `process_pending_payouts` only flips existing
      `pending` payouts to `processing` — but no code inserts payouts, so owners are never paid
      and `tds_amount`/`net_amount` are never computed.
    - **Refund amount = full payment** including the `security_deposit` and `platform_fee`, with
      no cancellation-policy/partial logic.
    - **Double-refund surface:** cancelling a paid booking auto-fires `initiate_refund`, and the
      customer can *also* call `RequestRefundView` — the latter doesn't reuse the duplicate
      guard, so a second `Refund` row can be created (the async guard in `initiate_refund`
      helps, but the manual endpoint bypasses it).
    - `razorpay_client` is constructed at import time with possibly-empty keys (dev) — order
      creation will fail loudly without configured keys.
    - No reconciliation between `Booking.total_amount` (charged) and `Invoice.grand_total`
      (recomputed) — drift possible if pricing fields differ.

18. **Suggested improvements** — generate `OwnerPayout` rows on booking completion and compute
    commission/TDS; implement a cancellation/refund policy (time-based partial refunds, retain
    deposit rules); make the manual refund endpoint share the duplicate guard or remove it;
    persist webhook events idempotently; verify amounts against the stored invoice.
