# 06 — Project Knowledge Base (Plain English)

This is the "explain it like I'm new here" guide. No source-reading required. If you read only
one document, read this one — then dip into the others for specifics.

---

## What is Fleetora?

Fleetora is an online marketplace for renting **commercial vehicles** in India — trucks,
tempos, containers, cranes, buses, refrigerated vehicles, and more. Think of it as "Airbnb for
trucks." Four kinds of people use it:

- **Customers** rent a vehicle for a job (e.g. move cargo from Mumbai to Pune).
- **Fleet owners** list their vehicles and earn money renting them out.
- **Drivers** physically operate vehicles when a customer wants one driven for them.
- **Admins / Super admins** run the platform: they approve owners, vehicles, and drivers, and
  watch the overall numbers.

## How the pieces fit

There are two programs running:

1. **The backend** (Python/Django) — the "brain." It stores all the data in a PostgreSQL
   database, enforces the rules, talks to outside services (payments, maps, push notifications),
   and exposes a web API. It also runs background jobs (Celery) for slow work like sending
   emails and generating invoices, and a real-time channel (WebSockets) for live GPS.
2. **The frontend** (React) — the "face." It's the website users see in their browser. It never
   touches the database directly; it asks the backend's API for everything.

They talk over two channels: ordinary **HTTP requests** (`/api/v1/...`) for almost everything,
and **WebSockets** (`/ws/...`) for things that need to update live, like a moving vehicle on a
map and the notification bell.

> Important operational detail: live features (tracking, notifications over sockets) only work
> when the backend is started with **Daphne** (`daphne ... config.asgi:application`). The plain
> `runserver` command serves regular pages but not sockets. PostgreSQL and Redis must be running.

## How users sign in

When you log in, the backend hands your browser two digital "passes" (JWT tokens): a short-lived
**access token** (good for ~1 hour) and a longer **refresh token** (good for ~7 days). The
browser keeps them and attaches the access token to every request. When the access token
expires, the app quietly uses the refresh token to get a new one — you don't notice. There are
no old-style server sessions or cookies. Your **role** (customer/owner/driver/admin) is baked
into the token, and the backend uses it to decide what you're allowed to do.

## The main story: a rental from start to finish

1. A **customer searches** for vehicles, filtering by type, price, city, and dates. The system
   only shows vehicles that are approved and actually free for those dates.
2. They open a vehicle, see photos and reviews, pick dates, and the app calculates the price:
   the daily rate × days, plus an optional driver charge, plus **18% GST**, plus a **10%
   platform fee**, plus a refundable **security deposit**.
3. They click **Book**. The booking starts as `pending` and the **fleet owner is notified**.
4. The **owner approves** (or rejects) it. On approval the customer is told to pay.
5. The customer **pays through Razorpay** (India's popular payment gateway). The backend
   cryptographically verifies the payment is genuine, marks the booking `confirmed`, and
   generates a **GST invoice**.
6. The owner **assigns a driver** (if the rental includes one). The driver and customer are
   both notified.
7. During the trip the driver's phone shares its **GPS location**, and the customer watches the
   vehicle move on a **live map**.
8. When the job is done the trip is marked **completed**, and the customer can leave a
   **review**, which updates the vehicle's rating.
9. If a booking is cancelled after payment, a **refund** is automatically started.

## What each part of the database holds

- **Users & profiles** — one account table for everyone, plus extra detail tables per role
  (customer, fleet owner, business, driver). KYC info (license, Aadhaar, PAN) and bank details
  live here.
- **Vehicles** — the listings, with photos, documents (RC, insurance…), specs, pricing, and an
  approval flag. Owner-blocked dates live alongside.
- **Bookings** — the heart of the system: who rented what, when, for how much, and the current
  status. A **timeline** table logs every status change for audit.
- **Payments** — every Razorpay transaction, the GST invoices, refunds, and (planned) owner
  payouts.
- **Drivers & trips** — driver records and the trip that fulfills a booking, including a GPS
  history.
- **Tracking** — live session + the stream of GPS points; also geofence definitions.
- **Notifications** — every alert sent to a user, plus reusable templates.
- **Reviews, analytics, AI** — ratings, daily/aggregate stats, and the smart features
  (recommendations, price suggestions, maintenance prediction, chatbot).

## The background helpers (Celery)

Some work shouldn't block a web request, so it's queued and done by background workers:
- Sending verification/reset **emails**.
- **Generating invoices** after payment.
- **Processing refunds** through Razorpay.
- **Booking reminders** (every 2 hours, for trips starting within a day).
- **Daily analytics** rollup, **payout** processing, and a weekly **maintenance prediction**.

## Notifications: three ways at once

When something important happens, one function fans it out: it (1) saves an in-app notification
you can see in the bell menu, (2) pushes it live over the WebSocket, and (3) if you've installed
a mobile app with push enabled, sends a **Firebase** push. Emails (verification, password reset)
are handled separately.

## Money rules in one place

- **GST**: 18% (split as 9% CGST + 9% SGST on the invoice).
- **Platform commission**: 10%.
- Everything is in **Indian Rupees (₹)**.
- A **security deposit** is collected up front and is meant to be refundable.

## Languages

The website speaks **English, Hindi, and Marathi**. You pick a language from the globe menu and
it's remembered in your browser. Note that text *generated by the backend* (like notification
messages and API errors) is currently English-only.

## Honest status — what's solid vs. unfinished

**Solid:** auth & JWT refresh, vehicle search with availability, booking creation/approval,
Razorpay pay + verify + invoice, refunds, the WebSocket auth and live-tracking plumbing, the
multi-channel notification fan-out, reviews, and the multilingual UI.

**Unfinished / known issues** (documented in detail in each feature file):
- **Trips are never auto-created** when a driver is assigned, so the driver's trip screens and
  the trip → completion path don't run in the normal flow.
  ([drivers-and-trips](04-features/drivers-and-trips.md))
- **Bookings never enter `in_progress`**, so "active rentals" counts read zero.
  ([bookings](04-features/bookings.md))
- **The fleet-owner booking dashboard endpoint crashes** on a bad field reference (use the
  analytics endpoint instead). ([analytics](04-features/analytics-and-dashboards.md))
- **Owner payouts aren't generated**, so owner settlement is modeled but not automated.
  ([payments](04-features/payments.md))
- **The chatbot's reply doesn't display** due to a field-name mismatch between frontend and
  backend. ([ai-engine](04-features/ai-engine.md))
- **Geofencing** is modeled but nothing evaluates it; **notification templates** exist but
  aren't used; **email verification isn't enforced**.

None of these block the core "search → book → pay → invoice" path, which works end to end.

## Where to go next

- Architecture & flows → [01-system-architecture.md](01-system-architecture.md)
- Data model → [02-database-overview.md](02-database-overview.md)
- Endpoints → [03-api-reference.md](03-api-reference.md)
- Any feature in depth → [04-features/](04-features/)
- Role walkthroughs → [05-user-journeys.md](05-user-journeys.md)
