import uuid
from datetime import timedelta
from django.utils import timezone
from django.conf import settings
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests

from apps.users.models import User, EmailVerificationToken, PasswordResetToken
from apps.users.serializers import (
    RegisterSerializer, LoginSerializer, GoogleAuthSerializer,
    ForgotPasswordSerializer, ResetPasswordSerializer, ChangePasswordSerializer,
    UserSerializer
)
from apps.notifications.tasks import send_verification_email, send_password_reset_email
from apps.core.mixins import SuccessResponseMixin


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    refresh['role'] = user.role
    refresh['email'] = user.email
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Create profile based on role
        from apps.users.models import CustomerProfile, FleetOwnerProfile, BusinessProfile
        if user.role == 'customer':
            CustomerProfile.objects.get_or_create(user=user)
        elif user.role == 'fleet_owner':
            FleetOwnerProfile.objects.get_or_create(user=user)
        elif user.role == 'business':
            BusinessProfile.objects.get_or_create(user=user, defaults={'company_name': user.full_name})

        # Send verification email
        token = EmailVerificationToken.objects.create(
            user=user,
            expires_at=timezone.now() + timedelta(hours=24)
        )
        send_verification_email.delay(user.id, str(token.token))

        tokens = get_tokens_for_user(user)
        return self.created_response({
            'user': UserSerializer(user).data,
            'tokens': tokens,
        }, 'Registration successful. Please verify your email.')


class LoginView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        tokens = get_tokens_for_user(user)
        return self.success_response({
            'user': UserSerializer(user).data,
            'tokens': tokens,
        }, 'Login successful.')


class GoogleAuthView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data['token']

        try:
            id_info = id_token.verify_oauth2_token(
                token, google_requests.Request(), settings.GOOGLE_CLIENT_ID
            )
        except ValueError as e:
            return Response(
                {'success': False, 'error': {'message': 'Invalid Google token.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        google_id = id_info['sub']
        email = id_info.get('email', '')
        first_name = id_info.get('given_name', '')
        last_name = id_info.get('family_name', '')
        picture = id_info.get('picture', '')

        user = User.objects.filter(google_id=google_id).first()
        if not user:
            user = User.objects.filter(email=email).first()
            if user:
                user.google_id = google_id
                user.google_avatar = picture
                user.is_verified = True
                user.save(update_fields=['google_id', 'google_avatar', 'is_verified'])
            else:
                role = request.data.get('role', 'customer')
                user = User.objects.create_user(
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                    google_id=google_id,
                    google_avatar=picture,
                    is_verified=True,
                    role=role,
                )
                from apps.users.models import CustomerProfile
                if role == 'customer':
                    CustomerProfile.objects.create(user=user)

        tokens = get_tokens_for_user(user)
        return self.success_response({
            'user': UserSerializer(user).data,
            'tokens': tokens,
        }, 'Google login successful.')


class LogoutView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
        except TokenError:
            pass
        return self.success_response(message='Logged out successfully.')


class TokenRefreshCustomView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response(
                {'success': False, 'error': {'message': 'Refresh token required.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        try:
            refresh = RefreshToken(refresh_token)
            return self.success_response({
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            })
        except TokenError as e:
            return Response(
                {'success': False, 'error': {'message': str(e)}},
                status=status.HTTP_401_UNAUTHORIZED
            )


class VerifyEmailView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get('token')
        try:
            verification = EmailVerificationToken.objects.select_related('user').get(token=token)
        except EmailVerificationToken.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Invalid token.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not verification.is_valid():
            return Response(
                {'success': False, 'error': {'message': 'Token expired.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        verification.user.is_verified = True
        verification.user.save(update_fields=['is_verified'])
        verification.is_used = True
        verification.save(update_fields=['is_used'])
        return self.success_response(message='Email verified successfully.')


class ForgotPasswordView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        try:
            user = User.objects.get(email=email)
            token = PasswordResetToken.objects.create(
                user=user,
                expires_at=timezone.now() + timedelta(hours=2)
            )
            send_password_reset_email.delay(user.id, str(token.token))
        except User.DoesNotExist:
            pass
        return self.success_response(
            message='If that email exists, a reset link has been sent.'
        )


class ResetPasswordView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_token = serializer.validated_data['reset_token']
        reset_token.user.set_password(serializer.validated_data['password'])
        reset_token.user.save()
        reset_token.is_used = True
        reset_token.save(update_fields=['is_used'])
        return self.success_response(message='Password reset successful.')


class ChangePasswordView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response(
                {'success': False, 'error': {'message': 'Old password is incorrect.'}},
                status=status.HTTP_400_BAD_REQUEST
            )
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return self.success_response(message='Password changed successfully.')
