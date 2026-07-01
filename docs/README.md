# Fleetora — Developer Documentation

**Fleetora** is India's commercial-vehicle rental marketplace. It connects four kinds of
users — **customers** who rent trucks/equipment, **fleet owners** who list vehicles,
**drivers** who operate them, and **admins/super-admins** who run the platform — and
handles the full lifecycle: search → book → pay (Razorpay) → assign driver → live GPS
tracking → complete → review.

- **Backend:** Django + Django REST Framework + Django Channels (ASGI/WebSockets), Celery,
  PostgreSQL, Redis. Source in [`backend/`](../backend/).
- **Frontend:** React 19 + Vite single-page app. Source in [`frontend/`](../frontend/).
- **Auth:** stateless SimpleJWT (access/refresh tokens in `localStorage`); **no session cookie**.
- **Money:** all amounts in **INR**; GST `18%`, platform commission `10%`.

> This documentation was written by reading the source directly. Where the code contains
> a bug or an unfinished path, it is documented honestly in the relevant feature file under
> *"Missing validations / possible bugs"* — it is **not** smoothed over.

---

## Table of contents

| # | Document | What's inside |
|---|----------|---------------|
| — | [01 — System Architecture](01-system-architecture.md) | Frontend flow, backend flow, DB relationships, auth flow, API/WebSocket comms, payment flow, file-upload flow, notification flow |
| — | [02 — Database Overview](02-database-overview.md) | Every model (38) across 12 apps: purpose, fields, relationships, enums, indexes |
| — | [03 — API Reference](03-api-reference.md) | Every `/api/v1/` endpoint: method, URL, auth, request, response, permissions |
| — | [05 — User Journeys](05-user-journeys.md) | Step-by-step journeys for Customer, Fleet Owner, Driver, Super Admin |
| — | [06 — Knowledge Base](06-knowledge-base.md) | Plain-English explanation of the whole app for a new developer |

### Feature deep-dives ([`04-features/`](04-features/))
Each file follows the same 18-point template (purpose, access, workflow, pages, APIs,
models, business logic, validation, permissions, notifications, events, payments, files,
cross-module interactions, edge cases, bugs, improvements).

| Feature file | Covers |
|--------------|--------|
| [auth-and-registration.md](04-features/auth-and-registration.md) | Registration, login, JWT, Google OAuth, email verification, password reset/change |
| [user-and-roles.md](04-features/user-and-roles.md) | Roles, role-based profiles, profile management, admin user management, fleet-owner approval |
| [vehicles.md](04-features/vehicles.md) | Vehicle CRUD, images/documents, availability, categories, search/filters, vehicle approval, price calculator |
| [bookings.md](04-features/bookings.md) | Booking creation, status lifecycle, owner approval, cancellation, dashboards |
| [payments.md](04-features/payments.md) | Razorpay order/verify/webhook, invoices & GST, refunds, owner payouts, commission |
| [drivers-and-trips.md](04-features/drivers-and-trips.md) | Driver KYC/verification, assignment, trip lifecycle, earnings |
| [tracking-and-websockets.md](04-features/tracking-and-websockets.md) | Live GPS, tracking sessions/points, geofencing, WS consumers, JWT WS auth, ETA |
| [notifications.md](04-features/notifications.md) | In-app + WebSocket + FCM push + email, templates, triggers |
| [reviews.md](04-features/reviews.md) | Ratings, owner responses, verified-booking gate |
| [analytics-and-dashboards.md](04-features/analytics-and-dashboards.md) | Admin/fleet-owner/customer/driver dashboards, daily/vehicle/user analytics |
| [ai-engine.md](04-features/ai-engine.md) | Recommendations, dynamic pricing, maintenance prediction, chatbot |
| [fleets.md](04-features/fleets.md) | Grouping vehicles into fleets |
| [multi-language.md](04-features/multi-language.md) | i18n (English/Hindi/Marathi), language selector, persistence |

---

## The 12 backend apps at a glance

| App | Path | Responsibility |
|-----|------|----------------|
| `users` | `backend/apps/users/` | Custom user model, roles, role profiles, auth |
| `vehicles` | `backend/apps/vehicles/` | Vehicle listings, images, docs, availability, approval |
| `bookings` | `backend/apps/bookings/` | Booking lifecycle + timeline |
| `payments` | `backend/apps/payments/` | Razorpay, invoices, refunds, payouts |
| `fleets` | `backend/apps/fleets/` | Grouping owner vehicles |
| `drivers` | `backend/apps/drivers/` | Driver profiles, trips, trip GPS history |
| `tracking` | `backend/apps/tracking/` | Live tracking sessions, points, geofencing |
| `analytics` | `backend/apps/analytics/` | Aggregated metrics & dashboards |
| `notifications` | `backend/apps/notifications/` | In-app/push/email notifications + templates |
| `reviews` | `backend/apps/reviews/` | Ratings & reviews |
| `ai_engine` | `backend/apps/ai_engine/` | Recommendations, pricing, maintenance, chatbot |
| `core` | `backend/apps/core/` | Shared mixins, exceptions, WebSocket JWT auth (no models) |

## Running the system (quick reference)
- **PostgreSQL + Redis must be running** (Redis backs cache, Celery, and the Channels layer).
- Backend with WebSockets: `daphne -b 0.0.0.0 -p 8000 config.asgi:application`
  (plain `python manage.py runserver` serves HTTP only — `/ws/` returns 404).
- Frontend: `npm run dev` (port 5173; proxies `/api` and `/ws` to `:8000`).
- Celery worker: `celery -A config.celery worker -l info`; beat for scheduled tasks.
- API docs (Swagger): `http://localhost:8000/api/docs/`.
