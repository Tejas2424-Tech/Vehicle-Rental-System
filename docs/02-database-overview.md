# 02 — Database Overview

Every model in the system, grouped by app. The backend uses **PostgreSQL**. Primary keys are
**UUIDs** on the major domain entities (User, Vehicle, Booking, Payment, Driver, Trip,
TrackingSession, Fleet, Notification, Review, AI models) and auto-increment integers on the
small child tables (images, timeline, points, etc.). All money fields are `Decimal` in INR.

> Conventions: `1:1` = OneToOne, `N:1` = ForeignKey (many rows point to one),
> `1:N` = the reverse. `→` shows the related model.

---

## `users` app — 7 models (`apps/users/models.py`)

### User  *(custom auth model, `AUTH_USER_MODEL`)*
Email-based authentication (no username). Managed by `UserManager` (`create_user`,
`create_superuser` — the latter sets `role=super_admin`, `is_staff`, `is_superuser`,
`is_verified`).

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID PK | |
| `email` | Email, unique, indexed | login identifier |
| `phone` | PhoneNumber, nullable | |
| `first_name` / `last_name` | Char | |
| `role` | Char (choices) | `customer`, `fleet_owner`, `driver`, `business`, `admin`, `super_admin` |
| `avatar` | Image | `avatars/` |
| `is_active` / `is_staff` / `is_verified` / `is_phone_verified` | Bool | `is_verified` = email verified |
| `google_id` / `google_avatar` | Char/URL | OAuth |
| `fcm_token` | Text, nullable | Firebase push token |
| `date_joined` / `last_login` / `updated_at` | DateTime | |

Properties: `full_name`, `is_customer`, `is_fleet_owner`, `is_driver`, `is_business`,
`is_admin_user` (`role in (admin, super_admin)`). Indexes: `(email, role)`, `(role, is_active)`.

### EmailVerificationToken / PasswordResetToken
`user` (N:1 → User), `token` (UUID, unique), `created_at`, `expires_at`, `is_used`.
Method `is_valid()` = not used **and** not expired. Email verification token lives **24h**,
password reset token **2h**.

### CustomerProfile  *(1:1 → User)*
`address`, `city`, `state`, `pincode`, `gst_number`, `aadhaar_number`, `pan_number`,
`emergency_contact`, plus stats `total_bookings`, `total_spent`, `loyalty_points`.

### FleetOwnerProfile  *(1:1 → User)*
Company + KYC + bank fields (`company_name`, `gst_number`, `pan_number`, `bank_account_number`,
`bank_ifsc`, `upi_id`, …), `verification_status` (`pending`/`under_review`/`approved`/`rejected`),
`rejection_reason`, stats `total_vehicles`, `total_earnings`, `rating`, `total_reviews`.

### BusinessProfile  *(1:1 → User)*
Corporate account: `company_name`, `industry`, `employee_count`, `credit_limit`,
`verification_status`.

### BusinessEmployee  *(N:1 → BusinessProfile, N:1 → User)*
`role` (`admin`/`manager`/`employee`), `department`, `can_book`, `booking_limit`.
`unique_together (business, user)`.

---

## `vehicles` app — 5 models (`apps/vehicles/models.py`)

### Vehicle  *(UUID PK)*
| Group | Fields |
|-------|--------|
| Ownership | `owner` (N:1→User, `owned_vehicles`), `fleet` (N:1→Fleet, nullable), `verified_by` (N:1→User) |
| Identity | `name`, `brand`, `model`, `year` (1990–2030), `registration_number` (unique, indexed), `color`, `chassis_number`, `engine_number` |
| Category/fuel | `category` (13 choices: pickup_truck, mini_truck, tata_ace, container_truck, trailer, tempo_traveller, bus, crane, tipper, excavator, flatbed, tanker, refrigerated, other), `fuel_type` (diesel/petrol/cng/electric/hybrid), `transmission` (manual/automatic) |
| Specs | `capacity_tons`, `capacity_cubic_feet`, `seating_capacity`, `mileage_kmpl`, `engine_cc`, `length_ft`/`width_ft`/`height_ft` |
| Pricing | `price_per_day`, `price_per_week`, `price_per_month`, `price_per_km`, `minimum_days`, `security_deposit`, `driver_cost_per_day` |
| Location | `location_city`/`location_state` (indexed), `location_pincode`, `latitude`, `longitude` |
| Features | `has_gps`, `has_ac`, `has_insurance`, `driver_available`, `is_driver_mandatory` |
| Status | `status` (available/booked/maintenance/inactive/pending_approval/rejected, default `pending_approval`), `is_featured`, `is_verified`, `verified_at`, `rejection_reason` |
| Stats | `total_bookings`, `total_reviews`, `total_earnings`, `rating`, `total_km_run` |
| Maintenance | `last_service_date`, `next_service_date`, `service_interval_km` |

Method `get_effective_price(days)` chooses monthly/weekly/daily rate. Indexes:
`(category, status, location_city)`, `(owner, status)`, `(price_per_day)`,
`(is_featured, status)`. Ordering: `-created_at`.

### VehicleImage  *(N:1 → Vehicle, `images`)*
`image` (`vehicles/images/`), `caption`, `is_primary`, `order`. `save()` enforces a single
primary image per vehicle.

### VehicleDocument  *(N:1 → Vehicle, `documents`)*
`document_type` (rc_book/insurance/fitness/permit/puc/tax/other), `document_file`,
`document_number`, `expiry_date`, `status` (pending/approved/rejected/expired),
`verified_by`. `unique_together (vehicle, document_type)`. `is_expired()` helper.

### VehicleAvailability  *(N:1 → Vehicle, `availability`)*
`blocked_from`, `blocked_to`, `reason` — owner-blocked date windows used by search.

### VehicleFeature  *(N:1 → Vehicle, `features`)*
`name`, `icon`.

---

## `bookings` app — 3 models (`apps/bookings/models.py`)

### Booking  *(UUID PK)*
| Group | Fields |
|-------|--------|
| Parties | `customer` (N:1→User), `vehicle` (N:1→Vehicle), `driver` (N:1→Driver, nullable), `business` (N:1→BusinessProfile, nullable), `cancelled_by` (N:1→User) |
| Identity | `booking_number` (unique, `FLT`+8 chars, auto in `save()`) |
| Dates | `pickup_date`, `return_date`, `actual_pickup_date`, `actual_return_date`, `total_days` (auto) |
| Locations | `pickup_address`, `drop_address`, `pickup_latitude/longitude`, `drop_latitude/longitude`, `estimated_distance_km`, `actual_distance_km` |
| Pricing | `base_amount`, `driver_amount`, `extra_km_amount`, `discount_amount`, `gst_amount`, `platform_fee`, `security_deposit`, `total_amount`, `owner_payout` |
| Status | `status` (see lifecycle below), `payment_status` (pending/paid/partially_paid/refunded/failed) |
| Cancellation | `cancellation_reason`, `cancelled_by`, `cancelled_at` |
| Notes/cargo | `customer_notes`, `owner_notes`, `admin_notes`, `purpose`, `cargo_description`, `cargo_weight` |
| `with_driver` | Bool |

**Status lifecycle (enum `BookingStatus`):**
`pending → approved → payment_pending → confirmed → driver_assigned → in_progress →
completed`; plus `cancelled`, `rejected`, `expired`.
Method `can_cancel()` = status in `{pending, approved, payment_pending, confirmed}`.
Indexes on `(customer,status)`, `(vehicle,status)`, `booking_number`,
`(pickup_date,return_date)`, `(status,payment_status)`.

> See [bookings.md](04-features/bookings.md#missing-validations--possible-bugs): `in_progress`
> is never actually set by any code path.

### BookingTimeline  *(N:1 → Booking, `timeline`)*
`status`, `message`, `created_by` (N:1→User), `created_at`, `metadata` (JSON) — audit trail.

### BookingDocument  *(N:1 → Booking, `documents`)*
`document` (`bookings/documents/`), `document_type`.

---

## `payments` app — 4 models (`apps/payments/models.py`)

### Payment  *(UUID PK; N:1 → Booking `payments`, N:1 → User)*
`amount`, `currency` (INR), `payment_method` (upi/card/net_banking/wallet/cash/credit),
`payment_type` (booking/security_deposit/extra_charges/refund/payout),
`razorpay_order_id`/`razorpay_payment_id` (unique), `razorpay_signature`,
`status` (created/pending/success/failed/cancelled/refunded), `failure_reason`,
`gateway_response` (JSON), `paid_at`.

### Invoice  *(UUID PK; 1:1 → Booking `invoice`, N:1 → Payment)*
Customer snapshot (`customer_name/email/phone/address/gst`) + Indian GST breakdown:
`subtotal`, `discount`, `taxable_amount`, `cgst_rate`/`sgst_rate` (9 each),
`cgst_amount`/`sgst_amount`/`igst_amount`, `total_tax`, `total_amount`, `security_deposit`,
`grand_total`. `invoice_number` auto = `INV{YYYYMM}{5 digits}`. `fleetora_gst` default.

### Refund  *(UUID PK; N:1 → Payment `refunds`, N:1 → Booking, N:1 → requested_by/processed_by User)*
`amount`, `reason`, `status` (requested/processing/completed/rejected),
`razorpay_refund_id`, `rejection_reason`, `gateway_response` (JSON).

### OwnerPayout  *(UUID PK; N:1 → owner User, N:1 → Booking)*
`gross_amount`, `platform_commission`, `tds_amount`, `net_amount`, bank/upi fields,
`status` (pending/processing/completed/failed), `transaction_id`.
> No code path currently **creates** `OwnerPayout` rows — see [payments.md](04-features/payments.md).

---

## `fleets` app — 1 model (`apps/fleets/models.py`)

### Fleet  *(UUID PK; N:1 → User `fleets`)*
`name`, `description`, `logo`, `is_active`, `city`, `state`, stats `total_revenue`,
`total_bookings`, `utilization_rate`. Properties `vehicle_count`, `active_vehicle_count`.

---

## `drivers` app — 3 models (`apps/drivers/models.py`)

### Driver  *(UUID PK; 1:1 → User `driver_profile`)*
`fleet_owner` (N:1→User, nullable), `verified_by`. Personal (`date_of_birth`, address,
`emergency_contact`, `blood_group`); License (`license_number` unique, `license_type`,
`license_expiry`, `license_document`); KYC (`aadhaar_*`, `pan_*`); bank fields;
status (`verification_status`: pending/under_review/approved/rejected/suspended,
`is_available`, `is_on_trip`, `current_latitude/longitude`, `last_location_update`);
stats (`total_trips`, `total_earnings`, `rating`, `total_reviews`, `total_km_driven`);
`experience_years`, `languages` (JSON list).

### Trip  *(UUID PK; 1:1 → Booking `trip`, N:1 → Driver `trips`, N:1 → Vehicle)*
`status` (enum `TripStatus`: assigned → accepted → started → pickup_reached → in_transit →
delivered → completed; plus cancelled), timeline timestamps (`started_at`,
`pickup_reached_at`, `transit_started_at`, `delivered_at`, `completed_at`), odometer
(`start_odometer`, `end_odometer`, `actual_distance_km`), `start_photo`/`end_photo`,
notes, `driver_earnings`.
> No code path **creates** `Trip` rows — see [drivers-and-trips.md](04-features/drivers-and-trips.md).

### TripLocation  *(N:1 → Trip `locations`, N:1 → Driver)*
`latitude`, `longitude`, `speed_kmph`, `heading`, `recorded_at`. Index `(trip, recorded_at)`.

---

## `tracking` app — 4 models (`apps/tracking/models.py`)

### TrackingSession  *(UUID PK; 1:1 → Booking `tracking_session`, N:1 → Vehicle, N:1 → Driver)*
`is_active`, `started_at`/`ended_at`, `last_latitude/longitude`, `last_updated`,
`last_speed_kmph`, `total_distance_km`, `route_polyline`.

### TrackingPoint  *(N:1 → TrackingSession `points`)*
`latitude`, `longitude`, `altitude`, `speed_kmph`, `heading`, `accuracy`, `timestamp`
(indexed). Index `(session, timestamp)`.

### Geofence  *(N:1 → Vehicle `geofences`)*
`name`, `fence_type` (circle/polygon), `center_latitude/longitude`, `radius_meters`,
`polygon_coordinates` (JSON), `is_active`.

### GeofenceAlert  *(N:1 → Geofence `alerts`, N:1 → TrackingSession `geofence_alerts`)*
`alert_type` (enter/exit), `latitude`, `longitude`, `triggered_at`, `is_notified`.
> Geofence models exist but no view/consumer evaluates them yet.

---

## `analytics` app — 3 models (`apps/analytics/models.py`)

| Model | Key fields |
|-------|-----------|
| **DailyAnalytics** | `date` (unique), `total_bookings`, `completed_bookings`, `cancelled_bookings`, `new_users`, `new_vehicles`, `total_revenue`, `platform_revenue`, `active_vehicles`, `active_drivers` |
| **VehicleAnalytics** (N:1→Vehicle) | `date`, `total_bookings`, `total_revenue`, `utilization_rate`, `total_km`, `avg_rating`; `unique_together (vehicle,date)` |
| **UserAnalytics** (N:1→User) | `date`, `total_bookings`, `total_spent`; `unique_together (user,date)` |

---

## `notifications` app — 2 models (`apps/notifications/models.py`)

### Notification  *(UUID PK; N:1 → User `notifications`)*
`notification_type` (17 choices incl. booking_pending/approved/rejected, driver_assigned,
trip_started/completed, payment_success/failed, refund_initiated/completed, booking_cancelled,
vehicle_approved/rejected, document_expired, maintenance_due, general, promo),
`title`, `message`, `data` (JSON), `is_read`, `is_sent_push`, `is_sent_email`, `read_at`,
`related_booking` (N:1→Booking), `related_vehicle` (N:1→Vehicle). Index
`(user, is_read, -created_at)`.

### NotificationTemplate
`notification_type` (unique), `title_template`, `message_template`, `email_subject`,
`email_body_template`, `send_push`, `send_email`, `is_active`.

---

## `reviews` app — 1 model (`apps/reviews/models.py`)

### Review  *(UUID PK)*
`booking` (N:1), `reviewer` (N:1→User `given_reviews`), `review_type` (vehicle/driver/owner),
`vehicle`/`driver`/`owner` (nullable targets), ratings `overall_rating` (1–5) +
`cleanliness/punctuality/value/communication_rating`, `title`, `comment`, `images` (JSON),
`is_published`, `is_verified_booking`, `helpful_count`, `owner_response`,
`owner_response_at`. `unique_together (booking, reviewer, review_type)`.

---

## `ai_engine` app — 5 models (`apps/ai_engine/models.py`)

| Model | Purpose / key fields |
|-------|----------------------|
| **AIRecommendation** | Logs recommendation requests: `cargo_weight`, `distance_km`, `budget`, `pickup_city`, `cargo_type`, output `recommended_vehicles` (JSON), `reasoning`, `confidence_score` |
| **DynamicPricingSuggestion** (N:1→Vehicle) | `suggested_price_per_day`, `current_price_per_day`, `demand_score`, `utilization_rate`, `factors` (JSON), `is_applied` |
| **MaintenancePrediction** (N:1→Vehicle) | `predicted_service_date`, `predicted_service_km`, `severity` (low/medium/high/critical), `issue_type`, `estimated_cost`, `confidence_score`, `is_resolved` |
| **ChatSession** (N:1→User, nullable) | `session_key` (unique), `is_active`, `context` (JSON) |
| **ChatMessage** (N:1→ChatSession `messages`) | `role` (user/assistant/system), `content`, `metadata` (JSON) |

---

## `core` app — 0 models
Utilities only: `apps/core/mixins.py` (`SuccessResponseMixin`),
`apps/core/exceptions.py` (`FleetoraException` + subclasses, `custom_exception_handler`),
`apps/core/ws_auth.py` (`JWTAuthMiddleware`/`JWTAuthMiddlewareStack`).

---

## Signals (model-level automation)
- `apps/users/signals.py` — `post_save` on `User` auto-creates the matching role profile.
- `apps/vehicles/signals.py` — `post_save` on `Booking`: when `status == 'completed'`,
  recomputes the vehicle's `total_bookings` and `total_earnings` (sum of `total_amount`).
