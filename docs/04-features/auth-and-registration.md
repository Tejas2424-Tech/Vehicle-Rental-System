# Feature: Authentication & Registration

1. **Feature name** — Authentication & Registration (register, login, JWT refresh, logout,
   Google OAuth, email verification, password reset, change password).

2. **Purpose** — Establish identity for a stateless SPA. Issues SimpleJWT access/refresh
   tokens (no session cookie) and gates the rest of the platform.

3. **Who can access** — Registration/login/Google/refresh/verify/forgot/reset are **Public**.
   Logout and change-password require an authenticated user (any role).

4. **End-to-end workflow**
   - **Register:** `RegisterSerializer` validates → `User` created (password hashed) → role
     profile created → 24h `EmailVerificationToken` created → `send_verification_email.delay()`
     → returns `{user, tokens}` so the user is logged in immediately (email still unverified).
   - **Login:** `LoginSerializer` validates credentials → `get_tokens_for_user()` mints
     refresh (with `role`, `email` claims) + access → `{user, tokens}`.
   - **Refresh:** SPA hits `/auth/token/refresh/` on 401; receives a new access (+ rotated
     refresh).
   - **Verify email / reset password:** token-based, single-use, time-limited.

5. **Frontend pages** — `src/pages/auth/LoginPage.jsx`, `RegisterPage.jsx`,
   `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx`; `src/context/AuthContext.jsx`;
   request/refresh interceptors in `src/services/api.js`.

6. **Backend APIs** — all under `/api/v1/auth/` (see [API reference](../03-api-reference.md#auth--apiv1auth)).

7. **DB models** — `User`, `EmailVerificationToken`, `PasswordResetToken`, plus role profiles
   (`CustomerProfile`/`FleetOwnerProfile`/`BusinessProfile`), and SimpleJWT's
   `OutstandingToken`/`BlacklistedToken`.

8. **Business logic** (`apps/users/views/auth_views.py`)
   ```python
   def get_tokens_for_user(user):
       refresh = RefreshToken.for_user(user)
       refresh['role'] = user.role      # custom claims
       refresh['email'] = user.email
       return {'refresh': str(refresh), 'access': str(refresh.access_token)}
   ```
   `RegisterView` creates the matching profile by role; `GoogleAuthView` verifies the Google
   `id_token`, links by `google_id` then by `email`, else creates a verified user.
   `ForgotPasswordView` always returns the same message (no account enumeration).

9. **Validation rules** — serializers enforce email format/uniqueness, password confirmation,
   role choice; tokens validated via `is_valid()` (unused + unexpired); `ChangePasswordView`
   checks the old password before setting the new one.

10. **Permissions / role checks** — `AllowAny` on public endpoints; `IsAuthenticated` on
    logout/change-password. Role is **carried in the JWT** and read by downstream permissions.

11. **Notifications triggered** — none in-app; emails only.

12. **Email/SMS/Push/WebSocket events** — `send_verification_email` (link
    `{FRONTEND_URL}/verify-email?token=...`) and `send_password_reset_email`
    (`/reset-password?token=...`), both Celery tasks via SMTP. No SMS/push here.

13. **Payment flow** — N/A.

14. **Responsible files** — `apps/users/views/auth_views.py`, `apps/users/serializers.py`,
    `apps/users/models.py` (`UserManager`), `apps/users/urls/auth.py`,
    `apps/notifications/tasks.py` (email tasks), `config/settings/base.py` (`SIMPLE_JWT`).

15. **Cross-module interactions** — every protected endpoint depends on the JWT this feature
    issues; WebSocket auth (`apps/core/ws_auth.py`) validates the **same** access token; role
    profiles tie into [user-and-roles](user-and-roles.md).

16. **Edge cases handled** — duplicate Google login linked by email; refresh rotation +
    blacklist (a logged-out refresh can't be reused); forgot-password silent on unknown email;
    expired/used tokens rejected.

17. **Missing validations / possible bugs**
    - Email verification is **not enforced** anywhere — unverified users get full tokens and
      access. `is_verified` is informational only.
    - `TokenRefreshCustomView` issues tokens directly from `RefreshToken(refresh)` without
      calling `.verify()`; with rotation/blacklist enabled, blacklisted refreshes should be
      rejected — confirm blacklist is honored on this custom path (the standard
      `TokenRefreshView` does this via its serializer).
    - No password-strength/rate-limiting on login or forgot-password (brute-force/abuse risk).
    - Tokens live in `localStorage` (XSS-exposed) — a known SPA trade-off.

18. **Suggested improvements** — gate sensitive actions behind `is_verified`; switch the
    refresh endpoint to the stock `TokenRefreshView`/serializer so blacklist is enforced; add
    throttling (DRF `AnonRateThrottle`) on auth endpoints; consider httpOnly cookie storage or
    short access + refresh-on-focus; add 2FA for admins.
