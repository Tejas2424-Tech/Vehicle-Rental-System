from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import generics, status, filters
from rest_framework.response import Response
from django.utils import timezone
from apps.core.mixins import SuccessResponseMixin
from apps.users.permissions import IsFleetOwner, IsAdminUser, IsDriver
from .models import Driver, DriverVerificationStatus
from .marketplace_models import PrivateDriver, DriverHiring
from .marketplace_serializers import (
    MarketplaceDriverSerializer, PrivateDriverSerializer,
    DriverHiringSerializer, DriverEmploymentSerializer,
)


class MarketplaceDriverListView(SuccessResponseMixin, generics.ListAPIView):
    """All approved, available, unaffiliated marketplace drivers."""
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = MarketplaceDriverSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['user__first_name', 'user__last_name', 'city']
    ordering = ['-rating', '-total_trips']

    def get_queryset(self):
        qs = Driver.objects.filter(
            verification_status=DriverVerificationStatus.APPROVED,
            fleet_owner__isnull=True,
        ).select_related('user')
        city = self.request.query_params.get('city')
        if city:
            qs = qs.filter(city__icontains=city)
        available_only = self.request.query_params.get('available', 'true')
        if available_only == 'true':
            qs = qs.filter(availability_status='available')
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True, context={'request': request})
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class HireDriverView(SuccessResponseMixin, APIView):
    """Fleet owner hires a marketplace driver."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request, pk):
        try:
            driver = Driver.objects.get(pk=pk, verification_status=DriverVerificationStatus.APPROVED, fleet_owner__isnull=True)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver not found or not available for hire.'}}, status=status.HTTP_404_NOT_FOUND)

        driver.fleet_owner = request.user
        driver.save(update_fields=['fleet_owner'])

        salary = request.data.get('salary') or None
        hiring = DriverHiring.objects.create(
            driver=driver,
            fleet_owner=request.user,
            salary=salary,
            joining_date=timezone.now().date(),
        )

        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(driver.user_id),
                notification_type='general',
                title='You have been hired!',
                message=f'Congratulations! You have been hired by {request.user.full_name or request.user.email}.',
            )
        except Exception:
            pass

        return self.success_response(DriverHiringSerializer(hiring).data, 'Driver hired successfully.')


class FleetOwnerMyDriversView(SuccessResponseMixin, APIView):
    """Returns both marketplace drivers and private drivers for a fleet owner."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request):
        marketplace_drivers = Driver.objects.filter(
            fleet_owner=request.user,
            verification_status=DriverVerificationStatus.APPROVED,
        ).select_related('user')
        private_drivers = PrivateDriver.objects.filter(fleet_owner=request.user)

        hiring_map = {
            h.driver_id: h for h in DriverHiring.objects.filter(
                fleet_owner=request.user, is_active=True
            ).select_related('assigned_vehicle')
        }

        marketplace_data = []
        for driver in marketplace_drivers:
            hiring = hiring_map.get(driver.id)
            d = MarketplaceDriverSerializer(driver, context={'request': request}).data
            d['source'] = 'marketplace'
            d['hiring_id'] = str(hiring.id) if hiring else None
            d['joined_at'] = hiring.joining_date.isoformat() if hiring and hiring.joining_date else (hiring.hired_at.isoformat() if hiring else None)
            d['assigned_vehicle_id'] = str(hiring.assigned_vehicle_id) if hiring and hiring.assigned_vehicle_id else None
            d['assigned_vehicle_name'] = hiring.assigned_vehicle.name if hiring and hiring.assigned_vehicle else None
            marketplace_data.append(d)

        private_data = []
        for pd in private_drivers:
            d = PrivateDriverSerializer(pd, context={'request': request}).data
            d['source'] = 'private'
            private_data.append(d)

        return self.success_response({
            'marketplace_drivers': marketplace_data,
            'private_drivers': private_data,
        })


class FleetOwnerReleaseDriverView(SuccessResponseMixin, APIView):
    """Fleet owner releases a hired marketplace driver back to the pool."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request, pk):
        try:
            driver = Driver.objects.get(pk=pk, fleet_owner=request.user)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)

        driver.fleet_owner = None
        driver.save(update_fields=['fleet_owner'])

        DriverHiring.objects.filter(driver=driver, fleet_owner=request.user, is_active=True).update(
            is_active=False, released_at=timezone.now()
        )
        return self.success_response(message='Driver released from your fleet.')


class FleetOwnerAssignVehicleView(SuccessResponseMixin, APIView):
    """Assign a vehicle to a hired marketplace driver."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def patch(self, request, pk):
        vehicle_id = request.data.get('vehicle_id')
        try:
            hiring = DriverHiring.objects.get(driver_id=pk, fleet_owner=request.user, is_active=True)
        except DriverHiring.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Hiring record not found.'}}, status=status.HTTP_404_NOT_FOUND)

        if vehicle_id:
            from apps.vehicles.models import Vehicle
            try:
                vehicle = Vehicle.objects.get(pk=vehicle_id, owner=request.user)
                hiring.assigned_vehicle = vehicle
            except Vehicle.DoesNotExist:
                return Response({'success': False, 'error': {'message': 'Vehicle not found.'}}, status=status.HTTP_404_NOT_FOUND)
        else:
            hiring.assigned_vehicle = None
        hiring.save(update_fields=['assigned_vehicle'])
        return self.success_response(DriverHiringSerializer(hiring).data, 'Vehicle assigned.')


class PrivateDriverView(SuccessResponseMixin, APIView):
    """List and create private drivers for a fleet owner."""
    permission_classes = [IsAuthenticated, IsFleetOwner]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        drivers = PrivateDriver.objects.filter(fleet_owner=request.user)
        return self.success_response(PrivateDriverSerializer(drivers, many=True, context={'request': request}).data)

    def post(self, request):
        serializer = PrivateDriverSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save(fleet_owner=request.user)
        return self.created_response(serializer.data, 'Private driver added.')


class PrivateDriverDetailView(SuccessResponseMixin, APIView):
    """Retrieve, update, or delete a private driver."""
    permission_classes = [IsAuthenticated, IsFleetOwner]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def _get_driver(self, pk, fleet_owner):
        try:
            return PrivateDriver.objects.get(pk=pk, fleet_owner=fleet_owner)
        except PrivateDriver.DoesNotExist:
            return None

    def get(self, request, pk):
        driver = self._get_driver(pk, request.user)
        if not driver:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)
        return self.success_response(PrivateDriverSerializer(driver, context={'request': request}).data)

    def patch(self, request, pk):
        driver = self._get_driver(pk, request.user)
        if not driver:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)
        serializer = PrivateDriverSerializer(driver, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(serializer.data, 'Driver updated.')

    def delete(self, request, pk):
        driver = self._get_driver(pk, request.user)
        if not driver:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)
        driver.delete()
        return self.deleted_response('Driver removed.')


class DriverAvailabilityUpdateView(SuccessResponseMixin, APIView):
    """Driver updates their own availability status."""
    permission_classes = [IsAuthenticated, IsDriver]

    def patch(self, request):
        try:
            driver = Driver.objects.get(user=request.user)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver profile not found.'}}, status=status.HTTP_404_NOT_FOUND)
        new_status = request.data.get('availability_status')
        valid = ['available', 'busy', 'on_trip', 'offline']
        if new_status not in valid:
            return Response({'success': False, 'error': {'message': f'Invalid status. Choose from {valid}.'}}, status=status.HTTP_400_BAD_REQUEST)
        driver.availability_status = new_status
        driver.save(update_fields=['availability_status'])
        return self.success_response({'availability_status': new_status}, 'Availability updated.')


class DriverEmploymentView(SuccessResponseMixin, APIView):
    """Driver's current employment info: who hired them, assigned vehicle, etc."""
    permission_classes = [IsAuthenticated, IsDriver]

    def get(self, request):
        try:
            driver = Driver.objects.select_related('fleet_owner', 'user').get(user=request.user)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver profile not found.'}}, status=status.HTTP_404_NOT_FOUND)

        hiring = DriverHiring.objects.filter(driver=driver, is_active=True).select_related('fleet_owner', 'assigned_vehicle').first()

        data = {
            'is_hired': driver.fleet_owner_id is not None,
            'fleet_owner_name': driver.fleet_owner.full_name if driver.fleet_owner else None,
            'hiring_id': str(hiring.id) if hiring else None,
            'hired_at': hiring.hired_at.isoformat() if hiring else None,
            'joining_date': hiring.joining_date.isoformat() if hiring and hiring.joining_date else (hiring.hired_at.date().isoformat() if hiring else None),
            'salary': float(hiring.salary) if hiring and hiring.salary is not None else None,
            'assigned_vehicle_id': str(hiring.assigned_vehicle_id) if hiring and hiring.assigned_vehicle_id else None,
            'assigned_vehicle_name': hiring.assigned_vehicle.name if hiring and hiring.assigned_vehicle else None,
            'availability_status': driver.availability_status,
        }
        return self.success_response(data)


class AdminDriverSuspendView(SuccessResponseMixin, APIView):
    """Admin suspends a driver."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, pk):
        try:
            driver = Driver.objects.get(pk=pk)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)
        driver.verification_status = DriverVerificationStatus.SUSPENDED
        driver.save(update_fields=['verification_status'])
        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(driver.user_id),
                notification_type='general',
                title='Account Suspended',
                message='Your driver account has been suspended. Please contact support.',
            )
        except Exception:
            pass
        return self.success_response(message='Driver suspended.')


class AdminDriverReactivateView(SuccessResponseMixin, APIView):
    """Admin reactivates a previously approved driver."""
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, pk):
        try:
            driver = Driver.objects.get(pk=pk)
        except Driver.DoesNotExist:
            return Response({'success': False, 'error': {'message': 'Driver not found.'}}, status=status.HTTP_404_NOT_FOUND)
        if driver.verification_status != DriverVerificationStatus.SUSPENDED:
            return Response({'success': False, 'error': {'message': 'Only suspended drivers can be reactivated.'}}, status=status.HTTP_400_BAD_REQUEST)
        driver.verification_status = DriverVerificationStatus.APPROVED
        driver.save(update_fields=['verification_status'])
        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(driver.user_id),
                notification_type='general',
                title='Account Reactivated',
                message='Your driver account has been reactivated. You can now accept trips.',
            )
        except Exception:
            pass
        return self.success_response(message='Driver reactivated.')
