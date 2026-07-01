from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count, Avg
from django.utils import timezone
from datetime import timedelta
from apps.core.mixins import SuccessResponseMixin
from apps.users.permissions import IsAdminUser, IsFleetOwner


class AdminDashboardView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        from apps.users.models import User, UserRole
        from apps.vehicles.models import Vehicle, VehicleStatus
        from apps.bookings.models import Booking, BookingStatus
        from apps.payments.models import Payment

        today = timezone.now().date()
        thirty_days_ago = today - timedelta(days=30)

        data = {
            'totals': {
                'users': User.objects.filter(is_active=True).count(),
                'customers': User.objects.filter(role=UserRole.CUSTOMER).count(),
                'fleet_owners': User.objects.filter(role=UserRole.FLEET_OWNER).count(),
                'drivers': User.objects.filter(role=UserRole.DRIVER).count(),
                'vehicles': Vehicle.objects.count(),
                'active_vehicles': Vehicle.objects.filter(status=VehicleStatus.AVAILABLE).count(),
                'active_bookings': Booking.objects.filter(status=BookingStatus.IN_PROGRESS).count(),
                'pending_bookings': Booking.objects.filter(status=BookingStatus.PENDING).count(),
            },
            'revenue': {
                'total': float(
                    Payment.objects.filter(status='success').aggregate(
                        total=Sum('amount')
                    )['total'] or 0
                ),
                'last_30_days': float(
                    Payment.objects.filter(
                        status='success', paid_at__date__gte=thirty_days_ago
                    ).aggregate(total=Sum('amount'))['total'] or 0
                ),
            },
            'pending_approvals': {
                'vehicles': Vehicle.objects.filter(status=VehicleStatus.PENDING_APPROVAL).count(),
                'fleet_owners': User.objects.filter(
                    role=UserRole.FLEET_OWNER,
                    fleet_owner_profile__verification_status='pending'
                ).count(),
                'drivers': User.objects.filter(
                    role=UserRole.DRIVER,
                    driver_profile__verification_status='pending'
                ).count(),
            },
        }

        # Revenue chart (last 30 days)
        revenue_chart = []
        for i in range(29, -1, -1):
            day = today - timedelta(days=i)
            rev = Payment.objects.filter(
                status='success', paid_at__date=day
            ).aggregate(total=Sum('amount'))['total'] or 0
            revenue_chart.append({
                'date': day.isoformat(),
                'revenue': float(rev),
            })
        data['revenue_chart'] = revenue_chart

        # Booking trend
        booking_chart = []
        for i in range(29, -1, -1):
            day = today - timedelta(days=i)
            count = Booking.objects.filter(created_at__date=day).count()
            booking_chart.append({'date': day.isoformat(), 'bookings': count})
        data['booking_chart'] = booking_chart

        # User growth
        user_chart = []
        for i in range(29, -1, -1):
            day = today - timedelta(days=i)
            count = User.objects.filter(date_joined__date=day).count()
            user_chart.append({'date': day.isoformat(), 'users': count})
        data['user_chart'] = user_chart

        return self.success_response(data)


class FleetOwnerAnalyticsView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request):
        from apps.vehicles.models import Vehicle, VehicleStatus
        from apps.bookings.models import Booking, BookingStatus
        from apps.payments.models import OwnerPayout

        today = timezone.now().date()
        thirty_days_ago = today - timedelta(days=30)

        vehicles = Vehicle.objects.filter(owner=request.user)
        bookings = Booking.objects.filter(vehicle__owner=request.user)

        # Revenue by vehicle
        vehicle_revenue = []
        for v in vehicles:
            rev = bookings.filter(
                vehicle=v, payment_status='paid'
            ).aggregate(total=Sum('owner_payout'))['total'] or 0
            vehicle_revenue.append({
                'vehicle_id': str(v.id),
                'vehicle_name': v.name,
                'revenue': float(rev),
                'bookings': bookings.filter(vehicle=v).count(),
                'rating': float(v.rating),
            })

        # Monthly revenue
        monthly_revenue = []
        for i in range(5, -1, -1):
            month_start = (today.replace(day=1) - timedelta(days=i * 30)).replace(day=1)
            month_end = (month_start + timedelta(days=32)).replace(day=1)
            rev = bookings.filter(
                payment_status='paid',
                created_at__date__gte=month_start,
                created_at__date__lt=month_end,
            ).aggregate(total=Sum('owner_payout'))['total'] or 0
            monthly_revenue.append({
                'month': month_start.strftime('%b %Y'),
                'revenue': float(rev),
            })

        return self.success_response({
            'vehicle_revenue': vehicle_revenue,
            'monthly_revenue': monthly_revenue,
            'summary': {
                'total_vehicles': vehicles.count(),
                'available_vehicles': vehicles.filter(status=VehicleStatus.AVAILABLE).count(),
                'total_bookings': bookings.count(),
                'completed_bookings': bookings.filter(status=BookingStatus.COMPLETED).count(),
                'total_revenue': float(
                    bookings.filter(payment_status='paid').aggregate(
                        total=Sum('owner_payout')
                    )['total'] or 0
                ),
                'avg_rating': float(
                    vehicles.aggregate(avg=Avg('rating'))['avg'] or 0
                ),
            },
        })
