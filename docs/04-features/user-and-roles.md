# Feature: Users, Roles & Profiles

1. **Feature name** — Role management, role-based profiles, self profile management, admin
   user management, and fleet-owner verification.

2. **Purpose** — Model six user types on one `User` table and split type-specific data into
   per-role profile models; let admins moderate accounts and approve fleet owners.

3. **Who can access**
   - Self profile (`me/...`) — any authenticated user.
   - Admin user list/detail/toggle/approve — **Admin / Super Admin** only.

4. **End-to-end workflow**
   - On registration a profile is created for the role. The user reads/updates their profile
     via `me/customer-profile/` or `me/fleet-owner-profile/`.
   - Admin lists users (`/users/admin/`), opens a detail, can deactivate (`toggle-active`),
     and can approve/reject a fleet owner (`/users/admin/fleet-owner/<pk>/approve/`).

5. **Frontend pages** — `src/pages/admin/AdminUsers.jsx` (search, role filter, expandable
   rows, toggle active, approve fleet owner); profile editing in dashboard/settings areas.

6. **Backend APIs** — `/api/v1/users/...` (see [API reference](../03-api-reference.md#users--apiv1users)).

7. **DB models** — `User`; `CustomerProfile`, `FleetOwnerProfile`, `BusinessProfile`,
   `BusinessEmployee` (`apps/users/models.py`).

8. **Business logic** — six roles (`customer`, `fleet_owner`, `driver`, `business`, `admin`,
   `super_admin`). `AdminApproveFleetOwnerView` sets `FleetOwnerProfile.verification_status`
   and notifies the owner. `AdminToggleUserActiveView` flips `is_active`. Profile auto-creation
   is handled in `RegisterView` and `apps/users/signals.py` (`post_save` on `User`).

9. **Validation rules** — role must be a valid choice; profile serializers validate
   GST/PAN/Aadhaar/bank string formats where present; `BusinessEmployee` is unique per
   `(business, user)`.

10. **Permissions / role checks** — `apps/users/permissions.py`: `IsCustomer`, `IsFleetOwner`,
    `IsDriver`, `IsBusiness`, `IsAdminUser`, `IsOwnerOrAdmin` (object-level),
    `IsFleetOwnerOrAdmin`, `IsVerifiedFleetOwner` (role + `verification_status == approved`).

11. **Notifications triggered** — fleet-owner approval sends a notification
    (`notification_type='vehicle_approved'` is reused as the type — see bug below).

12. **Events** — in-app notification on approval; no email/SMS/push specific to this feature.

13. **Payment flow** — N/A (business `credit_limit` is modeled but not yet wired into payments).

14. **Responsible files** — `apps/users/views/user_views.py`, `apps/users/permissions.py`,
    `apps/users/serializers.py`, `apps/users/signals.py`, `apps/users/urls/users.py`;
    frontend `src/pages/admin/AdminUsers.jsx`, `src/constants/index.js` (role enum).

15. **Cross-module interactions** — `IsVerifiedFleetOwner` gates vehicle listing; `Driver` is a
    1:1 extension of `User`; `BusinessProfile` links to `Booking.business`.

16. **Edge cases handled** — admins can't be locked out of their own approval flow; profile
    `get_or_create` avoids duplicates; fleet-owner approve route keys on the **profile** integer
    pk (note the `<int:pk>` vs UUID user pk).

17. **Missing validations / possible bugs**
    - Fleet-owner approval reuses `notification_type='vehicle_approved'` for an account event —
      misleading type/label.
    - `IsVerifiedFleetOwner` exists but `OwnerVehicleCreateView` only uses `IsFleetOwner`, so an
      **unapproved** fleet owner can still create (pending) vehicles.
    - No audit trail for admin actions beyond `django-simple-history` (verify it's registered on
      these models).

18. **Suggested improvements** — dedicated `account_approved` notification type; enforce
    `IsVerifiedFleetOwner` on listing; expose business-employee management endpoints; add an
    explicit role-change/admin-action audit log surfaced in the admin UI.
