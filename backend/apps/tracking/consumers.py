import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone


class VehicleTrackingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.booking_id = self.scope['url_route']['kwargs']['booking_id']
        self.room_group_name = f'tracking_{self.booking_id}'

        user = self.scope.get('user')
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        has_access = await self.check_access(user)
        if not has_access:
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()
        await self.send_initial_position()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        event_type = data.get('type')

        if event_type == 'location_update':
            user = self.scope['user']
            if await self.is_driver(user):
                await self.save_location(data)
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {
                        'type': 'location_update',
                        'latitude': data['latitude'],
                        'longitude': data['longitude'],
                        'speed': data.get('speed'),
                        'heading': data.get('heading'),
                        'timestamp': timezone.now().isoformat(),
                        'driver_name': user.full_name,
                    }
                )

        elif event_type == 'ping':
            await self.send(text_data=json.dumps({'type': 'pong'}))

    async def location_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'location_update',
            'latitude': event['latitude'],
            'longitude': event['longitude'],
            'speed': event.get('speed'),
            'heading': event.get('heading'),
            'timestamp': event['timestamp'],
            'driver_name': event.get('driver_name'),
        }))

    async def booking_status_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'status_update',
            'status': event['status'],
            'message': event.get('message', ''),
            'timestamp': event['timestamp'],
        }))

    @database_sync_to_async
    def check_access(self, user):
        from apps.bookings.models import Booking
        try:
            booking = Booking.objects.select_related(
                'customer', 'vehicle__owner', 'driver__user'
            ).get(pk=self.booking_id)
            if user.is_admin_user:
                return True
            if booking.customer == user:
                return True
            if booking.vehicle.owner == user:
                return True
            if booking.driver and booking.driver.user == user:
                return True
            return False
        except Booking.DoesNotExist:
            return False

    @database_sync_to_async
    def is_driver(self, user):
        from apps.bookings.models import Booking
        try:
            booking = Booking.objects.get(pk=self.booking_id)
            return booking.driver and booking.driver.user == user
        except Booking.DoesNotExist:
            return False

    @database_sync_to_async
    def save_location(self, data):
        from apps.tracking.models import TrackingSession, TrackingPoint
        try:
            session = TrackingSession.objects.get(booking_id=self.booking_id, is_active=True)
            TrackingPoint.objects.create(
                session=session,
                latitude=data['latitude'],
                longitude=data['longitude'],
                speed_kmph=data.get('speed'),
                heading=data.get('heading'),
                timestamp=timezone.now(),
            )
            session.last_latitude = data['latitude']
            session.last_longitude = data['longitude']
            session.last_updated = timezone.now()
            session.last_speed_kmph = data.get('speed')
            session.save(update_fields=['last_latitude', 'last_longitude', 'last_updated', 'last_speed_kmph'])
        except TrackingSession.DoesNotExist:
            pass

    @database_sync_to_async
    def send_initial_position(self):
        pass

    async def send_initial_position(self):
        from channels.db import database_sync_to_async
        position = await self._get_last_position()
        if position:
            await self.send(text_data=json.dumps({
                'type': 'initial_position',
                **position
            }))

    @database_sync_to_async
    def _get_last_position(self):
        from apps.tracking.models import TrackingSession
        try:
            session = TrackingSession.objects.get(booking_id=self.booking_id)
            if session.last_latitude:
                return {
                    'latitude': float(session.last_latitude),
                    'longitude': float(session.last_longitude),
                    'speed': float(session.last_speed_kmph or 0),
                    'timestamp': session.last_updated.isoformat() if session.last_updated else None,
                }
        except TrackingSession.DoesNotExist:
            pass
        return None
