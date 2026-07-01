from django.db import transaction
from django.db.models import Q, Sum, Count
from django.utils import timezone
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend

from .models import Booking, BookingTimeline, BookingStatus
from .serializers import (
    BookingCreateSerializer, BookingListSerializer, BookingDetailSerializer,
    BookingCancelSerializer, AdminBookingSerializer
)
from apps.users.permissions import IsCustomer, IsAdminUser, IsFleetOwner, IsDriver
from apps.core.mixins import SuccessResponseMixin
from apps.notifications.tasks import send_notification


def create_timeline_entry(booking, status_val, message, user=None, metadata=None):
    BookingTimeline.objects.create(
        booking=booking,
        status=status_val,
        message=message,
        created_by=user,
        metadata=metadata or {}
    )


class CreateBookingView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        booking = serializer.save()
        create_timeline_entry(
            booking, BookingStatus.PENDING,
            'Booking request submitted.',
            request.user
        )
        # Notify fleet owner
        send_notification.delay(
            user_id=str(booking.vehicle.owner_id),
            notification_type='booking_pending',
            title='New Booking Request',
            message=f'New booking request #{booking.booking_number} received.',
            data={'booking_id': str(booking.id)},
            booking_id=str(booking.id),
        )
        return self.created_response(
            BookingDetailSerializer(booking, context={'request': request}).data,
            f'Booking created. Booking number: {booking.booking_number}'
        )


class CustomerBookingListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = BookingListSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'payment_status']
    ordering = ['-created_at']

    def get_queryset(self):
        return Booking.objects.filter(
            customer=self.request.user
        ).select_related('vehicle', 'driver__user').prefetch_related('vehicle__images')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class CustomerBookingDetailView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            booking = Booking.objects.select_related(
                'vehicle', 'driver__user', 'customer'
            ).prefetch_related('timeline', 'vehicle__images').get(
                pk=pk, customer=request.user
            )
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        return self.success_response(BookingDetailSerializer(booking, context={'request': request}).data)


class CancelBookingView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            booking = Booking.objects.get(pk=pk)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if booking.customer != request.user and not request.user.is_admin_user:
            return Response(
                {'success': False, 'error': {'message': 'Permission denied.'}},
                status=status.HTTP_403_FORBIDDEN
            )
        if not booking.can_cancel():
            return Response(
                {'success': False, 'error': {'message': f'Cannot cancel a {booking.status} booking.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        serializer = BookingCancelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data.get('reason', '')
        booking.status = BookingStatus.CANCELLED
        booking.cancellation_reason = reason
        booking.cancelled_by = request.user
        booking.cancelled_at = timezone.now()
        booking.save(update_fields=['status', 'cancellation_reason', 'cancelled_by', 'cancelled_at'])
        timeline_message = f'Cancelled by {request.user.full_name}'
        if reason:
            timeline_message += f': {reason}'
        create_timeline_entry(
            booking, BookingStatus.CANCELLED,
            timeline_message,
            request.user
        )
        # Initiate refund if payment was made
        if booking.payment_status == 'paid':
            from apps.payments.tasks import initiate_refund
            initiate_refund.delay(str(booking.id))
        send_notification.delay(
            user_id=str(booking.vehicle.owner_id),
            notification_type='booking_cancelled',
            title='Booking Cancelled',
            message=f'Booking #{booking.booking_number} has been cancelled.',
            data={'booking_id': str(booking.id)},
        )
        return self.success_response(message='Booking cancelled successfully.')


class OwnerBookingListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = BookingListSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'payment_status']
    ordering = ['-created_at']

    def get_queryset(self):
        return Booking.objects.filter(
            vehicle__owner=self.request.user
        ).select_related('vehicle', 'customer', 'driver__user').prefetch_related('vehicle__images')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class OwnerApproveBookingView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request, pk):
        try:
            booking = Booking.objects.get(pk=pk, vehicle__owner=request.user)
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if booking.status != BookingStatus.PENDING:
            return Response(
                {'success': False, 'error': {'message': 'Booking is not pending.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        action = request.data.get('action')
        if action == 'approve':
            booking.status = BookingStatus.APPROVED
            booking.save(update_fields=['status'])
            create_timeline_entry(
                booking, BookingStatus.APPROVED,
                'Booking approved by fleet owner.',
                request.user
            )
            send_notification.delay(
                user_id=str(booking.customer_id),
                notification_type='booking_approved',
                title='Booking Approved!',
                message=f'Your booking #{booking.booking_number} has been approved.',
                data={'booking_id': str(booking.id)},
                booking_id=str(booking.id),
            )
            return self.success_response(message='Booking approved.')
        elif action == 'reject':
            reason = request.data.get('reason', '')
            booking.status = BookingStatus.REJECTED
            booking.cancellation_reason = reason
            booking.save(update_fields=['status', 'cancellation_reason'])
            create_timeline_entry(
                booking, BookingStatus.REJECTED,
                f'Booking rejected: {reason}',
                request.user
            )
            return self.success_response(message='Booking rejected.')
        return Response(
            {'success': False, 'error': {'message': 'Invalid action.'}},
            status=status.HTTP_400_BAD_REQUEST
        )


class OwnerAssignDriverView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request, pk):
        from apps.drivers.models import Driver, Trip, TripStatus
        try:
            booking = Booking.objects.get(pk=pk, vehicle__owner=request.user)
            driver = Driver.objects.get(pk=request.data.get('driver_id'), verification_status='approved')
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver not found or not verified.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        with transaction.atomic():
            booking.driver = driver
            booking.status = BookingStatus.DRIVER_ASSIGNED
            booking.save(update_fields=['driver', 'status'])
            # Create (or, on reassignment, update) the driver's Trip — without this
            # the driver never sees the ride: their Rides page and dashboard read Trip.
            Trip.objects.update_or_create(
                booking=booking,
                defaults={
                    'driver': driver,
                    'vehicle': booking.vehicle,
                    'status': TripStatus.ASSIGNED,
                    'driver_earnings': booking.driver_amount or 0,
                },
            )
        create_timeline_entry(
            booking, BookingStatus.DRIVER_ASSIGNED,
            f'Driver {driver.user.full_name} assigned.',
            request.user
        )
        send_notification.delay(
            user_id=str(booking.customer_id),
            notification_type='driver_assigned',
            title='Driver Assigned',
            message=f'Driver {driver.user.full_name} has been assigned to your booking #{booking.booking_number}.',
            data={'booking_id': str(booking.id)},
            booking_id=str(booking.id),
        )
        send_notification.delay(
            user_id=str(driver.user_id),
            notification_type='driver_assigned',
            title='New Trip Assigned',
            message=f'You have been assigned to booking #{booking.booking_number}.',
            data={'booking_id': str(booking.id)},
        )
        return self.success_response(message='Driver assigned successfully.')


class AdminBookingListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = AdminBookingSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'payment_status']
    search_fields = ['booking_number', 'customer__email', 'vehicle__registration_number']
    ordering = ['-created_at']

    def get_queryset(self):
        return Booking.objects.all().select_related(
            'vehicle', 'customer', 'driver__user'
        ).prefetch_related('timeline', 'vehicle__images')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class CustomerDashboardView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = Booking.objects.filter(customer=request.user)
        data = {
            'active_rentals': bookings.filter(status=BookingStatus.IN_PROGRESS).count(),
            'upcoming_rentals': bookings.filter(
                status__in=[BookingStatus.APPROVED, BookingStatus.DRIVER_ASSIGNED]
            ).count(),
            'completed_rentals': bookings.filter(status=BookingStatus.COMPLETED).count(),
            'total_spending': float(
                bookings.filter(payment_status='paid').aggregate(
                    total=Sum('total_amount')
                )['total'] or 0
            ),
            'recent_bookings': BookingListSerializer(
                bookings.order_by('-created_at')[:5], many=True,
                context={'request': request}
            ).data,
        }
        return self.success_response(data)


class FleetOwnerDashboardView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request):
        from apps.vehicles.models import Vehicle, VehicleStatus
        vehicles = Vehicle.objects.filter(owner=request.user)
        bookings = Booking.objects.filter(vehicle__owner=request.user)
        data = {
            'total_revenue': float(
                bookings.filter(payment_status='paid').aggregate(
                    total=Sum('owner_payout')
                )['total'] or 0
            ),
            'active_vehicles': vehicles.filter(status=VehicleStatus.AVAILABLE).count(),
            'total_vehicles': vehicles.count(),
            'active_rentals': bookings.filter(status=BookingStatus.IN_PROGRESS).count(),
            'pending_approvals': bookings.filter(status=BookingStatus.PENDING).count(),
            'utilization_rate': round(
                bookings.filter(status=BookingStatus.COMPLETED).aggregate(
                    total=Sum('total_days')
                )['total'] or 0, 1
            ),
            'recent_bookings': BookingListSerializer(
                bookings.order_by('-created_at')[:5], many=True,
                context={'request': request}
            ).data,
        }
        # Bookings the owner has approved but not yet given a driver — shown as an
        # actionable "awaiting driver" card on the dashboard.
        awaiting = bookings.filter(
            driver__isnull=True,
            status__in=[
                BookingStatus.APPROVED, BookingStatus.CONFIRMED, BookingStatus.PAYMENT_PENDING,
            ],
        ).order_by('-created_at')
        data['awaiting_driver_count'] = awaiting.count()
        data['awaiting_driver'] = BookingListSerializer(
            awaiting[:10], many=True, context={'request': request}
        ).data
        return self.success_response(data)
