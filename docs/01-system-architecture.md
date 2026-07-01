# 01 — System Architecture

This document explains how the whole system fits together: the two runtimes (Django
backend + React frontend), how they talk, and the nine cross-cutting flows (auth, REST,
WebSockets, payments, file upload, notifications, plus the data model).

---

## 1. Big picture

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Browser (React 19 SPA, Vite)                                              │
│   • localStorage: access_token, refresh_token, user, fleetora_lang         │
│   • axios instance (src/services/api.js) — attaches Bearer, auto-refreshes  │
│   • @tanstack/react-query for server state                                 │
│   • WebSocket clients for /ws/tracking and notifications                   │
└───────────────┬───────────────────────────────────┬──────────────────────┘
                │ HTTPS REST  /api/v1/...            │ WSS  /ws/...
                ▼                                     ▼
┌──────────────────────────────┐        ┌────────────────────────────────────┐
│  Django WSGI/ASGI (Daphne)   │        │  Channels (ASGI)                    │
│  • DRF views + serializers   │        │  • AllowedHostsOriginValidator      │
│  • SimpleJWT auth            │        │  • JWTAuthMiddlewareStack (custom)  │
│  • SuccessResponseMixin      │        │  • tracking + notifications routes  │
│  • custom_exception_handler  │        │  • consumers read scope['user']     │
└───────┬──────────────┬───────┘        └───────────────┬────────────────────┘
        │              │                                │
        ▼              ▼                                ▼
   PostgreSQL       Redis  ◄── cache, Celery broker, Channels layer ──►  Celery worker/beat
                                                                          │
        External: Razorpay (payments), Cloudinary (media),  ◄────────────┘
                  Firebase FCM (push), Google OAuth/Maps, SMTP (email)
```

The backend is one Django project (`config/`) with 12 apps under `backend/apps/`. It is
served two ways:
- **WSGI** (`config/wsgi.py`) for plain HTTP — what `python manage.py runserver` uses.
- **ASGI** (`config/asgi.py`) for HTTP **and** WebSockets — required for live tracking and
  notifications. Run with `daphne -b 0.0.0.0 -p 8000 config.asgi:application`.

> ⚠️ `'daphne'` is **not** at the top of `INSTALLED_APPS`, so `runserver` does **not** get
> the Channels override and serves WSGI only — `/ws/` returns 404. Always use Daphne (or
> the docker `daphne` container) when you need sockets.

---

## 2. Frontend flow

Entry: `frontend/src/main.jsx` → wraps `<App/>` in `QueryClientProvider` (react-query) and
imports `./i18n`. `frontend/src/App.jsx` defines routing:

- **`PublicLayout`** / **`PublicOnlyRoute`** — landing, login, register, forgot/reset
  password. `PublicOnlyRoute` redirects already-authenticated users to their role home.
- **`ProtectedRoute roles={[...]}`** — gates each dashboard area by `user.role`. Authenticated
  pages render inside `src/layouts/DashboardLayout.jsx`, whose sidebar `navItems` are keyed
  by role (customer / fleet_owner / driver / admin+super_admin).
- Post-login redirect map: `customer→/dashboard`, `fleet_owner→/fleet-owner/dashboard`,
  `driver→/driver/dashboard`, `admin|super_admin→/admin/dashboard`.

Auth/session state lives in `src/context/AuthContext.jsx` (`login`, `register`, `googleLogin`,
`logout`, `loadUser`, `updateUser`). On mount it calls `userAPI.getMe()` if an access token
exists. Server data is fetched via react-query hooks that call the grouped API objects in
`src/services/api.js`.

See [03 — API Reference](03-api-reference.md) for the full endpoint list and the per-feature
files for which page calls which endpoint.

## 3. Backend flow

A request enters through `config/urls.py`, which mounts every app under `/api/v1/<app>/`.
Each app has `urls.py` (or a `urls/` package) → view classes (DRF `APIView`/generics) →
serializers → models. Two conventions are enforced everywhere:

- **Success envelope** — views inherit `apps.core.mixins.SuccessResponseMixin` and return
  `self.success_response(data=...)` / `created_response()` / `deleted_response()`, producing
  `{success, message, data}`.
- **Error envelope** — `apps.core.exceptions.custom_exception_handler` (wired in
  `REST_FRAMEWORK`) wraps DRF errors as `{success:false, error:{code, message, details}}`.
  Domain errors subclass `FleetoraException` (`PaymentException`, `BookingException`,
  `TrackingException`).

Background work is offloaded to **Celery** (`config/celery.py`) — invoice generation,
refunds, notifications, reminders, analytics, payouts, AI maintenance prediction.

## 4. Database relationships (high level)

```
User (custom, UUID, role) ─1:1─ CustomerProfile / FleetOwnerProfile / BusinessProfile
  │                         └1:1─ Driver
  ├─1:N owned_vehicles → Vehicle ─1:N─ VehicleImage / VehicleDocument / VehicleAvailability / VehicleFeature
  │                          │     └─N:1─ Fleet (optional grouping)
  └─1:N customer_bookings → Booking ─1:N─ BookingTimeline / BookingDocument
                              │  ├─N:1 Vehicle   ├─N:1 Driver   ├─N:1 BusinessProfile
                              │  ├─1:N Payment ─1:N─ Refund        ├─1:1 Invoice
                              │  ├─1:1 Trip ─1:N─ TripLocation
                              │  ├─1:1 TrackingSession ─1:N─ TrackingPoint
                              │  └─1:N Review / Notification / OwnerPayout
```

Full field-level detail in [02 — Database Overview](02-database-overview.md).

## 5. Authentication flow (REST)

1. **Register** `POST /api/v1/auth/register/` → creates `User` + role profile + a 24h
   `EmailVerificationToken`, queues `send_verification_email`, returns `{user, tokens}`.
2. **Login** `POST /api/v1/auth/login/` → `get_tokens_for_user()` issues a refresh token with
   custom claims `role` and `email`, plus an access token (HS256, 60-min access, 7-day
   refresh, rotation + blacklist).
3. The SPA stores `access_token`/`refresh_token` in `localStorage`. Every API call attaches
   `Authorization: Bearer <access>` (request interceptor in `api.js`).
4. On **401**, the response interceptor calls `POST /auth/token/refresh/` once, queues
   concurrent requests, retries them, and on refresh failure clears auth and redirects to
   `/login`.
5. **Logout** blacklists the refresh token.

Details: [04-features/auth-and-registration.md](04-features/auth-and-registration.md).

## 6. API communication conventions

- Base URL `http://localhost:8000/api/v1` (configurable via `VITE_API_URL`). Vite proxies
  `/api` and `/ws` to `:8000` in dev.
- Lists are paginated (DRF pagination); list views wrap the paginated payload back in the
  success envelope, so `data` contains `{count, next, previous, results}`.
- Filtering via `django_filters` + DRF `SearchFilter`/`OrderingFilter` (e.g. vehicle search,
  booking/payment status filters).

## 7. WebSocket communication

ASGI entrypoint `config/asgi.py`:
`ProtocolTypeRouter` → `AllowedHostsOriginValidator` (anti-CSWSH) →
**`JWTAuthMiddlewareStack`** (`apps/core/ws_auth.py`) → `URLRouter` over the `tracking` and
`notifications` route lists.

- **JWT WS auth** (`apps/core/ws_auth.py`): reads the access token from the
  `Sec-WebSocket-Protocol` subprotocol (preferred) or `?token=` query param (fallback),
  validates it with the *same* `JWTAuthentication` used by REST, and **fails closed** to
  `AnonymousUser`.
- **Tracking** (`apps/tracking/consumers.py`, group `tracking_<booking_id>`): close `4001`
  if anonymous, `4003` if not a party to the booking. Drivers send `location_update`; the
  consumer persists a `TrackingPoint` and broadcasts to the group. Clients receive
  `location_update` / `initial_position` / `status_update`; `ping`→`pong` keep-alive.
- **Notifications** (`apps/notifications/consumers.py`, group `notifications_<user_id>`):
  sends `unread_count` on connect, pushes `notification` events, accepts `mark_read`.

Details: [04-features/tracking-and-websockets.md](04-features/tracking-and-websockets.md).

## 8. Payment flow (Razorpay)

```
Customer ─► POST /payments/create-order/ ─► Razorpay order (amount in paise)
        ◄─ {order_id, amount, key, prefill}
Razorpay Checkout (browser) ─► {payment_id, order_id, signature}
        ─► POST /payments/verify/ ─► HMAC-SHA256 verify(order|payment, KEY_SECRET)
            ├─ ok  → Payment.success, Booking.CONFIRMED + payment_status=paid,
            │        BookingTimeline entry, generate_invoice.delay(), notify customer
            └─ bad → Payment.failed (400)
Razorpay ─► POST /payments/webhook/razorpay/ (server-to-server) → handles payment.failed
```

Refunds: a cancelled paid booking auto-queues `initiate_refund` → `process_refund` (calls
Razorpay refund API). Owner payouts are modeled (`OwnerPayout`) and a daily Celery task moves
`pending`→`processing` for completed bookings. Details: [04-features/payments.md](04-features/payments.md).

## 9. File-upload flow

Media is stored in **Cloudinary** (`DEFAULT_FILE_STORAGE = cloudinary_storage...`). Uploads
use `multipart/form-data` through DRF `MultiPartParser`/`FormParser`:
- **Vehicle images** — `POST /vehicles/my/<id>/images/` (field `images`, multiple; `is_primary`
  flag applies to the first). Owner-or-admin only.
- **Vehicle documents** — `POST /vehicles/my/<id>/documents/` (RC, insurance, fitness, etc.).
- **Driver KYC** — license/aadhaar/pan files on the `Driver` model via the profile endpoint.
- **Trip photos** — `start_photo`/`end_photo` fields on `Trip`.

The frontend builds a `FormData` and posts it (e.g. `vehicleAPI.uploadImages`).

## 10. Notification flow

A single Celery task `apps.notifications.tasks.send_notification(user_id, type, title, message,
data, booking_id)` is the fan-out point. It:
1. Persists a `Notification` row (queryable at `/api/v1/notifications/`).
2. Pushes to the user's WebSocket group `notifications_<user_id>` (`notification_message`).
3. If the user has an `fcm_token`, queues `send_fcm_push` (Firebase Admin) for a mobile push.

Email is separate (`send_verification_email`, `send_password_reset_email`) via Django SMTP and
HTML templates. Triggers are scattered across views (booking created/approved, driver assigned,
payment success, vehicle approved, refund completed, trip updates). Details:
[04-features/notifications.md](04-features/notifications.md).

## 11. Cross-cutting constants (config/settings/base.py)

| Setting | Value | Used by |
|---------|-------|---------|
| `AUTH_USER_MODEL` | `users.User` | everything |
| `GST_RATE` | `0.18` | price calculator, invoice |
| `PLATFORM_COMMISSION_RATE` | `0.10` | price calculator, payout |
| `SIMPLE_JWT.ACCESS_TOKEN_LIFETIME` | 60 min | auth |
| `SIMPLE_JWT.REFRESH_TOKEN_LIFETIME` | 7 days | auth |
| `ROTATE_REFRESH_TOKENS` / `BLACKLIST_AFTER_ROTATION` | `True` | auth |
| `DEFAULT_FILE_STORAGE` | Cloudinary | uploads |
| `TIME_ZONE` | `Asia/Kolkata` | timestamps, Celery |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | env | payments |
| `FRONTEND_URL` | `http://localhost:5173` | email links |
