# Feature: Reviews & Ratings

1. **Feature name** — Reviews and ratings for vehicles (and, by model, drivers/owners), with
   verified-booking gating and rating roll-up.

2. **Purpose** — Let customers rate completed rentals, build trust, and feed vehicle ratings
   used in search ordering.

3. **Who can access** — Public can read published reviews. Authenticated customers who
   **completed** the booking can create a review.

4. **End-to-end workflow**
   1. After a booking reaches `completed`, the customer `POST /reviews/create/` with
      `booking_id` + ratings/comment.
   2. `CreateReviewView` validates the booking is the user's and `completed`, saves the review,
      then recomputes the vehicle's average rating and `total_reviews`.
   3. Reviews appear on the public vehicle page (`/reviews/vehicle/<id>/`).

5. **Frontend pages** — reviews section in `src/pages/vehicles/VehicleDetailPage.jsx`;
   `reviewAPI` in `src/services/api.js`.

6. **Backend APIs** — `/api/v1/reviews/...` (see [API reference](../03-api-reference.md#reviews--apiv1reviews)).

7. **DB models** — `Review` (`apps/reviews/models.py`).

8. **Business logic** (`apps/reviews/views.py`)
   ```python
   booking = Booking.objects.get(pk=booking_id, customer=request.user,
                                 status=BookingStatus.COMPLETED)   # gate
   ...
   def _update_vehicle_rating(self, vehicle):
       avg = Review.objects.filter(vehicle=vehicle, is_published=True)\
                           .aggregate(avg=Avg('overall_rating'))['avg']
       vehicle.rating = round(avg, 2); vehicle.total_reviews = count; vehicle.save(...)
   ```

9. **Validation rules** — `overall_rating` 1–5 (sub-ratings optional 1–5); `unique_together
   (booking, reviewer, review_type)` prevents duplicate reviews; booking must be completed +
   owned.

10. **Permissions / role checks** — list `AllowAny`; create `IsAuthenticated` (+ implicit
    customer ownership via the booking query).

11. **Notifications triggered** — none.

12. **Events** — none (no email/push/WS).

13. **Payment flow** — N/A.

14. **Responsible files** — `apps/reviews/views.py`, `models.py`, `serializers.py`, `urls.py`;
    frontend vehicle detail page.

15. **Cross-module interactions** — reads [bookings](bookings.md) (completion gate), writes
    [vehicles](vehicles.md) rating used by search ordering; `review_type` can target driver/owner
    and feed their ratings.

16. **Edge cases handled** — only verified (completed) bookings can review; duplicate reviews
    blocked; published-only in public list; rating rounded.

17. **Missing validations / possible bugs**
    - **Driver/owner ratings aren't rolled up** — only vehicle rating is recomputed; `Driver.rating`
      and `FleetOwnerProfile.rating` stay at their defaults.
    - `is_verified_booking` defaults `True` but isn't independently validated.
    - No edit/delete or moderation flow; `helpful_count` and `owner_response` have no endpoints.
    - No review reminder after completion.

18. **Suggested improvements** — recompute driver/owner ratings on save; add owner-response and
    helpful-vote endpoints; add moderation (unpublish abusive reviews); prompt the customer to
    review after completion via a notification.
