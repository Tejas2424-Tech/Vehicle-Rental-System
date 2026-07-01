# 03 — API Reference

Every endpoint is mounted under `/api/v1/<app>/` (see `config/urls.py`). All responses use the
envelope `{success, message, data}` (or `{success:false, error:{code,message,details}}` on
error). Auth is `Authorization: Bearer <access_token>` unless marked **Public**.

**Permission key:** Public = `AllowAny` · Auth = `IsAuthenticated` · Customer/FleetOwner/Driver
= role permission · Admin = `IsAdminUser` (`admin` or `super_admin`).

Interactive schema: Swagger `/api/docs/`, ReDoc `/api/redoc/`, OpenAPI `/api/schema/`.

---

## Auth — `/api/v1/auth/`  (`apps/users/urls/auth.py`)

| Method | Path | Auth | Body | Response |
|--------|------|------|------|----------|
| POST | `register/` | Public | `first_name,last_name,email,phone?,role,password,confirm_password` | `{user, tokens:{access,refresh}}` |
| POST | `login/` | Public | `email,password` | `{user, tokens}` |
| POST | `logout/` | Auth | `refresh` | message (blacklists refresh) |
| POST | `google/` | Public | `token` (Google id_token), `role?` | `{user, tokens}` |
| POST | `token/refresh/` | Public | `refresh` | `{access, refresh}` |
| POST | `verify-email/` | Public | `token` | message |
| POST | `forgot-password/` | Public | `email` | generic message (no user enumeration) |
| POST | `reset-password/` | Public | `token,password,confirm_password` | message |
| POST | `change-password/` | Auth | `old_password,new_password` | message |

## Users — `/api/v1/users/`  (`apps/users/urls/users.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET/PATCH | `me/` | Auth | current user (`MeView`) |
| GET/PATCH | `me/customer-profile/` | Auth | `CustomerProfileView` |
| GET/PATCH | `me/fleet-owner-profile/` | Auth | `FleetOwnerProfileView` |
| GET | `admin/` | Admin | list users; filters `search`, `role`, paginated |
| GET/PATCH | `admin/<uuid:pk>/` | Admin | user detail/update |
| POST | `admin/<uuid:pk>/toggle-active/` | Admin | activate/deactivate |
| POST | `admin/fleet-owner/<int:pk>/approve/` | Admin | body `action: approve\|reject`, `reason?` (operates on FleetOwnerProfile pk) |

## Vehicles — `/api/v1/vehicles/`  (`apps/vehicles/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `` (list) | Public | filters: `category` (multi), `min_price`/`max_price`, `city`, `state`, `fuel_type`, `min/max_capacity`, `driver_available`, `has_gps`, `has_ac`, `min_rating`, `pickup_date`+`return_date` (availability), `search`, ordering. Only `available`+`is_verified` shown |
| GET | `featured/` | Public | up to 12 featured vehicles |
| GET | `<uuid:id>/` | Public | detail w/ images, documents, features |
| POST | `price/calculate/` | Public | body `vehicle,pickup_date,return_date,with_driver` → price breakdown |
| GET | `my/` | FleetOwner | owner's vehicles |
| POST | `my/create/` | FleetOwner | create (status → `pending_approval`) |
| GET/PATCH/DELETE | `my/<uuid:pk>/` | FleetOwner + OwnerOrAdmin | DELETE = soft (set `inactive`); blocked if active bookings |
| POST/DELETE | `my/<uuid:vehicle_id>/images/` | Auth (owner/admin) | multipart `images`, `is_primary` |
| DELETE | `my/<uuid:vehicle_id>/images/<int:image_id>/` | Auth (owner/admin) | delete one image |
| POST | `my/<uuid:vehicle_id>/documents/` | FleetOwner | upload a document |
| GET/POST | `my/<uuid:vehicle_id>/availability/` | FleetOwner | list / block date windows |
| GET | `admin/` | Admin | all vehicles; filters incl. `is_verified` |
| POST | `admin/create/` | Admin | admin-create vehicle |
| POST | `admin/<uuid:pk>/approve/` | Admin | body `action: approve\|reject`, `reason?` |

## Bookings — `/api/v1/bookings/`  (`apps/bookings/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `` (list) | Auth | current customer's bookings; filters `status`, `payment_status` |
| POST | `create/` | Auth | body validated by `BookingCreateSerializer` → status `pending` |
| GET | `<uuid:pk>/` | Auth | detail w/ timeline (customer-owned) |
| POST | `<uuid:pk>/cancel/` | Auth | body `reason?`; only if `can_cancel()`; auto-refund if paid |
| GET | `owner/` | FleetOwner | bookings for owner's vehicles |
| POST | `owner/<uuid:pk>/approve/` | FleetOwner | body `action: approve\|reject`, `reason?` (only from `pending`) |
| POST | `owner/<uuid:pk>/assign-driver/` | FleetOwner | body `driver_id` (must be `approved`) → status `driver_assigned` |
| GET | `admin/` | Admin | all bookings; search booking#/email/reg# |
| GET | `dashboard/customer/` | Auth | counts + recent bookings + total spending |
| GET | `dashboard/fleet-owner/` | FleetOwner | revenue/vehicle/booking stats |

## Payments — `/api/v1/payments/`  (`apps/payments/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `create-order/` | Auth | body `booking_id`/`booking` → Razorpay order `{order_id,amount(paise),key,prefill}` |
| POST | `verify/` | Auth | body `razorpay_order_id,razorpay_payment_id,razorpay_signature` → HMAC verify, confirm booking |
| GET | `history/` | Auth | user's payments; filters `status`, `payment_type` |
| GET | `invoice/<uuid:booking_id>/` | Auth | invoice (customer-owned) |
| POST | `refund/<uuid:booking_id>/` | Auth | request refund (booking must be `cancelled` + a successful payment) |
| POST | `webhook/razorpay/` | Public | server-to-server; verifies webhook signature; handles `payment.failed` |
| GET | `admin/` | Admin | all payments |

## Fleets — `/api/v1/fleets/`  (`apps/fleets/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET/POST | `` | FleetOwner | list/create fleets |
| GET/PATCH/DELETE | `<uuid:pk>/` | FleetOwner | fleet detail/update/deactivate |

## Drivers — `/api/v1/drivers/`  (`apps/drivers/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET/PATCH | `profile/` | Auth | get-or-create driver profile; PATCH updates KYC/bank |
| GET | `dashboard/` | Driver | verification, availability, rating, trip counts, recent trips |
| GET | `trips/` | Driver | driver's trips |
| POST | `trips/<uuid:pk>/status/` | Driver | body `status` (+`notes?`); validated state machine |
| GET | `admin/` | Admin | all drivers |
| POST | `admin/<uuid:pk>/approve/` | Admin | body `action: approve\|reject`, `reason?` |

## Tracking — `/api/v1/tracking/`  (`apps/tracking/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `<uuid:booking_id>/` | Auth (party only) | session + last 50 points + `maps_api_key` |
| POST | `<uuid:booking_id>/start/` | Auth (admin/owner/driver) | get-or-create + activate session |
| GET | `<uuid:booking_id>/eta/` | Auth | Haversine ETA from last point to drop |

## Analytics — `/api/v1/analytics/`  (`apps/analytics/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `admin/dashboard/` | Admin | platform totals, revenue, pending approvals, charts |
| GET | `fleet-owner/` | FleetOwner | owner analytics |

## Notifications — `/api/v1/notifications/`  (`apps/notifications/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `` | Auth | list + `unread_count`; filter `is_read` |
| POST | `mark-read/` | Auth | mark all read |
| POST | `<uuid:pk>/mark-read/` | Auth | mark one read |
| POST | `fcm-token/` | Auth | update `fcm_token` |

## Reviews — `/api/v1/reviews/`  (`apps/reviews/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `vehicle/<uuid:vehicle_id>/` | Public | published reviews for a vehicle |
| POST | `create/` | Auth | body `booking_id` + ratings/comment; booking must be `completed` & owned |

## AI Engine — `/api/v1/ai/`  (`apps/ai_engine/urls.py`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `recommend/` | Public | body `cargo_weight,distance_km,budget,pickup_city,cargo_type` → recommendations |
| GET/POST | `pricing/<uuid:vehicle_id>/` | FleetOwner | GET suggestion; POST `apply:true` updates price |
| GET | `maintenance/<uuid:vehicle_id>/` | FleetOwner | predictions list |
| POST | `chat/` | Public | body `message`, `session_key?` → `{session_key, response}` |
| GET | `chat/<str:session_key>/history/` | Public | message history |

---

## WebSocket endpoints (ASGI, not REST)

| URL | Group | Direction | Messages |
|-----|-------|-----------|----------|
| `ws/tracking/<booking_id>/` | `tracking_<booking_id>` | duplex | client→ `location_update` (driver only), `ping`; server→ `location_update`, `initial_position`, `status_update`, `pong` |
| `ws/notifications/` | `notifications_<user_id>` | duplex | server→ `unread_count`, `notification`; client→ `mark_read` |

Auth: access token via `Sec-WebSocket-Protocol` (preferred) or `?token=` query param. Close
codes: `4001` unauthenticated, `4003` not a party to the booking. See
[tracking-and-websockets.md](04-features/tracking-and-websockets.md).
