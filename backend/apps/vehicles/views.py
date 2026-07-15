from django.conf import settings
from django.db.models import Q, Avg
from django.utils import timezone
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAuthenticatedOrReadOnly
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django_filters.rest_framework import DjangoFilterBackend
import django_filters

from .models import Vehicle, VehicleImage, VehicleDocument, VehicleAvailability, VehicleStatus
from .serializers import (
    VehicleListSerializer, VehicleDetailSerializer, VehicleCreateUpdateSerializer,
    VehicleImageSerializer, VehicleDocumentSerializer, VehicleAvailabilitySerializer,
    PriceCalculatorSerializer
)
from apps.users.permissions import IsFleetOwner, IsAdminUser, IsOwnerOrAdmin, IsVerifiedFleetOwner
from apps.core.mixins import SuccessResponseMixin
from .pricing import quote_for_vehicle


class VehicleFilter(django_filters.FilterSet):
    category = django_filters.MultipleChoiceFilter(choices=Vehicle.category.field.choices if hasattr(Vehicle, 'category') else [])
    min_price = django_filters.NumberFilter(field_name='price_per_day', lookup_expr='gte')
    max_price = django_filters.NumberFilter(field_name='price_per_day', lookup_expr='lte')
    city = django_filters.CharFilter(field_name='location_city', lookup_expr='icontains')
    state = django_filters.CharFilter(field_name='location_state', lookup_expr='icontains')
    fuel_type = django_filters.ChoiceFilter(choices=[
        ('diesel', 'Diesel'), ('petrol', 'Petrol'), ('cng', 'CNG'), ('electric', 'Electric')
    ])
    min_capacity = django_filters.NumberFilter(field_name='capacity_tons', lookup_expr='gte')
    max_capacity = django_filters.NumberFilter(field_name='capacity_tons', lookup_expr='lte')
    driver_available = django_filters.BooleanFilter()
    has_gps = django_filters.BooleanFilter()
    has_ac = django_filters.BooleanFilter()
    min_rating = django_filters.NumberFilter(field_name='rating', lookup_expr='gte')

    class Meta:
        model = Vehicle
        fields = [
            'category', 'fuel_type', 'city', 'state',
            'driver_available', 'has_gps', 'has_ac',
        ]


class PublicVehicleListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = VehicleListSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = VehicleFilter
    search_fields = ['name', 'brand', 'model', 'registration_number', 'location_city']
    ordering_fields = ['price_per_day', 'rating', 'total_bookings', 'created_at']
    ordering = ['-is_featured', '-rating', '-total_bookings']

    def get_queryset(self):
        qs = Vehicle.objects.filter(
            status=VehicleStatus.AVAILABLE,
            is_verified=True,
        ).prefetch_related('images').select_related('owner')

        # Date-based availability filter
        pickup_date = self.request.query_params.get('pickup_date')
        return_date = self.request.query_params.get('return_date')
        if pickup_date and return_date:
            booked_ids = Vehicle.objects.filter(
                Q(bookings__pickup_date__lt=return_date) &
                Q(bookings__return_date__gt=pickup_date) &
                Q(bookings__status__in=['pending', 'approved', 'driver_assigned', 'in_progress'])
            ).values_list('id', flat=True)
            blocked_ids = Vehicle.objects.filter(
                Q(availability__blocked_from__lt=return_date) &
                Q(availability__blocked_to__gt=pickup_date)
            ).values_list('id', flat=True)
            qs = qs.exclude(id__in=booked_ids).exclude(id__in=blocked_ids)
        return qs

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            paginated = self.get_paginated_response(serializer.data)
            return self.success_response(paginated.data)
        serializer = self.get_serializer(queryset, many=True)
        return self.success_response(serializer.data)


class PublicVehicleDetailView(SuccessResponseMixin, generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = VehicleDetailSerializer
    queryset = Vehicle.objects.filter(
        status=VehicleStatus.AVAILABLE, is_verified=True
    ).prefetch_related('images', 'documents', 'features').select_related('owner')
    lookup_field = 'id'

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return self.success_response(serializer.data)


class OwnerVehicleListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = VehicleDetailSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'category']
    search_fields = ['name', 'registration_number']
    ordering = ['-created_at']

    def get_queryset(self):
        return Vehicle.objects.filter(owner=self.request.user).prefetch_related(
            'images', 'documents', 'features'
        )

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class OwnerVehicleCreateView(SuccessResponseMixin, generics.CreateAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = VehicleCreateUpdateSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.save()
        return self.created_response(
            VehicleDetailSerializer(vehicle).data,
            'Vehicle submitted for approval.'
        )


class OwnerVehicleDetailView(SuccessResponseMixin, generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner, IsOwnerOrAdmin]
    serializer_class = VehicleCreateUpdateSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Vehicle.objects.filter(owner=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        return self.success_response(
            VehicleDetailSerializer(self.get_object(), context={'request': request}).data
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.save()
        # An owner editing a listing must have it re-verified by an admin before
        # it goes live again. Admin edits (which set status explicitly) are exempt.
        message = 'Vehicle updated.'
        if not request.user.is_admin_user:
            vehicle.submit_for_review()
            message = 'Vehicle updated and submitted for re-approval.'
        return self.success_response(
            VehicleDetailSerializer(vehicle, context={'request': request}).data, message
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.bookings.filter(status__in=['pending', 'approved', 'in_progress']).exists():
            return Response(
                {'success': False, 'error': {'message': 'Cannot delete vehicle with active bookings.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        # `?permanent=true` removes the record for good; otherwise we soft-deactivate
        # so the listing can be brought back later.
        permanent = str(request.query_params.get('permanent', '')).lower() in ('1', 'true', 'yes')
        if permanent:
            if instance.bookings.exists():
                return Response(
                    {'success': False, 'error': {'message': (
                        'This vehicle has booking history and cannot be permanently deleted. '
                        'Deactivate it instead.'
                    )}},
                    status=status.HTTP_400_BAD_REQUEST
                )
            instance.delete()
            return self.success_response(message='Vehicle permanently deleted.')
        instance.status = VehicleStatus.INACTIVE
        instance.save(update_fields=['status'])
        return self.success_response(message='Vehicle deactivated.')


class OwnerVehicleReactivateView(SuccessResponseMixin, APIView):
    """Bring an inactive vehicle back online — it re-enters the admin approval queue."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request, pk):
        try:
            vehicle = Vehicle.objects.get(pk=pk, owner=request.user)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        if vehicle.status != VehicleStatus.INACTIVE:
            return Response(
                {'success': False, 'error': {'message': 'Only inactive vehicles can be reactivated.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        vehicle.submit_for_review()
        return self.success_response(
            VehicleDetailSerializer(vehicle, context={'request': request}).data,
            'Vehicle reactivated and submitted for re-approval.'
        )


class VehicleImageUploadView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, vehicle_id):
        try:
            vehicle = Vehicle.objects.get(id=vehicle_id)
            # Only allow owner or admin
            if request.user != vehicle.owner and not request.user.is_admin_user:
                return Response(
                    {'success': False, 'error': {'message': 'Not authorized to modify this vehicle.'}},
                    status=status.HTTP_403_FORBIDDEN
                )
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        images = request.FILES.getlist('images')
        is_primary = request.data.get('is_primary', 'false').lower() == 'true'
        created = []
        for i, image_file in enumerate(images):
            img = VehicleImage.objects.create(
                vehicle=vehicle,
                image=image_file,
                is_primary=(is_primary and i == 0),
                order=vehicle.images.count() + i,
            )
            created.append(VehicleImageSerializer(img, context={'request': request}).data)
        # Changing a listing's photos requires a fresh admin review (owner edits only).
        if created and not request.user.is_admin_user:
            vehicle.submit_for_review()
        return self.created_response(created, f'{len(created)} image(s) uploaded.')

    def delete(self, request, vehicle_id, image_id=None):
        try:
            vehicle = Vehicle.objects.get(id=vehicle_id)
            if request.user != vehicle.owner and not request.user.is_admin_user:
                return Response(
                    {'success': False, 'error': {'message': 'Not authorized to modify this vehicle.'}},
                    status=status.HTTP_403_FORBIDDEN
                )
            image = VehicleImage.objects.get(id=image_id, vehicle=vehicle)
        except (Vehicle.DoesNotExist, VehicleImage.DoesNotExist):
            return Response(
                {'success': False, 'error': {'message': 'Not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        image.delete()
        if not request.user.is_admin_user:
            vehicle.submit_for_review()
        return self.deleted_response('Image deleted.')


class VehicleDocumentUploadView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, vehicle_id):
        try:
            vehicle = Vehicle.objects.get(id=vehicle_id, owner=request.user)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = VehicleDocumentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doc = serializer.save(vehicle=vehicle)
        return self.created_response(VehicleDocumentSerializer(doc).data, 'Document uploaded.')


class VehicleAvailabilityView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request, vehicle_id):
        try:
            vehicle = Vehicle.objects.get(id=vehicle_id, owner=request.user)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        today = timezone.now().date()
        blocks = vehicle.availability.filter(blocked_to__gte=today)
        return self.success_response(VehicleAvailabilitySerializer(blocks, many=True).data)

    def post(self, request, vehicle_id):
        try:
            vehicle = Vehicle.objects.get(id=vehicle_id, owner=request.user)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = VehicleAvailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        block = serializer.save(vehicle=vehicle)
        return self.created_response(VehicleAvailabilitySerializer(block).data, 'Dates blocked.')


class PriceCalculatorView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PriceCalculatorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        vehicle = data['vehicle']
        delta = data['return_date'] - data['pickup_date']
        days = max(1, delta.days)
        quote = quote_for_vehicle(
            vehicle, days,
            distance_km=data.get('distance_km') or 0,
            trip_type=data.get('trip_type') or None,
            with_driver=data['with_driver'],
        )
        # Keep the legacy key names the existing frontend reads, plus the richer breakdown.
        quote['base_price'] = quote['base_amount']
        quote['driver_cost'] = quote['driver_amount']
        return self.success_response(quote)


class AdminVehicleListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = VehicleDetailSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'category', 'is_verified', 'location_city', 'location_state']
    search_fields = ['name', 'registration_number', 'owner__email']
    ordering = ['-created_at']
    queryset = Vehicle.objects.all().prefetch_related('images', 'documents').select_related('owner')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class AdminVehicleApproveView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, pk):
        try:
            vehicle = Vehicle.objects.get(pk=pk)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        action = request.data.get('action')
        if action == 'approve':
            vehicle.status = VehicleStatus.AVAILABLE
            vehicle.is_verified = True
            vehicle.verified_at = timezone.now()
            vehicle.verified_by = request.user
            vehicle.rejection_reason = None
            vehicle.save(update_fields=['status', 'is_verified', 'verified_at', 'verified_by', 'rejection_reason'])
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(vehicle.owner_id),
                notification_type='vehicle_approved',
                title='Vehicle Approved!',
                message=f'Your vehicle {vehicle.name} has been approved and is now live.',
                data={'vehicle_id': str(vehicle.id)},
            )
            return self.success_response(message='Vehicle approved and listed.')
        elif action == 'reject':
            reason = request.data.get('reason', '')
            vehicle.status = VehicleStatus.REJECTED
            vehicle.rejection_reason = reason
            vehicle.save(update_fields=['status', 'rejection_reason'])
            return self.success_response(message='Vehicle rejected.')
        return Response(
            {'success': False, 'error': {'message': 'Invalid action.'}},
            status=status.HTTP_400_BAD_REQUEST
        )


class AdminVehicleCreateView(SuccessResponseMixin, generics.CreateAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = VehicleCreateUpdateSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.save()
        return self.created_response(
            VehicleDetailSerializer(vehicle).data,
            'Vehicle created successfully.'
        )


class AdminVehicleUpdateView(SuccessResponseMixin, generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = VehicleCreateUpdateSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = Vehicle.objects.all().prefetch_related('images', 'documents', 'features').select_related('owner')

    def retrieve(self, request, *args, **kwargs):
        return self.success_response(
            VehicleDetailSerializer(self.get_object(), context={'request': request}).data
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.save()
        return self.success_response(
            VehicleDetailSerializer(vehicle, context={'request': request}).data,
            'Vehicle updated successfully.'
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.bookings.filter(status__in=['pending', 'approved', 'in_progress']).exists():
            return Response(
                {'success': False, 'error': {'message': 'Cannot delete vehicle with active bookings.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        permanent = str(request.query_params.get('permanent', '')).lower() in ('1', 'true', 'yes')
        if permanent:
            instance.delete()
            return self.success_response(message='Vehicle permanently deleted.')
        instance.status = VehicleStatus.INACTIVE
        instance.save(update_fields=['status'])
        return self.success_response(message='Vehicle deactivated.')


class FeaturedVehiclesView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = VehicleListSerializer
    pagination_class = None

    def get_queryset(self):
        return Vehicle.objects.filter(
            is_featured=True,
            status=VehicleStatus.AVAILABLE,
            is_verified=True,
        ).prefetch_related('images').select_related('owner')[:12]

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        return self.success_response(self.get_serializer(queryset, many=True).data)
