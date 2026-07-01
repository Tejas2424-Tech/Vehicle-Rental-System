# Feature: Drivers & Trips

1. **Feature name** — Driver profiles & KYC verification, driver dashboard, trip lifecycle
   (status state machine), and driver earnings/stats.

2. **Purpose** — Onboard drivers, verify their documents, assign them to bookings, and let them
   progress a trip from acceptance to completion (which closes the booking).

3. **Who can access** — Driver: own profile, dashboard, trips, status updates. Fleet Owner:
   assigns a driver to a booking (in the bookings app). Admin: list/approve/reject drivers.

4. **End-to-end workflow**
   1. A `driver`-role user opens their profile → `DriverProfileView` get-or-creates a `Driver`
      (placeholder `license_number='PENDING'`).
   2. Driver PATCHes KYC (license, aadhaar, pan, bank).
   3. Admin approves (`/drivers/admin/<id>/approve/`) → `verification_status=approved`, notified.
   4. Fleet owner assigns the approved driver to a booking (booking → `driver_assigned`).
   5. Driver advances trip status through the state machine; `completed` closes the booking.

5. **Frontend pages** — `src/pages/driver/DriverDashboard.jsx`, `DriverTrips.jsx` (status
   buttons + start tracking); admin driver review screens; `driverAPI` in `services/api.js`.

6. **Backend APIs** — `/api/v1/drivers/...` (see [API reference](../03-api-reference.md#drivers--apiv1drivers)).

7. **DB models** — `Driver`, `Trip`, `TripLocation` (`apps/drivers/models.py`).

8. **Business logic** (`apps/drivers/views.py`)
   - **Trip state machine** (`DriverUpdateTripStatusView.VALID_TRANSITIONS`):
     ```
     assigned → {accepted, cancelled};  accepted → started;  started → pickup_reached;
     pickup_reached → in_transit;  in_transit → delivered;  delivered → completed
     ```
     Each transition stamps the matching timestamp; `started` sets `driver.is_on_trip=True`;
     `completed` sets `is_on_trip=False`, increments `total_trips`, and sets
     `booking.status='completed'`, `actual_return_date=now`.
   - Dashboard aggregates verification, availability, rating, counts, and recent trips.

9. **Validation rules** — transitions outside `VALID_TRANSITIONS` are rejected (400); driver
   must own the trip; assignment (bookings app) requires `verification_status='approved'`.

10. **Permissions / role checks** — `IsDriver` on dashboard/trips/status; `IsAdminUser` on
    admin list/approve; profile is `IsAuthenticated` (get-or-create).

11. **Notifications triggered** — per trip step a customer notification (`trip_started` for the
    start step, else `general`); driver-account approval sends a `general` notification.

12. **Events** — in-app/push notifications on trip updates; live GPS via the tracking
    WebSocket (driver broadcasts position). No email/SMS.

13. **Payment flow** — `Trip.driver_earnings` and `Driver.total_earnings` are modeled but not
    populated by any code path; payouts are not wired.

14. **Responsible files** — `apps/drivers/views.py`, `models.py`, `serializers.py`, `urls.py`;
    booking assignment in `apps/bookings/views.py` (`OwnerAssignDriverView`); frontend driver
    pages.

15. **Cross-module interactions** — assignment lives in [bookings](bookings.md); trip completion
    flips the booking; live position writes through [tracking](tracking-and-websockets.md)
    consumers; driver ratings come from [reviews](reviews.md).

16. **Edge cases handled** — invalid transition blocked; empty trip list when no `Driver` row;
    `is_on_trip` toggled on start/complete; profile auto-created on first access.

17. **Missing validations / possible bugs**
    - **No `Trip` is ever created.** `OwnerAssignDriverView` sets `booking.driver` but never
      creates the 1:1 `Trip`. So `DriverTripListView`/dashboard always return empty and the
      status state machine has nothing to operate on — the whole trip lifecycle is unreachable
      in the current flow. (A signal or assignment-time `Trip.objects.create(...)` is missing.)
    - The `completed` transition sets `booking.status='completed'` but **skips** `in_transit`'s
      real-world prerequisite checks and doesn't compute `driver_earnings` or create an
      `OwnerPayout`.
    - Driver isn't bound to the owner's fleet on assignment (`fleet_owner` FK unused there).
    - No license-expiry enforcement (`license_expiry` modeled, unused).

18. **Suggested improvements** — create a `Trip` (and a `TrackingSession`) when a driver is
    assigned; populate `driver_earnings` and trigger payout on completion; restrict assignable
    drivers to the owner's fleet; transition the booking to `in_progress` on trip `started`;
    enforce license expiry and suspend on lapse.
