# Feature: Fleets

1. **Feature name** — Fleets: grouping a fleet owner's vehicles into named organizational units.

2. **Purpose** — Let an owner organize many vehicles under a fleet (with logo, city/state) and
   surface fleet-level stats (revenue, bookings, utilization, vehicle counts).

3. **Who can access** — `IsFleetOwner`. Each owner manages their own fleets.

4. **End-to-end workflow** — Owner creates a fleet (`POST /fleets/`), optionally assigns vehicles
   to it via `Vehicle.fleet`, and views/updates/deactivates it (`/fleets/<id>/`).

5. **Frontend pages** — fleet management surfaces in the fleet-owner area (`fleetAPI` in
   `src/services/api.js`). (Primary owner workflows live in `MyVehicles.jsx` /
   `FleetOwnerDashboard.jsx`.)

6. **Backend APIs** — `/api/v1/fleets/` and `/api/v1/fleets/<uuid:pk>/`
   (see [API reference](../03-api-reference.md#fleets--apiv1fleets)).

7. **DB models** — `Fleet` (`apps/fleets/models.py`); `Vehicle.fleet` FK links vehicles in.

8. **Business logic** — `Fleet` exposes properties `vehicle_count` and `active_vehicle_count`
   (vehicles with `status='available'`); stats fields (`total_revenue`, `total_bookings`,
   `utilization_rate`) are stored on the model.

9. **Validation rules** — standard serializer validation; ownership enforced by scoping to
   `request.user`.

10. **Permissions / role checks** — `IsFleetOwner`; querysets filtered to the owner's fleets.

11. **Notifications triggered** — none.

12. **Events** — none.

13. **Payment flow** — N/A (revenue is a stored stat, not a money movement).

14. **Responsible files** — `apps/fleets/views.py`, `models.py`, `serializers.py`, `urls.py`;
    `Vehicle.fleet` in `apps/vehicles/models.py`.

15. **Cross-module interactions** — groups [vehicles](vehicles.md); could scope
    [analytics](analytics-and-dashboards.md) and driver assignment, but those don't use it yet.

16. **Edge cases handled** — soft management via `is_active`; vehicle FK is `SET_NULL` so
    deleting a fleet doesn't delete vehicles.

17. **Missing validations / possible bugs**
    - Fleet stat fields (`total_revenue`, `total_bookings`, `utilization_rate`) are **never
      updated** by any code path — they stay at defaults.
    - Driver assignment and analytics don't honor fleet membership, so fleets are currently
      mostly an organizational label.

18. **Suggested improvements** — recompute fleet stats on booking completion (mirror the vehicle
    signal); scope fleet-owner analytics and assignable drivers by fleet; expose a fleet detail
    dashboard.
