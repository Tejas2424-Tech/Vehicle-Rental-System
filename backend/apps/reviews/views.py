from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from apps.core.mixins import SuccessResponseMixin
from .models import Review
from .serializers import ReviewSerializer, ReviewCreateSerializer


class VehicleReviewListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ReviewSerializer

    def get_queryset(self):
        return Review.objects.filter(
            vehicle_id=self.kwargs['vehicle_id'],
            is_published=True,
        ).select_related('reviewer')

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page if page else queryset, many=True)
        if page:
            return self.success_response(self.get_paginated_response(serializer.data).data)
        return self.success_response(serializer.data)


class CreateReviewView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from apps.bookings.models import Booking, BookingStatus
        booking_id = request.data.get('booking_id')
        try:
            booking = Booking.objects.get(
                pk=booking_id,
                customer=request.user,
                status=BookingStatus.COMPLETED,
            )
        except Booking.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Completed booking not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = ReviewCreateSerializer(
            data=request.data,
            context={'request': request, 'booking': booking}
        )
        serializer.is_valid(raise_exception=True)
        review = serializer.save()
        self._update_vehicle_rating(booking.vehicle)
        return self.created_response(ReviewSerializer(review).data, 'Review submitted.')

    def _update_vehicle_rating(self, vehicle):
        from django.db.models import Avg
        avg = Review.objects.filter(
            vehicle=vehicle, is_published=True
        ).aggregate(avg=Avg('overall_rating'))['avg']
        if avg:
            vehicle.rating = round(avg, 2)
            vehicle.total_reviews = Review.objects.filter(vehicle=vehicle, is_published=True).count()
            vehicle.save(update_fields=['rating', 'total_reviews'])
