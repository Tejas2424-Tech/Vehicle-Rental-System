# 05 — User Journeys

Step-by-step journeys for each role, mapping UI → API → backend effect. Statuses in
`code` are the actual enum values. Where the current code can't complete a step, it's flagged
⚠️ with a pointer to the relevant feature doc.

---

## Customer journey (rent a vehicle)

1. **Register/Login** → `/register` or `/login` → `authAPI.register/login` → tokens stored,
   redirected to `/dashboard`. ([auth](04-features/auth-and-registration.md))
2. **Search** → `/vehicles` → `vehicleAPI.list(params)` → `GET /vehicles/` with filters
   (category, price, city, dates, fuel, driver). Only `available` + verified vehicles, minus
   date-overlap conflicts. ([vehicles](04-features/vehicles.md))
3. **View detail** → `/vehicles/:id` → `vehicleAPI.get(id)` + `reviewAPI.vehicleReviews(id)`.
4. **Price it** → choose dates / driver → `vehicleAPI.calculatePrice()` →
   `POST /vehicles/price/calculate/` → base + driver + GST(18%) + platform fee(10%) + deposit.
5. **Book** → "Book Now" → `bookingAPI.create()` → `POST /bookings/create/` → booking
   `pending`; owner notified (`booking_pending`).
6. **Wait for approval** → owner approves → booking `approved`; customer notified
   (`booking_approved`).
7. **Pay** → `/booking/:id/payment` → `paymentAPI.createOrder()` → Razorpay Checkout →
   `paymentAPI.verify()` → signature verified → booking `confirmed`, `payment_status=paid`,
   invoice generated, `payment_success` notification. ([payments](04-features/payments.md))
8. **Track** (when a driver is assigned & broadcasting) → `/tracking/:bookingId` → WebSocket
   `ws/tracking/<id>/?token=...` → live map. ([tracking](04-features/tracking-and-websockets.md))
9. **Completion** → trip completes → booking `completed`.
10. **Review** → `reviewAPI.create()` → `POST /reviews/create/` (only for `completed`).
11. **Cancel (any time it's allowed)** → `bookingAPI.cancel()` → `cancelled`; if paid, refund
    auto-initiated.

⚠️ Steps 8–10 depend on a driver being assigned **and** a `Trip`/`TrackingSession` existing.
Currently no `Trip` is created on assignment and bookings never reach `in_progress`, so live
tracking only works if `/tracking/<id>/start/` is called explicitly, and completion is reached
only via the driver status endpoint operating on a manually-created trip. See
[bookings](04-features/bookings.md#missing-validations--possible-bugs) and
[drivers-and-trips](04-features/drivers-and-trips.md#missing-validations--possible-bugs).

---

## Fleet Owner journey (list & fulfill)

1. **Register as fleet owner** → `/register?role=fleet_owner` → profile created
   `verification_status=pending`.
2. **Get approved** → admin approves the fleet-owner profile → owner notified.
3. **(Optional) Create a fleet** → `fleetAPI.create()` → `POST /fleets/`.
4. **List a vehicle** → `/fleet-owner/vehicles/add` → `vehicleAPI.create()` →
   `POST /vehicles/my/create/` → vehicle `pending_approval`; then `uploadImages()` and document
   upload.
5. **Vehicle approved** → admin approves → vehicle `available` + verified, owner notified
   (`vehicle_approved`); now searchable.
6. **Receive a booking** → notified `booking_pending` → `/fleet-owner/bookings` →
   `bookingAPI.ownerList()`.
7. **Approve/Reject** → `bookingAPI.approveBooking(id,{action})` →
   `POST /bookings/owner/<id>/approve/` (only from `pending`).
8. **Assign a driver** (after payment) → `bookingAPI.assignDriver(id,{driver_id})` →
   `POST /bookings/owner/<id>/assign-driver/` → booking `driver_assigned`; customer + driver
   notified.
9. **Monitor** → fleet-owner dashboard (revenue, active vehicles, pending approvals).

⚠️ Owner dashboard endpoint `GET /bookings/dashboard/fleet-owner/` currently raises an error
(references a non-existent `Vehicle.total_days`); the analytics dashboard
(`GET /analytics/fleet-owner/`) is the working summary. See
[analytics](04-features/analytics-and-dashboards.md#missing-validations--possible-bugs).
⚠️ `OwnerPayout` rows aren't created, so settlement isn't automated yet.

---

## Driver journey (operate a trip)

1. **Register as driver** → `/register?role=driver`.
2. **Complete profile/KYC** → `/driver/dashboard` → `driverAPI.getProfile()` (get-or-create) →
   `driverAPI.updateProfile()` with license/aadhaar/pan/bank.
3. **Get verified** → admin approves → `verification_status=approved`, notified.
4. **Get assigned** → a fleet owner assigns the driver to a booking → notified
   (`driver_assigned`).
5. **Work the trip** → `/driver/trips` → `driverAPI.getTrips()` → advance status with
   `driverAPI.updateTripStatus(id,{status})`: `accepted → started → pickup_reached → in_transit
   → delivered → completed`. Customer notified at each step; `completed` closes the booking.
6. **Broadcast location** → "Start Tracking" → `trackingAPI.startSession()` + open
   `ws/tracking/<id>/` + browser geolocation `watchPosition()` → sends `location_update` frames.

⚠️ Because no `Trip` is created on assignment, the trip list/dashboard are empty in the current
flow — the journey's steps 5–6 require a `Trip` to exist. See
[drivers-and-trips](04-features/drivers-and-trips.md#missing-validations--possible-bugs).

---

## Super Admin journey (run the platform)

1. **Login** → `/login` → redirected to `/admin/dashboard` (`admin` and `super_admin` share the
   admin UI).
2. **Overview** → `analyticsAPI.adminDashboard()` → `GET /analytics/admin/dashboard/` → totals,
   revenue, pending approvals, 30-day charts.
3. **Approve fleet owners** → `/admin/users` (filter `fleet_owner`) →
   `userAPI.approveFleetOwner(id,{action})`.
4. **Approve vehicles** → `/admin/vehicles` → `vehicleAPI.adminApprove(id,{action})` → live or
   rejected (reason stored).
5. **Approve drivers** → `driverAPI.adminApprove(id,{action})`.
6. **Manage users** → search/filter, `userAPI.toggleUserActive(id)` to deactivate.
7. **Oversee bookings & payments** → `/admin/bookings` (`bookingAPI.adminList()`),
   payments via `GET /payments/admin/`.
8. **(Optional) Create/edit vehicles directly** → `/admin/vehicles/add` / `:id/edit` →
   `vehicleAPI.adminCreate/adminUpdate`.

The super-admin account is created via Django's `createsuperuser` (the custom `UserManager`
sets `role=super_admin`, `is_staff`, `is_superuser`, `is_verified`). The Django admin site is
also available at `/admin/`.
