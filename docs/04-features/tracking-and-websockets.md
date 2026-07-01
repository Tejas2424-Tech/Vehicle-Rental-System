# Feature: Live GPS Tracking & WebSockets

1. **Feature name** — Real-time GPS tracking (WebSocket), tracking sessions/points, ETA, the
   JWT WebSocket auth middleware, and geofencing models.

2. **Purpose** — Stream a vehicle's live position to authorized parties during a trip, persist
   the route, and compute a rough ETA.

3. **Who can access** — Only **parties to the booking**: admin, the booking's customer, the
   vehicle owner, or the assigned driver. Drivers are the only ones allowed to *broadcast*
   position.

4. **End-to-end workflow**
   1. Driver (or owner/admin) `POST /tracking/<booking_id>/start/` → get-or-create + activate a
      `TrackingSession`.
   2. Driver page opens `ws/tracking/<booking_id>/?token=<access>`; browser geolocation
      `watchPosition()` sends `location_update` frames.
   3. Consumer persists a `TrackingPoint`, updates session `last_*`, and broadcasts to group
      `tracking_<booking_id>`.
   4. Customer's `TrackingPage` receives `location_update`/`initial_position` and renders the
      map; `GET /tracking/<id>/eta/` gives remaining distance + ETA.

5. **Frontend pages** — `src/pages/tracking/TrackingPage.jsx` (WS client, side panel),
   `src/components/tracking/LiveMap.jsx` (Google Map or fallback placeholder),
   `src/pages/driver/DriverTrips.jsx` (driver broadcaster); `trackingAPI` in `services/api.js`.

6. **Backend APIs / sockets** — REST `/api/v1/tracking/...`; socket `ws/tracking/<booking_id>/`
   (see [API reference](../03-api-reference.md#websocket-endpoints-asgi-not-rest)).

7. **DB models** — `TrackingSession`, `TrackingPoint`, `Geofence`, `GeofenceAlert`
   (`apps/tracking/models.py`); plus `Driver.current_latitude/longitude` and
   `TripLocation` (drivers app).

8. **Business logic**
   - **WS auth** (`apps/core/ws_auth.py`): extracts the access token from
     `Sec-WebSocket-Protocol` (skipping scheme markers `bearer/jwt/access_token/authorization`)
     or `?token=`; validates with `JWTAuthentication().get_validated_token()` + `.get_user()`;
     **fails closed** to `AnonymousUser`. Wrapped by `AllowedHostsOriginValidator` (anti-CSWSH).
   - **Consumer** (`apps/tracking/consumers.py`): `connect()` closes `4001` (anon) / `4003`
     (not a party); `receive()` accepts `location_update` (driver-only, persists + broadcasts)
     and `ping`→`pong`; `save_location()` writes a `TrackingPoint` and updates the session.
   - **ETA** (`ETAView`): Haversine distance from last point to drop coords ÷ last speed
     (floored to 40 km/h if missing/slow).

9. **Validation rules** — only the assigned driver's frames are persisted/broadcast
   (`is_driver()` check); session must be `is_active` to store points; ETA needs both a last
   position and a drop lat/lng.

10. **Permissions / role checks** — REST `TrackingSessionView` re-checks party access; create
    is admin/owner/driver only; the socket enforces the same membership before `accept()`.

11. **Notifications triggered** — none directly (trip-status notifications come from the drivers
    app). `GeofenceAlert.is_notified` is a placeholder.

12. **Events** — WebSocket messages `location_update`, `initial_position`, `status_update`,
    `pong`, plus client `ping`/`location_update`. No email/SMS/push here.

13. **Payment flow** — N/A.

14. **Responsible files** — `apps/tracking/consumers.py`, `routing.py`, `views.py`, `models.py`,
    `urls.py`; `apps/core/ws_auth.py`; `config/asgi.py`; frontend `TrackingPage.jsx`, `LiveMap.jsx`.

15. **Cross-module interactions** — keyed on a [booking](bookings.md); broadcaster is the
    assigned [driver](drivers-and-trips.md); the map uses `VITE_GOOGLE_MAPS_API_KEY` (Google
    Maps integration) with a graceful placeholder when absent.

16. **Edge cases handled** — fail-closed auth; reconnect after 5s on the client; bounded client
    history (last 50 points); `initial_position` replay on connect; non-driver frames ignored;
    DB connection refreshed in the auth thread (`close_old_connections`).

17. **Missing validations / possible bugs**
    - Because **no `TrackingSession` is auto-created on assignment** and **no `Trip` exists**,
      tracking only works if someone explicitly calls `/start/`. The driver broadcaster also
      depends on a flow that currently can't reach `in_transit`.
    - `total_distance_km` / `route_polyline` are never computed/updated.
    - **Geofencing is modeled but inert** — nothing evaluates enter/exit or raises
      `GeofenceAlert`.
    - No rate-limiting/validation on incoming GPS frames (lat/lng bounds, frequency).
    - Map needs a Map ID for `AdvancedMarker`; without `VITE_GOOGLE_MAPS_MAP_ID` it uses a
      default styling id.

18. **Suggested improvements** — auto-create session + trip on assignment; compute cumulative
    distance and encoded polyline server-side; implement geofence evaluation → notifications;
    validate/throttle GPS frames; persist driver position to `Driver.current_*`; broadcast
    `status_update` on trip transitions.
