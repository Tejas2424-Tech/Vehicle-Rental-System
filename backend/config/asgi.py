import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')

django_asgi_app = get_asgi_application()

# Imported after get_asgi_application() so the app registry is ready.
from apps.core.ws_auth import JWTAuthMiddlewareStack
from apps.tracking.routing import websocket_urlpatterns as tracking_ws
from apps.notifications.routing import websocket_urlpatterns as notification_ws

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    # Authenticate WebSockets from the SimpleJWT access token (the SPA has no
    # session cookie). AllowedHostsOriginValidator stays on the outside to guard
    # against cross-site WebSocket hijacking.
    'websocket': AllowedHostsOriginValidator(
        JWTAuthMiddlewareStack(
            URLRouter(
                tracking_ws + notification_ws
            )
        )
    ),
})
