from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import generics, status, filters
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db import transaction
from django.utils import timezone
from apps.core.mixins import SuccessResponseMixin
from django.db.models import Q
from apps.users.permissions import IsDriver, IsAdminUser, IsFleetOwner
from .models import (
    Driver, DriverDocument, DriverDocumentType, DriverVerificationStatus,
    REQUIRED_DRIVER_DOCUMENTS, Trip, TripStatus,
)
from .serializers import (
    DriverSerializer, DriverPublicSerializer, DriverDocumentSerializer, TripSerializer,
)


class DriverProfileView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        driver, created = Driver.get_or_create_for_user(request.user)
        return self.success_response(DriverSerializer(driver, context={'request': request}).data)

    def patch(self, request):
        try:
            driver = Driver.objects.get(user=request.user)
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver profile not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = DriverSerializer(driver, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(serializer.data, 'Profile updated.')


class DriverDocumentUploadView(SuccessResponseMixin, APIView):
    """Upload or replace one of the driver's verification documents.

    Mirrors apps.vehicles.views.VehicleDocumentUploadView. One row per
    (driver, document_type); replacing a file resets that document to
    `pending` and clears any previous rejection reason.
    """
    permission_classes = [IsAuthenticated, IsDriver]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        driver, _ = Driver.get_or_create_for_user(request.user)
        if driver.verification_status == DriverVerificationStatus.APPROVED:
            return Response(
                {'success': False, 'error': {'message': 'Your verification is already approved; documents cannot be changed.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        document_type = request.data.get('document_type')
        document_file = request.FILES.get('document_file')
        valid_types = [c.value for c in DriverDocumentType]
        if document_type not in valid_types:
            return Response(
                {'success': False, 'error': {'message': 'Invalid or missing document_type.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not document_file:
            return Response(
                {'success': False, 'error': {'message': 'document_file is required.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        doc, created = DriverDocument.objects.update_or_create(
            driver=driver,
            document_type=document_type,
            defaults={
                'document_file': document_file,
                # Replacing a document always returns it to pending review.
                'status': DriverDocument.Status.PENDING,
                'rejection_reason': None,
                'verified_at': None,
                'verified_by': None,
            }
        )
        return self.created_response(
            DriverDocumentSerializer(doc, context={'request': request}).data,
            'Document uploaded.' if created else 'Document replaced.'
        )

    def delete(self, request, pk):
        try:
            doc = DriverDocument.objects.get(pk=pk, driver__user=request.user)
        except DriverDocument.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Document not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if doc.driver.verification_status == DriverVerificationStatus.APPROVED:
            return Response(
                {'success': False, 'error': {'message': 'Approved verification documents cannot be deleted.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        doc.delete()
        return self.deleted_response('Document deleted.')


class DriverSubmitVerificationView(SuccessResponseMixin, APIView):
    """Driver submits their documents for review (pending/rejected -> under_review)."""
    permission_classes = [IsAuthenticated, IsDriver]

    def post(self, request):
        try:
            driver = Driver.objects.get(user=request.user)
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver profile not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )

        if driver.verification_status not in (
            DriverVerificationStatus.PENDING, DriverVerificationStatus.REJECTED
        ):
            return Response(
                {'success': False, 'error': {'message': f'Cannot submit while status is {driver.verification_status}.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        missing = driver.missing_documents
        if missing:
            return Response(
                {'success': False, 'error': {
                    'message': 'All required documents must be uploaded before submitting.',
                    'details': {'missing_documents': missing},
                }},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            driver.verification_status = DriverVerificationStatus.UNDER_REVIEW
            driver.rejection_reason = None
            driver.save(update_fields=['verification_status', 'rejection_reason'])

        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(driver.user_id),
            notification_type='general',
            title='Verification Submitted',
            message='Your documents have been submitted for verification. We will review them shortly.',
        )
        return self.success_response(
            DriverSerializer(driver, context={'request': request}).data, 'Submitted for verification.'
        )


class DriverDashboardView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsDriver]

    def get(self, request):
        try:
            driver = Driver.objects.get(user=request.user)
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver profile not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        trips = Trip.objects.filter(driver=driver)
        data = {
            'driver_id': str(driver.id),
            'verification_status': driver.verification_status,
            'is_available': driver.is_available,
            'is_on_trip': driver.is_on_trip,
            'rating': float(driver.rating),
            'total_trips': driver.total_trips,
            'total_earnings': float(driver.total_earnings),
            'assigned_trips': trips.filter(status=TripStatus.ASSIGNED).count(),
            'completed_trips': trips.filter(status=TripStatus.COMPLETED).count(),
            'recent_trips': TripSerializer(
                trips.filter(
                    status__in=[TripStatus.ASSIGNED, TripStatus.ACCEPTED, TripStatus.IN_TRANSIT]
                ).order_by('-created_at')[:5],
                many=True,
            ).data,
        }
        return self.success_response(data)


class DriverTripListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsDriver]
    serializer_class = TripSerializer

    def get_queryset(self):
        driver = Driver.objects.filter(user=self.request.user).first()
        if not driver:
            return Trip.objects.none()
        return Trip.objects.filter(driver=driver).select_related(
            'booking__customer', 'vehicle'
        ).order_by('-created_at')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class DriverUpdateTripStatusView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsDriver]

    VALID_TRANSITIONS = {
        TripStatus.ASSIGNED: [TripStatus.ACCEPTED, TripStatus.CANCELLED],
        TripStatus.ACCEPTED: [TripStatus.STARTED],
        TripStatus.STARTED: [TripStatus.PICKUP_REACHED],
        TripStatus.PICKUP_REACHED: [TripStatus.IN_TRANSIT],
        TripStatus.IN_TRANSIT: [TripStatus.DELIVERED],
        TripStatus.DELIVERED: [TripStatus.COMPLETED],
    }

    def post(self, request, pk):
        driver = Driver.objects.filter(user=request.user).first()
        if not driver:
            return Response(
                {'success': False, 'error': {'message': 'Driver profile not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            trip = Trip.objects.get(pk=pk, driver=driver)
        except Trip.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Trip not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        new_status = request.data.get('status')
        valid = self.VALID_TRANSITIONS.get(trip.status, [])
        if new_status not in [s.value for s in valid]:
            return Response(
                {'success': False, 'error': {'message': f'Cannot transition from {trip.status} to {new_status}.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        trip.status = new_status
        now = timezone.now()
        if new_status == TripStatus.STARTED:
            trip.started_at = now
            driver.is_on_trip = True
            driver.save(update_fields=['is_on_trip'])
        elif new_status == TripStatus.PICKUP_REACHED:
            trip.pickup_reached_at = now
        elif new_status == TripStatus.IN_TRANSIT:
            trip.transit_started_at = now
        elif new_status == TripStatus.DELIVERED:
            trip.delivered_at = now
        elif new_status == TripStatus.COMPLETED:
            trip.completed_at = now
            driver.is_on_trip = False
            driver.total_trips += 1
            driver.save(update_fields=['is_on_trip', 'total_trips'])
            trip.booking.status = 'completed'
            trip.booking.actual_return_date = now
            trip.booking.save(update_fields=['status', 'actual_return_date'])
        trip.driver_notes = request.data.get('notes', trip.driver_notes)
        trip.save()

        # Notify customer
        from apps.notifications.tasks import send_notification
        from apps.bookings.models import BookingTimeline
        status_messages = {
            TripStatus.ACCEPTED: 'Your driver has accepted the trip.',
            TripStatus.STARTED: 'Your driver has started the journey.',
            TripStatus.PICKUP_REACHED: 'Your driver has reached the pickup location.',
            TripStatus.IN_TRANSIT: 'Your vehicle is now in transit.',
            TripStatus.DELIVERED: 'Your vehicle has been delivered.',
            TripStatus.COMPLETED: 'Trip completed successfully!',
        }
        msg = status_messages.get(new_status, f'Trip status updated to {new_status}.')
        send_notification.delay(
            user_id=str(trip.booking.customer_id),
            notification_type='trip_started' if new_status == TripStatus.STARTED else 'general',
            title='Trip Update',
            message=msg,
            data={'booking_id': str(trip.booking_id)},
            booking_id=str(trip.booking_id),
        )
        return self.success_response({'status': new_status}, msg)


class OwnerDriverListView(SuccessResponseMixin, generics.ListAPIView):
    """Approved drivers a fleet owner can assign to a booking.

    Shows the owner's own fleet drivers plus the marketplace pool of
    independent (unaffiliated) approved drivers. Only non-sensitive fields are
    returned (see DriverPublicSerializer). Pass ?available=true to hide drivers
    currently on a trip / marked unavailable.
    """
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = DriverPublicSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['user__first_name', 'user__last_name', 'city', 'license_number']
    ordering = ['-rating', '-total_trips']

    def get_queryset(self):
        qs = Driver.objects.filter(
            verification_status=DriverVerificationStatus.APPROVED
        ).filter(
            Q(fleet_owner=self.request.user) | Q(fleet_owner__isnull=True)
        ).select_related('user')
        if self.request.query_params.get('available') == 'true':
            qs = qs.filter(is_available=True, is_on_trip=False)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class AdminDriverListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = DriverSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['verification_status', 'is_available']
    search_fields = ['user__email', 'user__first_name', 'user__last_name', 'license_number']
    ordering = ['-created_at']
    queryset = Driver.objects.all().select_related('user').prefetch_related('documents')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class AdminDriverDetailView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request, pk):
        try:
            driver = Driver.objects.select_related('user').prefetch_related('documents').get(pk=pk)
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        return self.success_response(DriverSerializer(driver, context={'request': request}).data)


class AdminDriverApproveView(SuccessResponseMixin, APIView):
    """Admin/super-admin reviews a driver's verification.

    Supported `action` values:
      - 'review': apply per-document decisions via `documents=[{document_type,
        status, reason?}]`, then recompute the overall driver status.
      - 'approve': approve the whole driver (requires all required docs present);
        marks every document approved. (Backward-compatible.)
      - 'reject': reject the whole driver with an overall `reason`.
        (Backward-compatible.)

    Overall `verification_status` becomes 'approved' only when all required
    documents are individually approved; if any document is rejected it becomes
    'rejected' (the driver re-uploads only the rejected ones).
    """
    permission_classes = [IsAuthenticated, IsAdminUser]

    def _notify(self, driver, approved, rejected_details=None):
        from apps.notifications.tasks import send_notification
        if approved:
            send_notification.delay(
                user_id=str(driver.user_id),
                notification_type='driver_approved',
                title='Driver Verification Approved',
                message='Your driver verification has been approved! You can now accept trip assignments.',
            )
        else:
            reasons = '; '.join(
                f"{d['document_type']}: {d.get('reason') or 'rejected'}"
                for d in (rejected_details or [])
            )
            msg = 'Your driver verification was rejected. Please review the flagged documents and re-upload them.'
            if reasons:
                msg += f' ({reasons})'
            send_notification.delay(
                user_id=str(driver.user_id),
                notification_type='driver_rejected',
                title='Driver Verification Rejected',
                message=msg,
            )

    def _finalize_status(self, driver, request):
        """Recompute the overall driver status from its documents."""
        rejected = driver.documents.filter(status=DriverDocument.Status.REJECTED)
        if rejected.exists():
            driver.verification_status = DriverVerificationStatus.REJECTED
            driver.rejection_reason = '; '.join(
                f"{d.get_document_type_display()}: {d.rejection_reason or 'rejected'}"
                for d in rejected
            )
            driver.verified_by = request.user
            driver.save(update_fields=['verification_status', 'rejection_reason', 'verified_by'])
            self._notify(driver, approved=False, rejected_details=[
                {'document_type': d.document_type, 'reason': d.rejection_reason} for d in rejected
            ])
            return 'Driver verification rejected; flagged documents must be re-uploaded.'
        if driver.all_documents_approved:
            driver.verification_status = DriverVerificationStatus.APPROVED
            driver.rejection_reason = None
            driver.verified_at = timezone.now()
            driver.verified_by = request.user
            driver.save(update_fields=['verification_status', 'rejection_reason', 'verified_at', 'verified_by'])
            self._notify(driver, approved=True)
            return 'Driver approved.'
        # Some documents still pending — keep under review.
        driver.verification_status = DriverVerificationStatus.UNDER_REVIEW
        driver.save(update_fields=['verification_status'])
        return 'Document decisions saved; awaiting remaining documents.'

    def post(self, request, pk):
        try:
            driver = Driver.objects.prefetch_related('documents').get(pk=pk)
        except Driver.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Driver not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        action = request.data.get('action')

        if action == 'review':
            decisions = request.data.get('documents') or []
            if not isinstance(decisions, list) or not decisions:
                return Response(
                    {'success': False, 'error': {'message': 'documents list is required for review.'}},
                    status=status.HTTP_400_BAD_REQUEST
                )
            with transaction.atomic():
                for item in decisions:
                    doc_type = item.get('document_type')
                    new_status = item.get('status')
                    if new_status not in (DriverDocument.Status.APPROVED, DriverDocument.Status.REJECTED):
                        return Response(
                            {'success': False, 'error': {'message': f'Invalid status for {doc_type}.'}},
                            status=status.HTTP_400_BAD_REQUEST
                        )
                    try:
                        doc = driver.documents.get(document_type=doc_type)
                    except DriverDocument.DoesNotExist:
                        return Response(
                            {'success': False, 'error': {'message': f'Document {doc_type} not found.'}},
                            status=status.HTTP_404_NOT_FOUND
                        )
                    doc.status = new_status
                    doc.rejection_reason = item.get('reason', '') if new_status == DriverDocument.Status.REJECTED else None
                    doc.verified_by = request.user
                    doc.verified_at = timezone.now()
                    doc.save(update_fields=['status', 'rejection_reason', 'verified_by', 'verified_at'])
                message = self._finalize_status(driver, request)
            return self.success_response(DriverSerializer(driver, context={'request': request}).data, message)

        if action == 'approve':
            if driver.missing_documents:
                return Response(
                    {'success': False, 'error': {
                        'message': 'Cannot approve: required documents are missing.',
                        'details': {'missing_documents': driver.missing_documents},
                    }},
                    status=status.HTTP_400_BAD_REQUEST
                )
            with transaction.atomic():
                driver.documents.update(
                    status=DriverDocument.Status.APPROVED,
                    rejection_reason=None,
                    verified_by=request.user,
                    verified_at=timezone.now(),
                )
                message = self._finalize_status(driver, request)
            return self.success_response(DriverSerializer(driver, context={'request': request}).data, message)

        if action == 'reject':
            reason = request.data.get('reason', '')
            with transaction.atomic():
                driver.verification_status = DriverVerificationStatus.REJECTED
                driver.rejection_reason = reason
                driver.verified_by = request.user
                driver.save(update_fields=['verification_status', 'rejection_reason', 'verified_by'])
            self._notify(driver, approved=False, rejected_details=[{'document_type': 'overall', 'reason': reason}])
            return self.success_response(DriverSerializer(driver, context={'request': request}).data, 'Driver rejected.')

        return Response(
            {'success': False, 'error': {'message': 'Invalid action.'}},
            status=status.HTTP_400_BAD_REQUEST
        )
