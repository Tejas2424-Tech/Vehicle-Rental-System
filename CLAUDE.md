# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Fleetora — India's commercial-vehicle rental marketplace. A Django REST + Channels backend (`backend/`)
and a React/Vite SPA frontend (`frontend/`). Connects customers, fleet owners, drivers, and admins for
booking trucks/equipment, with payments (Razorpay), live GPS tracking (WebSockets), and AI features.

## Commands

### Backend (`backend/`, virtualenv at `backend/venv`)
- Run HTTP-only dev server: `python manage.py runserver` — **NOTE: this serves WSGI only; WebSockets 404.**
  `'daphne'` is not at the top of `INSTALLED_APPS`, so Channels does not override `runserver`.
- **Run with WebSockets (required for tracking/notifications): `daphne -b 0.0.0.0 -p 8000 config.asgi:application`**
- Migrations: `python manage.py makemigrations` / `python manage.py migrate`
- Tests (Django test runner): `python manage.py test` — single app/test: `python manage.py test apps.bookings` or `python manage.py test apps.bookings.tests.TestClass.test_method`
- Celery worker / beat: `celery -A config.celery worker -l info` / `celery -A config.celery beat -l info --scheduler django_celery_beat.schedulers:DatabaseScheduler`
- API docs (when running): Swagger at `/api/docs/`, schema at `/api/schema/`
- Default settings module is `config.settings.development` (set in `manage.py`); production uses `config.settings.production`.

### Frontend (`frontend/`)
- Dev server (port 5173, proxies `/api` and `/ws` to `:8000`): `npm run dev`
- Build: `npm run build` — Lint: `npm run lint` (eslint, `--max-warnings 0`)

### Full stack via Docker (`backend/docker/`)
- `docker compose -f docker/docker-compose.yml up` — brings up Postgres, Redis, gunicorn web, a separate
  `daphne` channels container (port 8001), Celery worker + beat, and nginx.

### Infrastructure required for local dev
- **PostgreSQL** and **Redis** must be running. Redis backs caching, Celery, **and the Channels layer** —
  WebSocket consumers call `group_add` before `accept`, so without Redis even authenticated sockets fail.
- Config is env-driven via `django-environ`; copy `backend/.env.example` → `backend/.env`.

## Backend architecture

- **Settings** split in `config/settings/`: `base.py` (everything) ← `development.py` (DEBUG, debug_toolbar,
  silk, console email) / `production.py`. Business constants live in settings too (`GST_RATE`,
  `PLATFORM_COMMISSION_RATE`).
- **Apps** live under `apps/` (one Django app per domain): `users`, `vehicles`, `bookings`, `payments`,
  `fleets`, `drivers`, `tracking`, `analytics`, `notifications`, `reviews`, `ai_engine`, plus shared `core`.
- **Custom user model** `users.User` (`AUTH_USER_MODEL`). Roles: `customer`, `fleet_owner`, `driver`,
  `business`, `admin`, `super_admin`. Profile data is split into per-role profile models.
- **URLs**: every app is mounted under `/api/v1/<app>/` in `config/urls.py`. Larger apps split urls/views
  into packages (e.g. `apps/users/urls/{auth,users}.py`, `apps/users/views/{auth_views,user_views}.py`).
- **Auth**: SimpleJWT (`Bearer` access/refresh tokens, HS256, `user_id` claim, rotation + blacklist). The
  SPA is stateless (tokens in localStorage) — there is **no session cookie**.
- **API response envelope** (follow this everywhere):
  - Success: views inherit `apps.core.mixins.SuccessResponseMixin` → `self.success_response(data=...)`
    returns `{success, message, data}`. `created_response` / `deleted_response` for 201/204.
  - Errors: `apps.core.exceptions.custom_exception_handler` (wired in `REST_FRAMEWORK`) wraps DRF errors as
    `{success: false, error: {code, message, details}}`. Domain errors subclass `FleetoraException`
    (`PaymentException`, `BookingException`, `TrackingException`).
- **Async / background**: Celery (`config/celery.py`) with a `beat_schedule` for booking reminders, vehicle
  availability, daily analytics, payouts, and AI maintenance prediction. Tasks live in each app's `tasks.py`.
- **External services**: Cloudinary (media storage — `DEFAULT_FILE_STORAGE`), Razorpay (payments), Firebase
  Admin (FCM push), Google OAuth + Google Maps, `drf-spectacular` (OpenAPI), `django-simple-history` (audit).

### WebSockets / live tracking (the non-obvious part)
- ASGI entrypoint `config/asgi.py`: `ProtocolTypeRouter` → `AllowedHostsOriginValidator` (outermost, anti-CSWSH)
  → **`JWTAuthMiddlewareStack`** → `URLRouter` over `tracking` + `notifications` routes.
- `apps/core/ws_auth.py` is a **custom JWT Channels middleware** (replaces the cookie-only
  `AuthMiddlewareStack`). It authenticates the SPA's SimpleJWT access token from the
  `Sec-WebSocket-Protocol` header (preferred) or `?token=` query param (fallback), using
  `JWTAuthentication().get_validated_token()` + `.get_user()`. It **fails closed** to `AnonymousUser`.
- Consumers (`apps/tracking/consumers.py`, `apps/notifications/consumers.py`) read `scope['user']`: close
  `4001` if anonymous, `4003` if authenticated but not a party to the booking. Routes in each app's
  `routing.py`; groups are `tracking_<booking_id>` / `notifications_<user_id>`.

## Frontend architecture

- React 19 + Vite, `@` aliases `src/`. Routing in `src/App.jsx`: `ProtectedRoute` (role-gated) and
  `PublicOnlyRoute` wrappers; authenticated pages render inside `src/layouts/DashboardLayout.jsx` with a
  per-role sidebar (`navItems` keyed by `user.role`).
- **API layer**: `src/services/api.js` is the single axios instance. A request interceptor attaches the JWT;
  a response interceptor transparently refreshes on 401 via `/auth/token/refresh/` with a queued-retry
  mechanism, and redirects to `/login` on refresh failure. All endpoints are exported as grouped objects
  (`authAPI`, `vehicleAPI`, `bookingAPI`, …) — add new calls there, don't call axios ad hoc.
- **Server state** via `@tanstack/react-query`; auth/session via `src/context/AuthContext`. Tokens and `user`
  live in `localStorage` (`access_token`, `refresh_token`, `user`).
- Styling: Tailwind 3 + Radix UI primitives (`components/ui`) + Framer Motion; charts via Recharts; icons via
  lucide-react. Shared constants/enums (roles, vehicle categories, booking statuses) in `src/constants`.
- WebSocket base URL is `VITE_WS_URL` (default `ws://localhost:8000`); the tracking client lives in
  `src/pages/tracking/TrackingPage.jsx` and connects with `?token=<access_token>`.

## Known incomplete areas
- Tracking map is a styled placeholder (`MapPlaceholder` in `TrackingPage.jsx`) — no real Google Maps render
  and no driver GPS broadcaster yet; the WS proves auth/connection only.
- No i18n library is wired despite `USE_I18N`; UI is English-only.
