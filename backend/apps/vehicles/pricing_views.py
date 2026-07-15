from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.users.permissions import IsFleetOwner, IsAdminUser
from apps.core.mixins import SuccessResponseMixin

from .models import Vehicle
from .pricing import preview_pricing
from .pricing_models import PlatformPricingConfig, CategoryPricingDefault, VehiclePricing
from .pricing_serializers import (
    PlatformPricingConfigSerializer, CategoryPricingDefaultSerializer,
    VehiclePricingSerializer, PricingPreviewSerializer,
)


class OwnerVehiclePricingView(SuccessResponseMixin, APIView):
    """GET / PATCH a single vehicle's pricing sheet (fleet owner, own vehicle only)."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def _get_vehicle(self, request, vehicle_id):
        try:
            vehicle = Vehicle.objects.get(pk=vehicle_id)
        except Vehicle.DoesNotExist:
            return None, Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if vehicle.owner_id != request.user.id and not request.user.is_admin_user:
            return None, Response(
                {'success': False, 'error': {'message': 'Not your vehicle.'}},
                status=status.HTTP_403_FORBIDDEN,
            )
        return vehicle, None

    def _get_or_create_pricing(self, vehicle):
        pricing, _created = VehiclePricing.objects.get_or_create(
            vehicle=vehicle,
            defaults={
                # Seed from the vehicle's existing flat fields so nothing looks empty.
                'driver_bata_per_day': vehicle.driver_cost_per_day or 0,
                'base_rate_per_km': vehicle.price_per_km or 0,
                'is_manual_override': True,
                'manual_customer_rate_per_day': vehicle.price_per_day,
                'manual_override_reason': 'Imported from existing listing price.',
            },
        )
        return pricing

    def get(self, request, vehicle_id):
        vehicle, err = self._get_vehicle(request, vehicle_id)
        if err:
            return err
        pricing = self._get_or_create_pricing(vehicle)
        return self.success_response(VehiclePricingSerializer(pricing).data)

    def patch(self, request, vehicle_id):
        vehicle, err = self._get_vehicle(request, vehicle_id)
        if err:
            return err
        pricing = self._get_or_create_pricing(vehicle)
        serializer = VehiclePricingSerializer(pricing, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        pricing.refresh_from_db()
        return self.success_response(
            VehiclePricingSerializer(pricing).data, 'Pricing updated.'
        )

    # PUT behaves like a full PATCH for this single-object resource.
    put = patch


class PricingPreviewView(SuccessResponseMixin, APIView):
    """Compute the live cost → rate → profit preview without persisting anything."""
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def post(self, request):
        serializer = PricingPreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self.success_response(preview_pricing(serializer.validated_data))


class CategoryPricingDefaultListView(SuccessResponseMixin, generics.ListAPIView):
    """Reference defaults from the transport rate cards (read-only for owners)."""
    permission_classes = [IsAuthenticated]
    serializer_class = CategoryPricingDefaultSerializer
    queryset = CategoryPricingDefault.objects.all()
    pagination_class = None

    def list(self, request, *args, **kwargs):
        serializer = self.get_serializer(self.filter_queryset(self.get_queryset()), many=True)
        return self.success_response(serializer.data)


class AdminCategoryPricingDefaultView(SuccessResponseMixin, generics.RetrieveUpdateAPIView):
    """Admin edit of a reference default row."""
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = CategoryPricingDefaultSerializer
    queryset = CategoryPricingDefault.objects.all()

    def retrieve(self, request, *args, **kwargs):
        return self.success_response(self.get_serializer(self.get_object()).data)

    def update(self, request, *args, **kwargs):
        serializer = self.get_serializer(
            self.get_object(), data=request.data, partial=kwargs.pop('partial', False)
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(serializer.data, 'Reference default updated.')


class PlatformPricingConfigView(SuccessResponseMixin, APIView):
    """GET the platform GST/commission config (any authenticated user); PATCH is admin-only."""

    def get_permissions(self):
        if self.request.method in ('PATCH', 'PUT'):
            return [IsAuthenticated(), IsAdminUser()]
        return [IsAuthenticated()]

    def get(self, request):
        config = PlatformPricingConfig.get_solo()
        return self.success_response(PlatformPricingConfigSerializer(config).data)

    def patch(self, request):
        config = PlatformPricingConfig.get_solo()
        serializer = PlatformPricingConfigSerializer(config, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_by=request.user)
        return self.success_response(serializer.data, 'Platform pricing config updated.')

    put = patch
