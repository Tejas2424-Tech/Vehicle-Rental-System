"""
JWT authentication middleware for Django Channels (WebSocket) connections.

Why this exists
---------------
The Fleetora SPA is stateless: it authenticates with SimpleJWT access tokens
held in ``localStorage`` and never establishes a Django session cookie. The
default Channels ``AuthMiddlewareStack`` can only authenticate from the session
cookie, so on a WebSocket handshake it always resolves ``scope['user']`` to
``AnonymousUser`` and our consumers reject the connection with close code 4001.

This middleware authenticates the WebSocket handshake using the *same* SimpleJWT
machinery as the REST API (``get_validated_token`` + ``get_user``), so signing
key, algorithm, token type, expiry, and the token blacklist are all honored
identically. It reads the access token from one of two transports that a browser
WebSocket *can* send (the ``Authorization`` header is not available to the
``WebSocket`` API):

  1. ``Sec-WebSocket-Protocol`` subprotocol header  (preferred)
  2. ``?token=<jwt>`` query-string parameter        (fallback)

Security posture
----------------
* Fail closed: any missing/invalid/expired/blacklisted/tampered token leaves
  ``scope['user']`` as ``AnonymousUser``. Authorization (can this user see *this*
  booking) stays in the consumers and is intentionally left unchanged.
* Only access tokens are accepted -- ``get_validated_token`` enforces the token
  type, so a refresh token cannot open a socket.
* This middleware performs authentication only. Keep
  ``AllowedHostsOriginValidator`` wrapping it (done in ``config/asgi.py``) to
  guard against cross-site WebSocket hijacking.
"""

from urllib.parse import parse_qs

from channels.db import database_sync_to_async


# Scheme/marker labels a client might send *alongside* the token in the
# Sec-WebSocket-Protocol list (e.g. ``["bearer", "<jwt>"]``). These are not the
# token itself and are skipped when locating the token value.
_SUBPROTOCOL_SCHEME_MARKERS = {"bearer", "jwt", "access_token", "authorization"}


class JWTAuthMiddleware:
    """Populate ``scope['user']`` from a SimpleJWT access token on a WebSocket."""

    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        # Import lazily: this module is imported from ``config/asgi.py`` before
        # the Django app registry is fully ready, and these imports touch
        # settings/models.
        from django.contrib.auth.models import AnonymousUser

        # Copy the scope so we never mutate state shared across connections.
        scope = dict(scope)

        token = self._get_token(scope)
        # Default to anonymous; only a fully validated token overrides this.
        scope["user"] = AnonymousUser()

        if token:
            user = await self._get_user_from_token(token)
            if user is not None:
                scope["user"] = user

        return await self.inner(scope, receive, send)

    def _get_token(self, scope):
        """Extract a raw JWT string from the handshake, or ``None``.

        Order of preference:
          1. ``Sec-WebSocket-Protocol`` -- Channels parses this header into
             ``scope['subprotocols']``. By convention the client sends the token
             as a subprotocol value, optionally preceded by a scheme marker,
             e.g. ``new WebSocket(url, ["bearer", token])`` or
             ``new WebSocket(url, [token])``.
          2. ``?token=<jwt>`` query-string parameter.
        """
        # 1) Preferred: Sec-WebSocket-Protocol subprotocols.
        for proto in scope.get("subprotocols", []) or []:
            candidate = proto.strip()
            if candidate and candidate.lower() not in _SUBPROTOCOL_SCHEME_MARKERS:
                return candidate

        # 2) Fallback: query string.
        query_string = scope.get("query_string", b"")
        if query_string:
            params = parse_qs(query_string.decode("utf-8", errors="ignore"))
            token_values = params.get("token")
            if token_values:
                return token_values[0]

        return None

    @database_sync_to_async
    def _get_user_from_token(self, raw_token):
        """Validate the token with SimpleJWT and return the user, or ``None``.

        Uses the exact same code path as REST authentication so that algorithm,
        signing key, token type, expiry, and blacklist behavior are consistent.
        Any failure returns ``None`` so the caller falls back to ``AnonymousUser``
        (fail closed).
        """
        from rest_framework_simplejwt.authentication import JWTAuthentication
        from rest_framework_simplejwt.exceptions import (
            AuthenticationFailed,
            InvalidToken,
            TokenError,
        )
        from django.db import close_old_connections

        # Avoid using a stale/closed DB connection from a previous request when
        # this runs on a long-lived worker thread.
        close_old_connections()

        backend = JWTAuthentication()
        try:
            validated_token = backend.get_validated_token(raw_token)
            return backend.get_user(validated_token)
        except (InvalidToken, TokenError, AuthenticationFailed):
            return None


def JWTAuthMiddlewareStack(inner):
    """Convenience wrapper mirroring Channels' ``AuthMiddlewareStack`` naming."""
    return JWTAuthMiddleware(inner)
