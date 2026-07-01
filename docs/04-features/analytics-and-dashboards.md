# Feature: Analytics & Dashboards

1. **Feature name** — Role dashboards (admin, fleet owner, customer, driver) and aggregated
   analytics models with a daily report job.

2. **Purpose** — Give each role a summary of the metrics that matter (revenue, bookings,
   utilization, approvals) and precompute daily/per-entity aggregates.

3. **Who can access** — Customer dashboard: any auth user (own data). Fleet-owner dashboard +
   analytics: `IsFleetOwner`. Admin dashboard: `IsAdminUser`. Driver dashboard: `IsDriver`.

4. **End-to-end workflow** — Each dashboard endpoint runs live aggregate queries and returns
   counts/sums + recent items. A nightly Celery task (`generate_daily_report`, 00:30) writes
   `DailyAnalytics`.

5. **Frontend pages** — `src/pages/customer/CustomerDashboard.jsx`,
   `fleet_owner/FleetOwnerDashboard.jsx`, `driver/DriverDashboard.jsx`,
   `admin/AdminDashboard.jsx` (Recharts); `analyticsAPI`/dashboard methods in `services/api.js`.

6. **Backend APIs** — `/api/v1/analytics/admin/dashboard/`, `/analytics/fleet-owner/`,
   `/bookings/dashboard/customer/`, `/bookings/dashboard/fleet-owner/`, `/drivers/dashboard/`
   (see [API reference](../03-api-reference.md)).

7. **DB models** — `DailyAnalytics`, `VehicleAnalytics`, `UserAnalytics`
   (`apps/analytics/models.py`); dashboards also aggregate `Booking`/`Vehicle`/`Driver` live.

8. **Business logic**
   - **Customer** (`CustomerDashboardView`): counts active/upcoming/completed, total spending
     (paid), recent 5.
   - **Fleet owner** (`FleetOwnerDashboardView`): revenue (sum of `owner_payout` on paid),
     active/total vehicles, active rentals, pending approvals, recent 5.
   - **Admin** (`analytics/views.py AdminDashboardView`): platform totals, revenue, pending
     approvals (vehicles/fleet-owners/drivers), 30-day charts.
   - **Driver** (`DriverDashboardView`): verification, availability, rating, trip counts.

9. **Validation rules** — none beyond role gating; aggregates default to 0 when empty.

10. **Permissions / role checks** — `IsAuthenticated`, `IsFleetOwner`, `IsDriver`, `IsAdminUser`
    as above.

11. **Notifications triggered** — none.

12. **Events** — none (read-only). Daily aggregation runs on Celery beat.

13. **Payment flow** — reads payment/booking sums; doesn't move money.

14. **Responsible files** — `apps/analytics/views.py`, `models.py`, `tasks.py`, `urls.py`;
    `apps/bookings/views.py` (customer/owner dashboards); `apps/drivers/views.py`; frontend
    dashboard pages.

15. **Cross-module interactions** — aggregates across [bookings](bookings.md),
    [payments](payments.md), [vehicles](vehicles.md), [drivers](drivers-and-trips.md),
    [users](user-and-roles.md).

16. **Edge cases handled** — null-safe sums (`or 0`); recent lists capped at 5; role-scoped
    querysets.

17. **Missing validations / possible bugs**
    - **`FleetOwnerDashboardView` will 500:** `total_days = sum(v.total_days for v in vehicles)`
      references `Vehicle.total_days`, which doesn't exist (`total_days` is a `Booking` field) →
      `AttributeError`.
    - **`active_rentals` is always 0** on customer/owner/admin dashboards because it counts
      `status='in_progress'`, a state no code ever sets (see [bookings](bookings.md)).
    - `VehicleAnalytics`/`UserAnalytics` are defined but no job populates them (only
      `DailyAnalytics` has a writer).
    - Live aggregates run unbounded queries (no caching) — fine at small scale, costly later.

18. **Suggested improvements** — fix the `total_days` bug; once `in_progress` is implemented the
    dashboards become meaningful; populate per-vehicle/per-user analytics in the daily job;
    cache dashboard payloads; add date-range filters and CSV export.
