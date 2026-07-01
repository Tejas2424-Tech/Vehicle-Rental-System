# Feature: Bookings & Status Lifecycle

1. **Feature name** — Booking creation, status lifecycle, owner approval/rejection,
   cancellation (with auto-refund), driver assignment, and dashboards.

2. **Purpose** — The core transaction: a customer reserves a vehicle for a date range; the
   owner approves; payment confirms; a driver is optionally assigned; the trip completes.

3. **Who can access** — Customer creates/views/cancels their own bookings. Fleet Owner
   approves/rejects and assigns drivers for their vehicles' bookings. Admin views all.

4. **End-to-end workflow & status lifecycle**
   ```
   pending ──(owner approve)──► approved ──(payment verified)──► confirmed
      │                                                              │
      └─(owner reject)─► rejected            (owner assign-driver) ──► driver_assigned
   any of {pending,approved,payment_pending,confirmed} ──(cancel)─► cancelled
                                                  (trip completed) ──► completed
   ```
   - `CreateBookingView` → status `pending`, timeline entry, notify owner.
   - `OwnerApproveBookingView` (`action=approve|reject`) — only from `pending`.
   - Payment verification (in payments app) flips `approved → confirmed`,
     `payment_status=paid`.
   - `OwnerAssignDriverView` sets `driver` + status `driver_assigned`, notifies both.
   - Trip completion (drivers app) sets booking `completed`.

5. **Frontend pages** — `src/pages/customer/CustomerBookings.jsx`, `BookingDetailPage.jsx`,
   `CustomerDashboard.jsx`, `PaymentPage.jsx`; owner `OwnerBookings.jsx`; admin `AdminBookings.jsx`;
   vehicle detail booking widget in `VehicleDetailPage.jsx`.

6. **Backend APIs** — `/api/v1/bookings/...` (see [API reference](../03-api-reference.md#bookings--apiv1bookings)).

7. **DB models** — `Booking`, `BookingTimeline`, `BookingDocument` (`apps/bookings/models.py`).

8. **Business logic** (`apps/bookings/views.py`)
   - `booking_number` auto-generated (`FLT`+8 chars) and `total_days` computed in
     `Booking.save()`.
   - Pricing fields (`base_amount`, `gst_amount`, `platform_fee`, `total_amount`,
     `owner_payout`) are set by `BookingCreateSerializer`.
   - `create_timeline_entry()` records every transition for the audit timeline.
   - Cancellation auto-queues `initiate_refund` when `payment_status == 'paid'`.

9. **Validation rules** — `BookingCreateSerializer` re-checks vehicle availability
   (overlap against `pending/approved/driver_assigned/in_progress`); `can_cancel()` guards
   cancellation; approve only from `pending`; assigned driver must be `verification_status=approved`.

10. **Permissions / role checks** — `IsAuthenticated` (customer scope by `customer=request.user`),
    `IsFleetOwner` (scope by `vehicle__owner=request.user`), `IsAdminUser`. Cancel allows the
    booking's customer **or** an admin.

11. **Notifications triggered** — `booking_pending` (→owner on create), `booking_approved`
    (→customer), `driver_assigned` (→customer **and** driver), `booking_cancelled` (→owner),
    `payment_success` (→customer, from payments).

12. **Events** — in-app + WebSocket + FCM via `send_notification`. No email/SMS directly.
    Tracking/trip events surface during fulfillment.

13. **Payment flow** — after owner approval the customer pays via Razorpay; verification
    confirms the booking. See [payments](payments.md).

14. **Responsible files** — `apps/bookings/views.py`, `serializers.py`, `models.py`,
    `urls.py`; `apps/vehicles/signals.py` (completion stats); frontend pages above.

15. **Cross-module interactions** — depends on [vehicles](vehicles.md) (availability/pricing);
    triggers [payments](payments.md), [drivers](drivers-and-trips.md),
    [tracking](tracking-and-websockets.md), [notifications](notifications.md),
    [reviews](reviews.md), [analytics](analytics-and-dashboards.md).

16. **Edge cases handled** — double-booking prevented by overlap check at create and search;
    cancel blocked for non-cancellable statuses; reject stores reason; refund only when paid;
    timeline preserves history even after status changes.

17. **Missing validations / possible bugs**
    - **`in_progress` is never set.** No endpoint transitions a booking to `in_progress`; trip
      completion jumps straight to `completed`. Dashboards counting `active_rentals` (= bookings
      in `in_progress`) therefore always read **0**.
    - **`payment_pending` is never set** either — bookings go `approved → confirmed` directly on
      payment success; the intermediate state is unused.
    - **No `Trip` is created on driver assignment** (see [drivers](drivers-and-trips.md)), so the
      trip-driven `completed` transition is effectively unreachable in normal flow.
    - `OwnerAssignDriverView` doesn't check the booking is `confirmed`/paid, nor that the driver
      belongs to the owner's fleet — any approved driver platform-wide can be assigned to an
      unpaid booking.
    - No expiry job sets `expired` for stale `pending` bookings (status exists, unused).

18. **Suggested improvements** — implement the missing transitions (`payment_pending` on order
    creation, `in_progress` on trip start) or remove the dead statuses; create a `Trip` on
    assignment; restrict assignable drivers to the owner's fleet and to paid bookings; add a
    Celery job to expire stale pending bookings; wrap status changes in `transaction.atomic`.
