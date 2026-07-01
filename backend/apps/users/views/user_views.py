from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from django.db.models import Q

from apps.users.models import User, CustomerProfile, FleetOwnerProfile, BusinessProfile
from apps.users.serializers import (
    UserSerializer, UserProfileSerializer, AdminUserSerializer,
    CustomerProfileSerializer, FleetOwnerProfileSerializer, BusinessProfileSerializer
)
from apps.users.permissions import IsAdminUser, IsOwnerOrAdmin
from apps.core.mixins import SuccessResponseMixin


class MeView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserProfileSerializer(request.user)
        return self.success_response(serializer.data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(
            UserProfileSerializer(request.user).data,
            'Profile updated.'
        )


class CustomerProfileView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        return self.success_response(CustomerProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = CustomerProfile.objects.get_or_create(user=request.user)
        serializer = CustomerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(serializer.data, 'Profile updated.')


class FleetOwnerProfileView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile, _ = FleetOwnerProfile.objects.get_or_create(user=request.user)
        return self.success_response(FleetOwnerProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = FleetOwnerProfile.objects.get_or_create(user=request.user)
        serializer = FleetOwnerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return self.success_response(serializer.data, 'Profile updated.')


class AdminUserListView(SuccessResponseMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all().select_related(
        'customer_profile', 'fleet_owner_profile', 'business_profile'
    )
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['role', 'is_active', 'is_verified']
    search_fields = ['email', 'first_name', 'last_name', 'phone']
    ordering_fields = ['date_joined', 'last_login', 'email']
    ordering = ['-date_joined']


class AdminUserDetailView(SuccessResponseMixin, generics.RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all().select_related(
        'customer_profile', 'fleet_owner_profile', 'business_profile'
    )


class AdminToggleUserActiveView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'User not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        user.is_active = not user.is_active
        user.save(update_fields=['is_active'])
        action = 'activated' if user.is_active else 'deactivated'
        return self.success_response({'is_active': user.is_active}, f'User {action}.')


class AdminApproveFleetOwnerView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, pk):
        try:
            profile = FleetOwnerProfile.objects.get(pk=pk)
        except FleetOwnerProfile.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Profile not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        action = request.data.get('action')
        if action == 'approve':
            profile.verification_status = 'approved'
            profile.rejection_reason = None
            profile.save(update_fields=['verification_status', 'rejection_reason'])
            # Notify user
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(profile.user_id),
                notification_type='vehicle_approved',
                title='Fleet Owner Account Approved',
                message='Your fleet owner account has been approved! You can now list vehicles.',
            )
            return self.success_response(message='Fleet owner approved.')
        elif action == 'reject':
            reason = request.data.get('reason', '')
            profile.verification_status = 'rejected'
            profile.rejection_reason = reason
            profile.save(update_fields=['verification_status', 'rejection_reason'])
            return self.success_response(message='Fleet owner rejected.')
        return Response(
            {'success': False, 'error': {'message': 'Invalid action. Use approve or reject.'}},
            status=status.HTTP_400_BAD_REQUEST
        )
