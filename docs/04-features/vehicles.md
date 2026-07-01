# Feature: Vehicle Management, Search & Approval

1. **Feature name** — Vehicle listings (CRUD), images & documents, availability blocking,
   categories, public search/filtering, price calculator, and admin approval.

2. **Purpose** — Let fleet owners list rentable commercial vehicles, let customers find them,
   and let admins gate quality via an approval step.

3. **Who can access** — Public: list/detail/featured/price-calculate. Fleet Owner: their own
   vehicles + images/docs/availability. Admin: list all, create, approve/reject.

4. **End-to-end workflow**
   1. Owner `POST /vehicles/my/create/` → vehicle saved with `status=pending_approval`,
      `is_verified=False`.
   2. Owner uploads images (`/images/`) and documents (`/documents/`).
   3. Admin reviews in `AdminVehicles` → `POST /vehicles/admin/<id>/approve/` `action=approve`
      → `status=available`, `is_verified=True`, `verified_at/by` set, owner notified.
   4. Vehicle now appears in public search and detail.
   5. Customers filter/search and open detail → price calculator → book.

5. **Frontend pages** — `src/pages/vehicles/VehicleSearchPage.jsx`,
   `VehicleDetailPage.jsx`; owner `src/pages/fleet_owner/MyVehicles.jsx`, `AddVehicle.jsx`;
   admin `AdminVehicles.jsx`, `AdminAddVehicle.jsx`, `AdminEditVehicle.jsx`. Categories rendered
   on `LandingPage.jsx`.

6. **Backend APIs** — `/api/v1/vehicles/...` (see [API reference](../03-api-reference.md#vehicles--apiv1vehicles)).

7. **DB models** — `Vehicle`, `VehicleImage`, `VehicleDocument`, `VehicleAvailability`,
   `VehicleFeature` (`apps/vehicles/models.py`).

8. **Business logic** (`apps/vehicles/views.py`)
   - **Search** (`PublicVehicleListView`): base queryset `status=available, is_verified=True`;
     if `pickup_date`+`return_date` given, excludes vehicles with overlapping active bookings
     and owner-blocked windows:
     ```python
     booked_ids = Vehicle.objects.filter(
         Q(bookings__pickup_date__lt=return_date) &
         Q(bookings__return_date__gt=pickup_date) &
         Q(bookings__status__in=['pending','approved','driver_assigned','in_progress']))
     qs = qs.exclude(id__in=booked_ids).exclude(id__in=blocked_ids)
     ```
     Default ordering `-is_featured, -rating, -total_bookings`.
   - **Price calculator** (`PriceCalculatorView`):
     ```python
     base = vehicle.get_effective_price(days)
     driver_cost = (driver_cost_per_day or 0)*days if with_driver else 0
     subtotal = base + driver_cost
     gst = subtotal*GST_RATE(0.18); platform_fee = subtotal*COMMISSION(0.10)
     total = subtotal + gst + platform_fee + security_deposit
     ```
   - **Delete** is soft: sets `status=inactive`, refused if active bookings exist.

9. **Validation rules** — `VehicleCreateUpdateSerializer` (year 1990–2030, required identity &
   pricing fields, category/fuel enums); `VehicleDocument` unique per type; only the first
   uploaded image can be primary.

10. **Permissions / role checks** — `AllowAny` (public), `IsFleetOwner` (+`IsOwnerOrAdmin`
    object-level for detail), `IsAdminUser` (admin endpoints). Image upload additionally checks
    `request.user == vehicle.owner or is_admin_user`.

11. **Notifications triggered** — `vehicle_approved` to the owner on approval. (Rejection sets
    `rejection_reason` but sends **no** notification — see bugs.)

12. **Events** — in-app notification on approval; uploads go to **Cloudinary**. No WS/email.

13. **Payment flow** — indirect: the price calculator output drives booking amounts and the
    Razorpay charge (see [payments](payments.md)).

14. **Responsible files** — `apps/vehicles/views.py`, `serializers.py`, `models.py`,
    `urls.py`, `signals.py`; frontend search/detail/owner/admin pages above; shared
    `vehicleForm`/category constants in `src/constants/index.js`.

15. **Cross-module interactions** — drives [bookings](bookings.md) (availability + pricing),
    feeds [reviews](reviews.md) (rating roll-up), [analytics](analytics-and-dashboards.md),
    and [ai-engine](ai-engine.md) (recommendations, dynamic pricing, maintenance).

16. **Edge cases handled** — overlapping-booking exclusion in search; can't delete with active
    bookings; single-primary-image guarantee; featured list capped at 12; owner-or-admin guard
    on image mutations.

17. **Missing validations / possible bugs**
    - **Approval without documents:** nothing requires images/documents before an admin can
      approve — a vehicle can go live with no proof docs.
    - **Rejection sends no notification**, so owners aren't told why (only `rejection_reason`
      stored).
    - `VehicleFilter.category` choices use a defensive `hasattr` fallback that can silently
      yield an empty choice list if the field shape changes.
    - Document expiry (`is_expired()`) and `next_service_date` aren't enforced anywhere.
    - Availability overlap query uses `<`/`>` (not `<=`) — touching-edge dates count as free.

18. **Suggested improvements** — require a minimum image/document set before "submit for
    approval"; notify owner on rejection; periodic job to flag expired documents
    (`document_expired` notification exists); geo search (PostGIS / radius) instead of
    `icontains` city match; cache featured/list responses.
