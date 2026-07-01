from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.conf import settings

from .models import TrackingSession, TrackingPoint
from apps.core.mixins import SuccessResponseMixin
from apps.bookings.models import Booking


class TrackingSessionView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        try:
            booking = Booking.objects.get(pk=booking_id)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        # Access control
        user = request.user
        can_access = (
            user.is_admin_user or
            booking.customer == user or
            booking.vehicle.owner == user or
            (booking.driver and booking.driver.user == user)
        )
        if not can_access:
            return Response(
                {'success': False, 'error': {'message': 'Access denied.'}},
                status=status.HTTP_403_FORBIDDEN
            )
        try:
            session = TrackingSession.objects.get(booking=booking)
        except TrackingSession.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'No tracking session found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        last_points = TrackingPoint.objects.filter(session=session).order_by('-timestamp')[:50]
        route = [
            {'lat': float(p.latitude), 'lng': float(p.longitude), 'timestamp': p.timestamp.isoformat()}
            for p in reversed(list(last_points))
        ]
        return self.success_response({
            'session_id': str(session.id),
            'is_active': session.is_active,
            'last_position': {
                'latitude': float(session.last_latitude) if session.last_latitude else None,
                'longitude': float(session.last_longitude) if session.last_longitude else None,
                'speed': float(session.last_speed_kmph) if session.last_speed_kmph else 0,
                'updated_at': session.last_updated.isoformat() if session.last_updated else None,
            },
            'total_distance_km': float(session.total_distance_km),
            'route': route,
            'maps_api_key': settings.GOOGLE_MAPS_API_KEY,
        })


class CreateTrackingSessionView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id):
        try:
            booking = Booking.objects.get(pk=booking_id)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Check if user has permission
        user = request.user
        can_create = (
            user.is_admin_user or
            booking.vehicle.owner == user or
            (booking.driver and booking.driver.user == user)
        )
        if not can_create:
            return Response(
                {'success': False, 'error': {'message': 'Access denied.'}},
                status=status.HTTP_403_FORBIDDEN
            )
        
        # Get or create tracking session
        session, created = TrackingSession.objects.get_or_create(
            booking=booking,
            defaults={
                'vehicle': booking.vehicle,
                'driver': booking.driver,
                'is_active': True
            }
        )
        
        if not created:
            session.is_active = True
            session.save(update_fields=['is_active'])
        
        return self.success_response({
            'session_id': str(session.id),
            'is_active': True,
            'message': 'Tracking session started.'
        })


class ETAView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        try:
            booking = Booking.objects.select_related('driver').get(pk=booking_id)
            session = TrackingSession.objects.get(booking=booking, is_active=True)
        except (Booking.DoesNotExist, TrackingSession.DoesNotExist):
            return Response(
                {'success': False, 'error': {'message': 'Active tracking session not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if not session.last_latitude or not booking.drop_latitude:
            return self.success_response({'eta_minutes': None, 'message': 'Insufficient data for ETA.'})
        # Simple Haversine-based ETA approximation
        from haversine import haversine, Unit
        current = (float(session.last_latitude), float(session.last_longitude))
        destination = (float(booking.drop_latitude), float(booking.drop_longitude))
        dist_km = haversine(current, destination, unit=Unit.KILOMETERS)
        speed = float(session.last_speed_kmph or 40)
        if speed < 5:
            speed = 40
        eta_hours = dist_km / speed
        eta_minutes = round(eta_hours * 60)
        return self.success_response({
            'remaining_distance_km': round(dist_km, 2),
            'current_speed_kmph': speed,
            'eta_minutes': eta_minutes,
        })
