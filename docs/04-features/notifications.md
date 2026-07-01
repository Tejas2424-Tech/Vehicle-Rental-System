# Feature: Notifications (In-app, WebSocket, Push, Email)

1. **Feature name** — Multi-channel notifications: persisted in-app records, real-time
   WebSocket push, Firebase Cloud Messaging (FCM) mobile push, and transactional email.

2. **Purpose** — Keep users informed of events (bookings, payments, driver assignment, trip
   updates, approvals, refunds) across whatever channel is available.

3. **Who can access** — Any authenticated user sees their own notifications. Sending is
   system-side (triggered by views/tasks). Templates are admin-managed data.

4. **End-to-end workflow**
   - A view calls `send_notification.delay(user_id, type, title, message, data, booking_id)`.
   - The task writes a `Notification` row, pushes to the user's WS group, and (if `fcm_token`
     set) queues `send_fcm_push`.
   - The SPA shows a bell with unread count (`notificationAPI.list({is_read:false})`, 30s
     refetch) and can mark read.

5. **Frontend pages** — bell + dropdown in `src/layouts/DashboardLayout.jsx`; `notificationAPI`
   in `src/services/api.js`; optional notifications WebSocket (`ws/notifications/`).

6. **Backend APIs / sockets** — `/api/v1/notifications/...` and socket `ws/notifications/`
   (see [API reference](../03-api-reference.md#notifications--apiv1notifications)).

7. **DB models** — `Notification`, `NotificationTemplate` (`apps/notifications/models.py`).

8. **Business logic** (`apps/notifications/tasks.py`, `consumers.py`)
   - `send_notification` is the fan-out point (DB → WS group_send `notification_message` → FCM).
   - `NotificationConsumer` sends `unread_count` on connect, relays `notification` events,
     handles `mark_read`.
   - `send_fcm_push` lazily initializes Firebase Admin from `firebase-credentials.json`.
   - `send_booking_reminders` (Celery beat, every 2h) notifies customers of bookings starting
     within 24h.

9. **Validation rules** — `notification_type` constrained to the `NotificationType` choices;
   tasks retry up to 3× on failure.

10. **Permissions / role checks** — list/mark scoped to `user=request.user`; WS group is
    per-user (`notifications_<user_id>`), so users only receive their own.

11. **Notifications triggered (who fires what)**
    | Type | Fired by | To |
    |------|----------|----|
    | `booking_pending` | `CreateBookingView` | owner |
    | `booking_approved` | `OwnerApproveBookingView` | customer |
    | `driver_assigned` | `OwnerAssignDriverView` | customer + driver |
    | `payment_success` | `VerifyPaymentView` | customer |
    | `booking_cancelled` | `CancelBookingView` | owner |
    | `vehicle_approved` | `AdminVehicleApproveView` / fleet-owner approve | owner |
    | `trip_started` / `general` | `DriverUpdateTripStatusView` | customer |
    | `refund_completed` | `process_refund` | customer |
    | `general` | driver approval | driver |

12. **Events** — in-app + WebSocket + FCM (push) from `send_notification`; email is separate
    (`send_verification_email`, `send_password_reset_email`). No SMS.

13. **Payment flow** — N/A (notifies about payments/refunds but doesn't move money).

14. **Responsible files** — `apps/notifications/tasks.py`, `consumers.py`, `routing.py`,
    `models.py`, `views.py`, `urls.py`; `config/celery.py` (reminder schedule); frontend
    `DashboardLayout.jsx`.

15. **Cross-module interactions** — invoked by bookings, payments, vehicles, drivers, users;
    rides the same Channels/Redis layer as [tracking](tracking-and-websockets.md).

16. **Edge cases handled** — task retries; WS push is best-effort (DB record always written);
    FCM only attempted when a token exists; unread count recomputed on connect.

17. **Missing validations / possible bugs**
    - `NotificationTemplate` exists but `send_notification` takes literal `title`/`message`
      strings — **templates are unused**, so content isn't centralized/localized.
    - The SPA primarily **polls** (`list` every 30s); the notifications WebSocket isn't the
      primary path in `DashboardLayout`, so "real-time" is effectively near-real-time.
    - `is_sent_push`/`is_sent_email` flags aren't updated after sending.
    - No de-duplication or batching (e.g. duplicate `driver_assigned`).

18. **Suggested improvements** — render from `NotificationTemplate` (with i18n + email bodies);
    set the delivery flags; adopt the WS path in the SPA and drop polling; add user notification
    preferences/quiet hours; mark `document_expired`/`maintenance_due` triggers (types exist but
    aren't fired).
